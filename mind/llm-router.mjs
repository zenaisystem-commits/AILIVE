import fs from 'node:fs';
import path from 'node:path';
import { SqliteLlmCacheAndQuotaStore } from './llm-sqlite-cache.mjs';

/**
 * Multi-Account, Multi-Endpoint & API-Vorrats-Router (v1.3.0 fuer AI Living World SDK 0.4.6).
 *
 * Wichtige Neuerungen gegenueber v1.2.0:
 * - Trennt Account-weite Key-Quarantaene (HTTP 401/403) sauber von modell-spezifischen
 *   Fehlern (HTTP 400/404/422 -> Cooldown nur fuer [accountId + model], nicht fuer den ganzen Account).
 * - Beruecksichtigt Token-Rate-Limits (minuteTokenLimitHint / dailyTokenLimitHint, z. B. Groq 8.000 TPM).
 * - Erzwingt Privacy-Isolation bei executeBundledNpcPrompts (kein Mischen privater NPC-Memories).
 * - Unterstuetzt lokale Endpunkte ohne API-Key (requiresApiKey: false fuer ollama_local).
 * - Kontextsensitives Caching (worldId, personId, worldVersion, taskName, requireJson).
 */
export class MultiAccountLlmRouter {
  constructor(options = {}) {
    this.configPath = options.configPath ?? path.resolve(process.cwd(), 'llm-providers.config.json');
    this.config = options.configObject ?? JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.env = options.env ?? process.env;
    this.cacheStore = options.cacheStore ?? new SqliteLlmCacheAndQuotaStore({
      dbPath: this.config.costOptimizations?.sqliteCachePath ?? './.alw-llm-quota-cache.sqlite',
      useSqlite: this.config.costOptimizations?.persistCacheInSqlite ?? false
    });
    this.usageStats = new Map();
    this.modelCooldowns = new Map(); // Key: `${statKey}::${modelName}` -> { cooldownUntilMs, reason, lastError }
    this.endpointHealth = new Map();
    this.failoverLog = [];
    this._initAccountStats();
  }

  _initAccountStats() {
    const today = this._currentPacificDay();
    const providers = this.config.providers ?? {};

    for (const [providerName, provCfg] of Object.entries(providers)) {
      for (const acc of provCfg.accounts ?? []) {
        const statKey = `${providerName}:${acc.id}`;
        const persisted = this.cacheStore.getAccountUsage(statKey, today);
        this.usageStats.set(statKey, {
          provider: providerName,
          accountId: acc.id,
          label: acc.label ?? acc.id,
          emailHint: acc.emailHint ?? '',
          requestsToday: persisted?.requestsToday ?? 0,
          estimatedTokensToday: persisted?.estimatedTokens ?? 0,
          successCount: persisted?.successCount ?? 0,
          failureCount: persisted?.failureCount ?? 0,
          dayKey: today,
          minuteEvents: [], // [{ ts, tokens }]
          cooldownUntilMs: persisted?.cooldownUntilMs ?? 0,
          cooldownReason: persisted?.cooldownReason ?? null,
          lastError: persisted?.lastError ?? null
        });
      }
    }

    for (const item of this.config.universalApiReservoir ?? []) {
      const statKey = `reservoir:${item.id}`;
      const persisted = this.cacheStore.getAccountUsage(statKey, today);
      this.usageStats.set(statKey, {
        provider: item.provider ?? 'reservoir',
        accountId: item.id,
        label: item.label ?? item.id,
        emailHint: item.emailHint ?? '',
        requestsToday: persisted?.requestsToday ?? 0,
        estimatedTokensToday: persisted?.estimatedTokens ?? 0,
        successCount: persisted?.successCount ?? 0,
        failureCount: persisted?.failureCount ?? 0,
        dayKey: today,
        minuteEvents: [],
        cooldownUntilMs: persisted?.cooldownUntilMs ?? 0,
        cooldownReason: persisted?.cooldownReason ?? null,
        lastError: persisted?.lastError ?? null
      });
    }
  }

