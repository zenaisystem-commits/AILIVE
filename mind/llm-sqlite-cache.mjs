import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const requireModule = createRequire(import.meta.url);

/**
 * Persistenter Quota- und Antwort-Speicher (v1.3.0 fuer SDK 0.4.6):
 * - Synchrones Laden von node:sqlite (Node 22.5+) mit automatischem JSON-Datei- und In-Memory-Fallback (Node 18/20).
 * - Kontextsensitiver Cache-Key (worldId, personId, worldVersion, taskName, model, requireJson, prompt).
 * - Persistente Tages-Quotas und Cooldowns in llm_account_daily_usage.
 * - Faktentreue Memory-Kompression ohne destruktives Stoppwort-Stripping.
 */
export class SqliteLlmCacheAndQuotaStore {
  constructor(options = {}) {
    this.dbPath = options.dbPath ?? './.alw-llm-quota-cache.sqlite';
    this.useSqlite = options.useSqlite !== false;
    this.memoryCache = new Map();
    this.memoryUsage = new Map();
    this.db = null;
    this.jsonFallbackPath = this.useSqlite ? `${this.dbPath}.json` : null;

    if (this.useSqlite) {
      this._trySyncInit(options.sqliteModule ?? null);
    }
  }

  _trySyncInit(injectedModule = null) {
    try {
      const sqliteMod = injectedModule ?? requireModule('node:sqlite');
      if (sqliteMod && sqliteMod.DatabaseSync) {
        this.db = new sqliteMod.DatabaseSync(this.dbPath);
        this._initTables();
        return;
      }
    } catch {
      this.db = null;
    }

    // Falls node:sqlite (z. B. unter Node 18/20) nicht existiert, JSON-Snapshot laden
    this._loadJsonFallbackIfPresent();
  }

  async initSqliteIfAvailable() {
    if (this.db || !this.useSqlite) return;
    try {
      const sqliteMod = await import('node:sqlite');
      if (sqliteMod && sqliteMod.DatabaseSync) {
        this.db = new sqliteMod.DatabaseSync(this.dbPath);
        this._initTables();
      }
    } catch {
      this.db = null;
    }
  }

