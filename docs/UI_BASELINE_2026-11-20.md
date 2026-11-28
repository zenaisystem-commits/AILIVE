# UI-Baseline – 20.11.2026

**Quelle:** `AI_Living_World_Arbiter_Erste_Stufe_2026-11-20(1).zip`; ausschließlich im abgeleiteten Arbeitsordner geprüft. Kein Anspruch, dass dieses Archiv einen eventuell neueren Benutzerstand auf dem Mac repräsentiert.

- Startpfad: `Starten.command` → `launcher.mjs` → `simulation/sandbox-web/server.mjs`; Standard-Port 4242, Standard-DB `simulation/data/world.sqlite` (persistierend). Das Archiv selbst enthält keine `.sqlite`-Datei.
- Dashboard: `dashboard/index.html`, `dashboard/dashboard.js`, `dashboard/dashboard.css`; **ein** öffentlicher Beobachter, keine separate Welt.
- API: `/api/state` liefert `world.simMinute`, `world.version`, `world.localLayout`, `world.residents`, `world.lifeSummary.hunger`; `/api/events` liefert `feed.items[]` mit `at` als Simulationszeit (und `nextCursor`); `/api/clock` liefert Laufstatus/Geschwindigkeit; `/api/ai/status` den Mind-Status. Die Steuerung bleibt Operator-Token-geschützt.
- Reproduziert: Mit `createSandboxServer({port:0})` in `:memory:` war `/api/health` 200, `/api/state` enthielt sechs Bewohner und das Layout; nach `POST /api/advance` für sechs Sim-Minuten zeigte der öffentliche Feed 34 Einträge, u. a. `LocalMoveRequestedV2` und `LocalPositionAdvancedV2`, jeweils `at` numerisch. Der vorherige Dashboard-Code verwendete fälschlich `simMinute` für Chronikkarten.
- Grafik-Baseline: Raumtitel wurden **vor** Möbeln gezeichnet und nicht vermessen; Canvas-Zeichnung erfolgte in starren intrinsischen 1200×675 Pixeln, Pointerkoordinaten im alten Gerätepixelraum.
- Persistenz: Alle Serverstarts und Fortschritte in dieser Arbeit nutzten ausschließlich die Standard-DB-Option `:memory:`. Es wurde keine bestehende `simulation/data/world.sqlite` geöffnet oder geschrieben.

Keine Browser-E2E-Prüfung über echte lokale HTTP-Navigation möglich: Die Chromium-Laufzeit dieser Umgebung blockiert `http://127.0.0.1` und `file://` mit `ERR_BLOCKED_BY_ADMINISTRATOR`. Stattdessen isolierter Browser-DOM-/Canvas-Test mit echten Testwelt-Read-Models (siehe Releasebericht).