  _currentPacificDay() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  }

  _resolveApiKey(accountOrItem, provCfg = null) {
    if (accountOrItem?.requiresApiKey === false || provCfg?.requiresApiKey === false || accountOrItem?.provider === 'ollama_local') {
      return 'LOCAL_NO_KEY_REQUIRED';
    }
    if (accountOrItem?.apiKeyEnv && this.env?.[accountOrItem.apiKeyEnv] && String(this.env[accountOrItem.apiKeyEnv]).trim() !== '') {
      return String(this.env[accountOrItem.apiKeyEnv]).trim();
    }
    if (accountOrItem?.apiKeyEnv === 'GEMINI_API_KEY_1' && this.env?.GEMINI_API_KEY) {
      return String(this.env.GEMINI_API_KEY).trim() || null;
    }
    return null;
  }

  _estimateTokens(promptText = '', maxOutputTokens = 120) {
    const promptChars = String(promptText ?? '').length;
    return Math.ceil(promptChars / 3.8) + Math.ceil(maxOutputTokens * 0.75);
  }

  /**
   * Liefert alle konfigurierten API-Basisadressen (Primaer + Ersatz-Adressen) fuer einen Account,
   * gefiltert nach aktuell gesunden/verfuegbaren URLs.
   */
  _resolveCandidateUrls(provCfg, account) {
    const rawUrls = [
      ...(Array.isArray(account.customApiUrls) ? account.customApiUrls : []),
      ...(account.apiUrl ? [account.apiUrl] : []),
      ...(Array.isArray(account.apiUrls) ? account.apiUrls : []),
      ...(provCfg?.baseUrl ? [provCfg.baseUrl] : []),
      ...(Array.isArray(provCfg?.backupBaseUrls) ? provCfg.backupBaseUrls : [])
    ]
      .map((u) => String(u ?? '').trim())
      .filter(Boolean);

    // The host must opt in to HTTPS endpoints or an explicit loopback local model.
    const uniqueUrls = [...new Set(rawUrls)].filter(url => {
      try {
        const u = new URL(url);
        return !u.username && !u.password && !u.search && !u.hash && (u.protocol === 'https:' ||
          (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)));
      } catch { return false; }
    });
    const nowMs = Date.now();

    return uniqueUrls.filter((url) => {
      const h = this.endpointHealth.get(url);
      if (!h) return true;
      return nowMs >= h.cooldownUntilMs;
    });
  }

  _isModelAvailableForAccount(statKey, modelName, nowMs) {
    const modelKey = `${statKey}::${modelName}`;
    const mc = this.modelCooldowns.get(modelKey);
    if (!mc) return true;
    return nowMs >= mc.cooldownUntilMs;
  }

  _isStatEntryAvailable(statKey, accountCfg, provCfg, taskName, modelName, nowMs) {
    const apiKey = this._resolveApiKey(accountCfg, provCfg);
    if (!apiKey) return false;

    if (this.config.globalSettings?.strictFreeTierOnly && accountCfg.tier !== 'free') {
      return false;
    }

    if (taskName && Array.isArray(accountCfg.allowedTasks) && accountCfg.allowedTasks.length > 0) {
      if (!accountCfg.allowedTasks.includes(taskName)) return false;
    }

    const stats = this.usageStats.get(statKey);
    if (!stats) return false;

    const today = this._currentPacificDay();
    if (stats.dayKey !== today) {
      stats.dayKey = today;
      stats.requestsToday = 0;
      stats.estimatedTokensToday = 0;
    }

    if (nowMs < stats.cooldownUntilMs) return false;
    if (modelName && !this._isModelAvailableForAccount(statKey, modelName, nowMs)) return false;

    if (accountCfg.dailyRequestLimitHint && stats.requestsToday >= accountCfg.dailyRequestLimitHint) {
      return false;
    }

    if (accountCfg.dailyTokenLimitHint && stats.estimatedTokensToday >= accountCfg.dailyTokenLimitHint) {
      return false;
    }

    stats.minuteEvents = stats.minuteEvents.filter((ev) => nowMs - ev.ts < 60_000);
    if (accountCfg.minuteRequestLimitHint && stats.minuteEvents.length >= accountCfg.minuteRequestLimitHint) {
      return false;
    }

    if (accountCfg.minuteTokenLimitHint) {
      const tokensLastMinute = stats.minuteEvents.reduce((sum, ev) => sum + (ev.tokens ?? 0), 0);
      if (tokensLastMinute >= accountCfg.minuteTokenLimitHint) {
        return false;
      }
    }

    return true;
  }

  /**
   * Erstellt die vollstaendige Kette an Kandidaten (Primaer-Kaskade -> restliche Provider-Accounts -> Universal-Notvorrat).
   */
  _buildExecutionTargets(taskName) {
    const taskCfg = this.config.taskRouting?.[taskName];
    if (!taskCfg) {
      throw new Error(`Unbekannte Aufgabe in taskRouting: "${taskName}"`);
    }

    const nowMs = Date.now();
    const targets = [];
    const seenTargetKeys = new Set();

    const addTarget = (target) => {
      const dedupeKey = `${target.statKey}::${target.modelName}`;
      if (seenTargetKeys.has(dedupeKey)) return;
      seenTargetKeys.add(dedupeKey);
      targets.push(target);
    };

    const cascadeSteps = Array.isArray(taskCfg.cascade) && taskCfg.cascade.length > 0
      ? taskCfg.cascade
      : [
          ...(taskCfg.preferredModel ? [{ provider: taskCfg.preferredProvider ?? 'gemini', model: taskCfg.preferredModel, accountPool: taskCfg.accountPool ?? [] }] : []),
          ...(taskCfg.fallbackModel ? [{ provider: taskCfg.preferredProvider ?? 'gemini', model: taskCfg.fallbackModel, accountPool: taskCfg.accountPool ?? [] }] : [])
        ];

    for (const step of cascadeSteps) {
      const provCfg = this.config.providers?.[step.provider];
      if (!provCfg?.enabled) continue;

      const modelMeta = provCfg.models?.[step.model];
      if (!modelMeta?.enabled) continue;
      if (this.config.globalSettings?.strictFreeTierOnly && !modelMeta.freeTierEligible) continue;

      const poolIds = step.accountPool ?? [];
      const matchingAccounts = (provCfg.accounts ?? [])
        .filter((acc) => {
          const inPool = poolIds.length === 0 || poolIds.includes(acc.id);
          return inPool && this._isStatEntryAvailable(`${step.provider}:${acc.id}`, acc, provCfg, taskName, step.model, nowMs);
        })
        .sort((a, b) => {
          const sA = this.usageStats.get(`${step.provider}:${a.id}`)?.requestsToday ?? 0;
          const sB = this.usageStats.get(`${step.provider}:${b.id}`)?.requestsToday ?? 0;
          return sA - sB;
        });

      for (const acc of matchingAccounts) {
        const urls = this._resolveCandidateUrls(provCfg, acc);
        if (urls.length === 0) continue;
        addTarget({
          statKey: `${step.provider}:${acc.id}`,
          providerName: step.provider,
          provCfg,
          apiFormat: provCfg.apiFormat ?? 'openai_compatible',
          account: acc,
          modelName: step.model,
          modelMeta,
          candidateUrls: urls
        });
      }
    }

    if (this.config.globalSettings?.autoFallbackToEntireReservoir !== false) {
      for (const [providerName, provCfg] of Object.entries(this.config.providers ?? {})) {
        if (!provCfg?.enabled) continue;

        const enabledModels = Object.entries(provCfg.models ?? {})
          .filter(([, m]) => m.enabled && (!this.config.globalSettings?.strictFreeTierOnly || m.freeTierEligible));

        for (const [modelName, modelMeta] of enabledModels) {
          const availableAccounts = (provCfg.accounts ?? [])
            .filter((acc) => this._isStatEntryAvailable(`${providerName}:${acc.id}`, acc, provCfg, null, modelName, nowMs))
            .sort((a, b) => {
              const sA = this.usageStats.get(`${providerName}:${a.id}`)?.requestsToday ?? 0;
              const sB = this.usageStats.get(`${providerName}:${b.id}`)?.requestsToday ?? 0;
              return sA - sB;
            });

          for (const acc of availableAccounts) {
            const urls = this._resolveCandidateUrls(provCfg, acc);
            if (urls.length === 0) continue;
            addTarget({
              statKey: `${providerName}:${acc.id}`,
              providerName,
              provCfg,
              apiFormat: provCfg.apiFormat ?? 'openai_compatible',
              account: acc,
              modelName,
              modelMeta,
              candidateUrls: urls
            });
          }
        }
      }

      for (const item of this.config.universalApiReservoir ?? []) {
        if (item.enabled === false) continue;
        const statKey = `reservoir:${item.id}`;
        if (!this._isStatEntryAvailable(statKey, item, item, null, item.model, nowMs)) continue;

        const urls = this._resolveCandidateUrls(null, item);
        if (urls.length === 0) continue;

        addTarget({
          statKey,
          providerName: item.provider ?? 'reservoir',
          provCfg: item,
          apiFormat: item.apiFormat ?? 'openai_compatible',
          account: item,
          modelName: item.model,
          modelMeta: { enabled: true, freeTierEligible: true, supportsThinkingConfig: item.provider === 'gemini' },
          candidateUrls: urls
        });
      }
    }

    return targets;
  }

  /**
   * Klassifiziert jeden Fehler differenziert:
   * - HTTP 401/403 -> Account-Key-Quarantaene (authOrInvalidKey4xxSeconds, Default 3600s)
   * - HTTP 400/404/422 -> Modell-/Payload-Cooldown NUR fuer (statKey, modelName) (modelOrPayload4xxSeconds, Default 1800s),
   *   Account bleibt fuer andere Modelle sofort nutzbar!
   * - HTTP 429 -> Rate-Limit-Pause fuer Account (rateLimit429Seconds, Default 65s)
   * - HTTP 5xx / Timeout / Netzwerk -> Endpunkt- und kurzer Account-Cooldown
   */
  _applyFailurePolicy(statKey, modelName, apiUrl, err) {
    const stats = this.usageStats.get(statKey);
    const cdCfg = this.config.globalSettings?.cooldowns ?? {};
    const nowMs = Date.now();

    const status = err.status ?? 0;
    const code = err.code ?? 'UNKNOWN_ERROR';

    let accountCooldownSec = 0;
    let modelCooldownSec = 0;
    let urlCooldownSec = 0;
    let reason = code;

    if (status === 429) {
      accountCooldownSec = cdCfg.rateLimit429Seconds ?? 65;
      reason = 'HTTP_429_RATE_LIMIT';
    } else if (status === 401 || status === 403) {
      accountCooldownSec = cdCfg.authOrInvalidKey4xxSeconds ?? 3600;
      reason = `HTTP_${status}_INVALID_OR_FORBIDDEN_KEY`;
    } else if (status === 400 || status === 404 || status === 422) {
      modelCooldownSec = cdCfg.modelOrPayload4xxSeconds ?? 1800;
      reason = `HTTP_${status}_MODEL_OR_PAYLOAD_REJECTED`;
    } else if (status >= 500) {
      accountCooldownSec = cdCfg.serverError5xxSeconds ?? 30;
      urlCooldownSec = cdCfg.serverError5xxSeconds ?? 30;
      reason = `HTTP_${status}_SERVER_DOWN`;
    } else if (code === 'EMPTY_RESPONSE' || code === 'INVALID_JSON_OUTPUT') {
      modelCooldownSec = cdCfg.emptyResponseSeconds ?? 20;
      accountCooldownSec = cdCfg.emptyResponseSeconds ?? 20;
      reason = code;
    } else if (code === 'TIMEOUT_OR_ABORT' || code === 'NETWORK_ERROR') {
      accountCooldownSec = cdCfg.timeoutOrNetworkSeconds ?? 25;
      urlCooldownSec = cdCfg.timeoutOrNetworkSeconds ?? 25;
      reason = code;
    } else {
      accountCooldownSec = cdCfg.timeoutOrNetworkSeconds ?? 25;
    }

    if (modelCooldownSec > 0 && modelName) {
      this.modelCooldowns.set(`${statKey}::${modelName}`, {
        cooldownUntilMs: nowMs + modelCooldownSec * 1000,
        reason,
        lastError: reason
      });
    }

    if (stats) {
      stats.failureCount += 1;
      stats.lastError = `${reason} (${modelName})`;
      if (accountCooldownSec > 0) {
        stats.cooldownReason = reason;
        stats.cooldownUntilMs = nowMs + accountCooldownSec * 1000;
      }
      this.cacheStore.saveAccountUsage(statKey, stats.dayKey, stats);
    }

    if (urlCooldownSec > 0 && apiUrl) {
      this.endpointHealth.set(apiUrl, {
        cooldownUntilMs: nowMs + urlCooldownSec * 1000,
        lastError: reason
      });
    }

    this.failoverLog.push({
      timestampIso: new Date(nowMs).toISOString(),
      target: statKey,
      model: modelName,
      apiUrl,
      reason,
      scope: modelCooldownSec > 0 && accountCooldownSec === 0 ? 'model_only' : 'account',
      message: reason
    });
    if (this.failoverLog.length > 100) {
      this.failoverLog.shift();
    }
  }

  _validateResponseText(text, requireJson = false) {
    const rejectEmpty = this.config.globalSettings?.rejectEmptyResponses !== false;
    const minChars = this.config.globalSettings?.minResponseChars ?? 2;
    const trimmed = String(text ?? '').trim();

    if (rejectEmpty && trimmed.length < minChars) {
      const err = new Error(`Antwort war leer oder zu kurz (${trimmed.length} Zeichen)`);
      err.code = 'EMPTY_RESPONSE';
      throw err;
    }

    if (requireJson) {
      try {
        const cleanJson = trimmed.replace(/^```json\s*|\s*```$/g, '').trim();
        JSON.parse(cleanJson);
      } catch {
        const err = new Error('Antwort war kein valides JSON trotz requireJsonOutput=true');
        err.code = 'INVALID_JSON_OUTPUT';
        throw err;
      }
    }

    return trimmed;
  }

  async executeTask(taskName, {
    prompt,
    significance = 1.0,
    requireJson = false,
    fallbackFn = null,
    cacheScope = {}
  } = {}) {
    const opt = this.config.costOptimizations ?? {};
    const taskCfg = this.config.taskRouting?.[taskName];
    const mustBeJson = Boolean(requireJson || taskCfg?.requireJsonOutput);

    const normalizedScope = {
      worldId: cacheScope.worldId ?? 'default_world',
      personId: cacheScope.personId ?? 'global',
      worldVersion: cacheScope.worldVersion ?? 'v0',
      requireJson: mustBeJson,
      model: cacheScope.model ?? 'cascade'
    };

    const privateRequest = cacheScope.sensitive === true;
    // 1. Relevanz-Schranke: Unwichtige Ticks sparen API-Kontingent
    if (significance < (opt.minSignificanceForLlmCall ?? 0)) {
      return {
        ok: true,
        source: 'skipped_low_significance',
        provider: null,
        model: 'deterministic-core',
        accountId: null,
        apiUrl: null,
        failoverAttempts: 0,
        text: typeof fallbackFn === 'function' ? fallbackFn() : null
      };
    }

    // 2. Kontextsensitiven Antwort-Cache pruefen
    if (opt.enableResponseCache && !privateRequest) {
      const cached = this.cacheStore.getCachedResponse(taskName, prompt, normalizedScope);
      if (cached) {
        return {
          ok: true,
          source: 'local_cache',
          provider: cached.provider,
          model: cached.model,
          accountId: cached.accountId,
          apiUrl: 'cache',
          failoverAttempts: 0,
          text: cached.text
        };
      }
    }

    const targets = this._buildExecutionTargets(taskName);
    let failoverAttempts = 0;

    // 3. Vorrat der Reihe nach abarbeiten (inkl. Ersatz-URLs pro Account)
    for (const target of targets) {
      const stats = this.usageStats.get(target.statKey);
      const nowMs = Date.now();
      if (stats && nowMs < stats.cooldownUntilMs) continue;
      if (!this._isModelAvailableForAccount(target.statKey, target.modelName, nowMs)) continue;

      for (const baseUrl of target.candidateUrls) {
        try {
          // Count every dispatched request (even HTTP errors), never just successes.
          if (!this._isStatEntryAvailable(target.statKey, target.account, target.provCfg, taskName, target.modelName, Date.now())) break;
          const maxOutputTokens = taskCfg?.maxOutputTokens ?? 140;
          if (stats) {
            const estimated = this._estimateTokens(prompt, maxOutputTokens);
            stats.requestsToday += 1;
            stats.estimatedTokensToday += estimated;
            stats.minuteEvents.push({ts: Date.now(), tokens: estimated});
            this.cacheStore.saveAccountUsage(target.statKey, stats.dayKey, stats);
          }
          const result = await this._dispatchSingleCall({
            apiFormat: target.apiFormat,
            baseUrl,
            provCfg: target.provCfg,
            account: target.account,
            modelName: target.modelName,
            modelMeta: target.modelMeta,
            prompt,
            maxOutputTokens,
            temperature: taskCfg?.temperature ?? 0.5,
            requireJson: mustBeJson
          });

          const validText = this._validateResponseText(result.text, mustBeJson);
          if (stats) {
            stats.successCount += 1;
            stats.cooldownReason = null;
            this.cacheStore.saveAccountUsage(target.statKey, stats.dayKey, stats);
          }

          if (opt.enableResponseCache && !privateRequest) {
            this.cacheStore.setCachedResponse(taskName, prompt, {
              provider: target.providerName,
              model: target.modelName,
              accountId: target.account.id,
              text: validText,
              ttlMinutes: opt.cacheTtlMinutes ?? 10080,
              scope: normalizedScope
            });
          }

          return {
            ok: true,
            source: 'live_api',
            provider: target.providerName,
            model: target.modelName,
            accountId: target.account.id,
            accountLabel: target.account.label,
            emailHint: target.account.emailHint ?? null,
            apiUrl: baseUrl,
            failoverAttempts,
            text: validText,
            inputTokens: result.usage?.inputTokens ?? null,
            outputTokens: result.usage?.outputTokens ?? null
          };
        } catch (err) {
          failoverAttempts += 1;
          this._applyFailurePolicy(target.statKey, target.modelName, baseUrl, err);
          // Bei Auth-/Rate-Limit-/Modell-/Validierungsfehlern nicht dieselbe Anfrage auf Backup-URLs desselben Accounts wiederholen
          if (
            err.status === 429 ||
            err.status === 401 ||
            err.status === 403 ||
            err.status === 400 ||
            err.status === 404 ||
            err.status === 422 ||
            err.code === 'EMPTY_RESPONSE' ||
            err.code === 'INVALID_JSON_OUTPUT'
          ) {
            break;
          }
        }
      }
    }

    // 4. Deterministischer Offline-Fallback, wenn der gesamte Vorrat erschoepft oder offline ist
    if (this.config.globalSettings?.fallbackToOfflineRules && typeof fallbackFn === 'function') {
      return {
        ok: true,
        source: 'offline_fallback',
        provider: 'local_core',
        model: 'deterministic-rules',
        accountId: null,
        apiUrl: null,
        failoverAttempts,
        text: fallbackFn()
      };
    }

    return {
      ok: false,
      source: 'exhausted',
      provider: null,
      model: null,
      accountId: null,
      apiUrl: null,
      failoverAttempts,
      error: 'Alle API-Adressen und Accounts im Vorrat wurden geprueft und lieferten keine gueltige Antwort.'
    };
  }

  /**
   * Verarbeitet mehrere NPC-Anfragen unter Wahrung der SDK-0.4.6-Privacy-Grenze:
   * - Standardmaessig (bundleMultipleNpcsInOneRequest: false) oder sobald private Erinnerungen (MEM:/BEL:)
   *   enthalten sind, wird jeder NPC strikt isoliert in einem eigenen Request aufgerufen (kein Cross-NPC-Leak!).
   * - Nur wenn bundleMultipleNpcsInOneRequest explizit aktiviert ist UND alle Items rein oeffentlich sind
   *   (allowPublicBatching: true, keine MEM:/BEL:-Bloecke), erfolgt ein gebuendelter Call.
   */
  async executeBundledNpcPrompts(taskName, npcItems = [], { allowPublicBatching = false } = {}) {
    // Private contexts are never coalesced even if a user enables the legacy batching flag.
    const bundlingEnabled = this.config.costOptimizations?.bundleMultipleNpcsInOneRequest === true;
    const containsPrivateData = npcItems.some(item => item.hasPrivateContext !== false);
    // Never trust a caller-provided flag to declare data public when prompt itself contains private markers.
    const containsPrivateMarkers = npcItems.some(item => /\b(MEM|BEL):/i.test(String(item.prompt ?? '')));

    if (!bundlingEnabled || !allowPublicBatching || containsPrivateData || containsPrivateMarkers) {
      const results = [];
      let totalFailovers = 0;
      for (const item of npcItems) {
        const singleRes = await this.executeTask(taskName, {
          prompt: item.prompt,
          significance: item.significance ?? 0.85,
          requireJson: false,
          cacheScope: {
            worldId: item.worldId ?? 'default_world',
            personId: item.id ?? 'npc',
            worldVersion: item.worldVersion ?? 'v0',
            sensitive: containsPrivateData || containsPrivateMarkers
          },
          fallbackFn: () => item.fallbackText ?? '...'
        });
        totalFailovers += singleRes.failoverAttempts ?? 0;
        results.push({
          id: item.id,
          reply: singleRes.text ?? item.fallbackText ?? '...',
          provider: singleRes.provider,
          model: singleRes.model,
          source: singleRes.source
        });
      }

      return {
        ok: true,
        isolatedPrivacyMode: true,
        source: results[0]?.source ?? 'isolated_batch',
        provider: results[0]?.provider ?? null,
        model: results[0]?.model ?? null,
        failoverAttempts: totalFailovers,
        results,
        text: JSON.stringify(results.map(({ id, reply }) => ({ id, reply })))
      };
    }

    const maxBatch = this.config.costOptimizations?.maxNpcsPerBundledRequest ?? 5;
    const slice = npcItems.slice(0, maxBatch);

    const bundledPrompt = [
      'Antworte ausschliesslich als valides JSON-Array in exakt derselben Reihenfolge: [{"id":"...","reply":"..."}]',
      ...slice.map((item, idx) => `${idx + 1}. [ID:${item.id}] ${item.prompt}`)
    ].join('\n');

    return this.executeTask(taskName, {
      prompt: bundledPrompt,
      significance: 0.85,
      requireJson: true,
      fallbackFn: () => JSON.stringify(slice.map((i) => ({ id: i.id, reply: i.fallbackText ?? '...' })))
    });
  }

  /** API usage is optional; unknown token counts must never masquerade as zero. */
  _readUsage(data, format) {
    const raw = format === 'gemini_native' ? data?.usageMetadata :
      format === 'gemini_interactions' ? (data?.usage ?? data?.usage_metadata ?? data?.usageMetadata) :
      data?.usage;
    const metric = (...keys) => {
      const value = keys.map(k => raw?.[k]).find(v => Number.isSafeInteger(v) && v >= 0);
      return value ?? null;
    };
    return {
      inputTokens: metric('total_input_tokens','input_tokens','input_token_count','promptTokenCount','prompt_token_count'),
      outputTokens: metric('total_output_tokens','output_tokens','output_token_count','candidatesTokenCount','candidates_token_count')
    };
  }

  async _dispatchSingleCall({ apiFormat, baseUrl, provCfg, account, modelName, modelMeta, prompt, maxOutputTokens, temperature, requireJson = false }) {
    const apiKey = this._resolveApiKey(account, provCfg);
    const timeoutMs = this.config.globalSettings?.requestTimeoutMs ?? 8000;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error(`Timeout nach ${timeoutMs}ms`)), timeoutMs);

    try {
      if (apiFormat === 'gemini_interactions') {
        // The 2026 Interactions API has explicit stateless mode and returns model_output steps.
        // Credentials stay in server-only headers, never in URL/logs or client state.
        const res = await this.fetchImpl(baseUrl, {
          method:'POST', signal:controller.signal,
          headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},
          body:JSON.stringify({model:modelName,input:prompt,store:false,
            generation_config:{max_output_tokens:maxOutputTokens,temperature,...(this.config.costOptimizations?.disableThinkingTokensByDefault&&modelMeta?.supportsThinkingConfig?{thinking_level:'minimal'}:{})},
            response_format:{type:'text',mime_type:'application/json'}})
        });
        if(!res.ok){const err=new Error(`Gemini Interactions HTTP ${res.status}`);err.status=res.status;throw err;}
        const data=await res.json();
        if(data.status && data.status!=='completed'){
          const err=new Error('Gemini Interaction was not completed');err.code='INCOMPLETE_RESPONSE';throw err;
        }
        const steps=Array.isArray(data.steps)?data.steps:[];
        const outputs=steps.filter(st=>st.type==='model_output');
        const latest=outputs.at(-1);
        const text=(latest?.content??[]).filter(item=>item.type==='text'&&typeof item.text==='string').map(item=>item.text).join('');
        return {text: text || data.output_text || (data.outputs??[]).filter(item=>item.type==='text').map(item=>item.text).join(''),
          usage:this._readUsage(data,'gemini_interactions')};
      }
      if (apiFormat === 'gemini_native') {
        const cleanBase = baseUrl.replace(/\/+$/, '');
        const url = `${cleanBase}/${encodeURIComponent(modelName)}:generateContent`;
        const generationConfig = { maxOutputTokens, temperature,
          ...(requireJson ? { responseMimeType:'application/json' } : {}) };

        if (this.config.costOptimizations?.disableThinkingTokensByDefault && modelMeta?.supportsThinkingConfig) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        const res = await this.fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig
          })
        });

        if (!res.ok) {
          const err = new Error(`Gemini HTTP ${res.status}`);
          err.status = res.status;
          throw err;
        }

        const data = await res.json();
        return {text:(data?.candidates?.[0]?.content?.parts??[]).filter(p=>typeof p?.text==='string').map(p=>p.text).join(''),
          usage:this._readUsage(data,'gemini_native')};
      }

      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey !== 'LOCAL_NO_KEY_REQUIRED') {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }

      const res = await this.fetchImpl(baseUrl, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxOutputTokens,
          temperature
        })
      });

      if (!res.ok) {
        const err = new Error(`Endpoint HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }

      const data = await res.json();
      return {text:data?.choices?.[0]?.message?.content ?? '',usage:this._readUsage(data,'openai_compatible')};
    } catch (err) {
      if (err.name === 'AbortError' || String(err.message).includes('Timeout')) {
        const timeoutErr = new Error(`API-Adresse antwortete nicht innerhalb von ${timeoutMs}ms`);
        timeoutErr.code = 'TIMEOUT_OR_ABORT';
        throw timeoutErr;
      }
      if (!err.status && !err.code) {
        err.code = 'NETWORK_ERROR';
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  getQuotaStatusReport() {
    const rows = [];
    const nowMs = Date.now();

    for (const [providerName, provCfg] of Object.entries(this.config.providers ?? {})) {
      for (const acc of provCfg.accounts ?? []) {
        const statKey = `${providerName}:${acc.id}`;
        const stats = this.usageStats.get(statKey);
        const onCooldown = nowMs < stats.cooldownUntilMs;
        const hasKey = Boolean(this._resolveApiKey(acc, provCfg));
        const activeModelLocks = [];
        for (const [mKey, mVal] of this.modelCooldowns.entries()) {
          if (mKey.startsWith(`${statKey}::`) && nowMs < mVal.cooldownUntilMs) {
            activeModelLocks.push(mKey.split('::')[1]);
          }
        }

        rows.push({
          pool: 'primary',
          provider: providerName,
          accountId: acc.id,
          emailHint: acc.emailHint ?? '',
          hasKeyConfigured: hasKey,
          status: provCfg.enabled === false
            ? 'DISABLED'
            : !hasKey
            ? 'MISSING_KEY'
            : onCooldown
            ? `COOLDOWN (${stats.cooldownReason})`
            : activeModelLocks.length > 0
            ? `READY (MODEL_COOLDOWN: ${activeModelLocks.join(',')})`
            : 'READY',
          requestsToday: `${stats.requestsToday}/${acc.dailyRequestLimitHint ?? '?'}`,
          okVsFail: `${stats.successCount}/${stats.failureCount}`,
          lastError: stats.lastError
        });
      }
    }

    for (const item of this.config.universalApiReservoir ?? []) {
      const statKey = `reservoir:${item.id}`;
      const stats = this.usageStats.get(statKey);
      if (!stats) continue;
      const onCooldown = nowMs < stats.cooldownUntilMs;
      const hasKey = Boolean(this._resolveApiKey(item, item));
      rows.push({
        pool: 'reservoir',
        provider: item.provider ?? 'reservoir',
        accountId: item.id,
        emailHint: item.emailHint ?? '',
        hasKeyConfigured: hasKey,
        status: item.enabled === false
          ? 'DISABLED'
          : !hasKey
          ? 'MISSING_KEY'
          : onCooldown
          ? `COOLDOWN (${stats.cooldownReason})`
          : 'READY',
        requestsToday: `${stats.requestsToday}/${item.dailyRequestLimitHint ?? '?'}`,
        okVsFail: `${stats.successCount}/${stats.failureCount}`,
        lastError: stats.lastError
      });
    }

    return rows;
  }

  getFailoverHistory() {
    return [...this.failoverLog];
  }
}