  _initTables() {
    if (!this.db) return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS llm_response_cache (
        cache_key TEXT PRIMARY KEY,
        task_name TEXT NOT NULL,
        world_id TEXT NOT NULL DEFAULT 'default_world',
        person_id TEXT NOT NULL DEFAULT 'global',
        world_version TEXT NOT NULL DEFAULT '0',
        require_json INTEGER NOT NULL DEFAULT 0,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        account_id TEXT NOT NULL,
        response_text TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL,
        expires_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS llm_account_daily_usage (
        account_id TEXT NOT NULL,
        day_key TEXT NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0,
        success_count INTEGER NOT NULL DEFAULT 0,
        failure_count INTEGER NOT NULL DEFAULT 0,
        estimated_tokens INTEGER NOT NULL DEFAULT 0,
        cooldown_until_ms INTEGER NOT NULL DEFAULT 0,
        cooldown_reason TEXT,
        last_error TEXT,
        PRIMARY KEY (account_id, day_key)
      );
    `);
  }

  _loadJsonFallbackIfPresent() {
    if (!this.jsonFallbackPath || !fs.existsSync(this.jsonFallbackPath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.jsonFallbackPath, 'utf8'));
      for (const [k, v] of Object.entries(raw.cache ?? {})) {
        this.memoryCache.set(k, v);
      }
      for (const [k, v] of Object.entries(raw.usage ?? {})) {
        this.memoryUsage.set(k, v);
      }
    } catch {
      // Ignoriere korrupte lokale Cache-Snapshots
    }
  }

  _persistJsonFallback() {
    if (this.db || !this.useSqlite || !this.jsonFallbackPath) return;
    try {
      const payload = {
        cache: Object.fromEntries(this.memoryCache.entries()),
        usage: Object.fromEntries(this.memoryUsage.entries())
      };
      fs.writeFileSync(this.jsonFallbackPath, JSON.stringify(payload), 'utf8');
    } catch {
      // Schreibfehler auf Read-Only-FS ignorieren
    }
  }

  /**
   * Erzeugt einen kollisionssicheren Cache-Key unter Einbezug von Welt-, NPC-,
   * Versions-, Task- und JSON-Anforderungs-Metadaten.
   */
  makeCacheKey(taskName, prompt, scope = {}) {
    const cleanPrompt = String(prompt ?? '').trim().replace(/\s+/g, ' ');
    const worldId = String(scope.worldId ?? 'default_world').trim();
    const personId = String(scope.personId ?? 'global').trim();
    const worldVersion = String(scope.worldVersion ?? 'v0').trim();
    const requireJson = scope.requireJson ? 'json:1' : 'json:0';
    const modelHint = String(scope.model ?? 'any').trim();

    const canonicalPayload = [
      `task=${taskName}`,
      `world=${worldId}`,
      `npc=${personId}`,
      `ver=${worldVersion}`,
      requireJson,
      `model=${modelHint}`,
      `prompt=${cleanPrompt}`
    ].join('||');

    return crypto.createHash('sha256').update(canonicalPayload).digest('hex');
  }

  getCachedResponse(taskName, prompt, scope = {}) {
    const key = this.makeCacheKey(taskName, prompt, scope);
    const now = Date.now();

    if (this.db) {
      const stmt = this.db.prepare(`
        SELECT provider, model, account_id, response_text
        FROM llm_response_cache
        WHERE cache_key = ? AND expires_at_ms > ?
      `);
      const row = stmt.get(key, now);
      if (!row) return null;
      return {
        provider: row.provider,
        model: row.model,
        accountId: row.account_id,
        text: row.response_text
      };
    }

    const entry = this.memoryCache.get(key);
    if (!entry || now >= entry.expiresAtMs) return null;
    return {
      provider: entry.provider,
      model: entry.model,
      accountId: entry.accountId,
      text: entry.text
    };
  }

  setCachedResponse(taskName, prompt, { provider, model, accountId, text, ttlMinutes = 10080, scope = {} }) {
    const key = this.makeCacheKey(taskName, prompt, scope);
    const now = Date.now();
    const expiresAtMs = now + ttlMinutes * 60_000;
    const worldId = String(scope.worldId ?? 'default_world');
    const personId = String(scope.personId ?? 'global');
    const worldVersion = String(scope.worldVersion ?? 'v0');
    const requireJson = scope.requireJson ? 1 : 0;

    if (this.db) {
      const stmt = this.db.prepare(`
        INSERT INTO llm_response_cache (
          cache_key, task_name, world_id, person_id, world_version, require_json,
          provider, model, account_id, response_text, created_at_ms, expires_at_ms
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(cache_key) DO UPDATE SET
          response_text = excluded.response_text,
          expires_at_ms = excluded.expires_at_ms
      `);
      stmt.run(
        key,
        taskName,
        worldId,
        personId,
        worldVersion,
        requireJson,
        provider,
        model,
        accountId,
        text,
        now,
        expiresAtMs
      );
      return;
    }

    this.memoryCache.set(key, {
      provider,
      model,
      accountId,
      text,
      worldId,
      personId,
      worldVersion,
      requireJson: Boolean(requireJson),
      expiresAtMs
    });
    this._persistJsonFallback();
  }

  getAccountUsage(accountKey, dayKey) {
    if (this.db) {
      const stmt = this.db.prepare(`
        SELECT request_count, success_count, failure_count, estimated_tokens,
               cooldown_until_ms, cooldown_reason, last_error
        FROM llm_account_daily_usage
        WHERE account_id = ? AND day_key = ?
      `);
      const row = stmt.get(accountKey, dayKey);
      if (!row) return null;
      return {
        requestsToday: row.request_count,
        successCount: row.success_count,
        failureCount: row.failure_count,
        estimatedTokens: row.estimated_tokens,
        cooldownUntilMs: row.cooldown_until_ms,
        cooldownReason: row.cooldown_reason,
        lastError: row.last_error
      };
    }

    return this.memoryUsage.get(`${accountKey}::${dayKey}`) ?? null;
  }

  saveAccountUsage(accountKey, dayKey, usage) {
    const record = {
      requestsToday: usage.requestsToday ?? 0,
      successCount: usage.successCount ?? 0,
      failureCount: usage.failureCount ?? 0,
      estimatedTokens: usage.estimatedTokens ?? 0,
      cooldownUntilMs: usage.cooldownUntilMs ?? 0,
      cooldownReason: usage.cooldownReason ?? null,
      lastError: usage.lastError ?? null
    };

    if (this.db) {
      const stmt = this.db.prepare(`
        INSERT INTO llm_account_daily_usage (
          account_id, day_key, request_count, success_count, failure_count,
          estimated_tokens, cooldown_until_ms, cooldown_reason, last_error
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(account_id, day_key) DO UPDATE SET
          request_count = excluded.request_count,
          success_count = excluded.success_count,
          failure_count = excluded.failure_count,
          estimated_tokens = excluded.estimated_tokens,
          cooldown_until_ms = excluded.cooldown_until_ms,
          cooldown_reason = excluded.cooldown_reason,
          last_error = excluded.last_error
      `);
      stmt.run(
        accountKey,
        dayKey,
        record.requestsToday,
        record.successCount,
        record.failureCount,
        record.estimatedTokens,
        record.cooldownUntilMs,
        record.cooldownReason,
        record.lastError
      );
      return;
    }

    this.memoryUsage.set(`${accountKey}::${dayKey}`, record);
    this._persistJsonFallback();
  }

  /**
   * Komprimiert private NPC-Erinnerungen aus recall()/beliefs() faktentreu:
   * - Standardmaessig KEIN Stoppwort-Stripping (erhaelt Negationen & Kausalitaet wie "nicht", "kein", "ohne", "aber", "weil").
   * - Grosszuegigeres Zeichenlimit (Default 220 Zeichen) mit sauberer Wortgrenzen-Kuerzung.
   */
  static compressMemoriesForPrompt(memories = [], { maxItems = 4, maxCharsPerItem = 220, stripStopwords = false } = {}) {
    // Selbst wenn stripStopwords explizit aktiviert wird, duerfen Negationen oder Kausalmarker niemals entfernt werden
    const safeArticlesOnly = /\b(der|die|das|ein|eine|einer)\b/gi;
    return memories
      .slice(0, maxItems)
      .map((m) => {
        const kind = m.knowledgeType ?? m.kind ?? 'OBS';
        const cert = typeof m.certainty === 'number' ? Math.round(m.certainty * 100) :
          typeof m.confidence === 'number' ? Math.round(m.confidence) : 100;
        const val = typeof m.valence === 'number' ? (m.valence >= 0 ? `+${m.valence}` : `${m.valence}`) : '0';
        let rawText = String(m.summary ?? m.topic ?? m.content ?? '').replace(/\s+/g, ' ').trim();
        if (stripStopwords) {
          rawText = rawText.replace(safeArticlesOnly, '').replace(/\s+/g, ' ').trim();
        }
        const shortText = rawText.length > maxCharsPerItem
          ? `${rawText.slice(0, Math.max(1, maxCharsPerItem - 1)).trim()}…`
          : rawText;
        return `[${kind}|c:${cert}%|v:${val}] ${shortText}`;
      })
      .join(' ; ');
  }
}
