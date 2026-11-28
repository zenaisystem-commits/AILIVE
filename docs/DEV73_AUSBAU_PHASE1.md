# DEV73 · Ausbau Phase 1 (Mind 2.0 Basis, AP07 „Warum?“-Inspektor & Laufweg-Heatmap)

**Stand:** 27.11.2026 · **Ausgangsbasis:** `AI_Living_World_Alpha_0_1_DEV72_Grafik`  
**Kompatibilität:** Keine Änderung an SQLite-Schemata, Event-Versionen, kompilierter TypeScript-Laufzeit (`simulation/dist`, 155 Fingerabdrücke unverändert) oder bestehenden Spielständen.

## Umgesetzte Verbesserungen

### 1. Mind 2.0 Basis: Ereignisgetriebener Trigger & Session-Token-Telemetrie (`mind/service.mjs`)
- **`detectUrgentMindTrigger(perception, isSupported)`**: Reine, streng auf öffentliche Perzeption und gültige Optionen begrenzte Erkennung dringender Wendepunkte (`CRITICAL_HUNGER` ab Hunger 80 mit zulässiger `PANTRY`/`EAT`-Option, `OPEN_COMMUNITY_VOTE` bei offener Abstimmung, `REPEATED_INTENT_FAILURE` nach aktueller Ablehnung/Fehlschlag innerhalb von 15 Simulationsminuten). Keine Weitergabe fremder Privaterinnerungen.
- **Opt-in `eventDrivenTrigger` & `minEventInterval`**: Standardmäßig `false` (100 % abwärtskompatibel); per `ALW_MIND_EVENT_DRIVEN=1` und `ALW_MIND_MIN_EVENT_INTERVAL=5` aktivierbar. Hält Mindestabstand und Tagesbudget-Sperre strikt ein.
- **Reale Session-Telemetrie (`service.telemetry()`)**: Trennt gemessene (`measuredCalls`, `inputTokens`, `outputTokens`) und ungemessene (`unmeasuredCalls`) Modellaufrufe sauber, statt fehlende Provider-Werte stillschweigend als 0-Token-Messung zu tarnen. Zählt zusätzlich `eventTriggeredCalls` und `lastTriggerReason`.

### 2. AP07 Kausaler „Warum?“-Inspektor (`dashboard/semantics.mjs`, `dashboard/dashboard.js`)
- **`residentWhySummary(world, events, personId)`**: Reine, lesende Projektion der bestätigten öffentlichen Belegspur für die ausgewählte Figur — aktueller Ort und Zustand, akuter Bedürfnisdruck (Hunger, leerer Kühlschrank, leerer Tank), aktive/letzte KI-Absicht sowie letzte bestätigte Unterbrechung oder Blockade. Erfindet keine Motive oder privaten Erinnerungen.
- **Direkt sichtbar im Bewohner-Inspektor**: Die Einträge *„Warum jetzt? (Belegspur)“*, *„Bedürfnisdruck“* und (falls vorhanden) *„Letzte Blockade / Unterbrechung“* erscheinen direkt am Kopf der Personendetails.

### 3. Laufweg- & Engpass-Heatmap-Overlay (`dashboard/semantics.mjs`, `render/world-fx.mjs`, `dashboard/index.html`, `dashboard/dashboard.js`)
- **`movementHeatmapProjection(events, { personId })`**: Deterministische Auswertung geladener `LocalPositionAdvancedV2`-Ereignisse in Kachel-Besuchsdichte (`visits`), Blockaden (`blocked`) und Top-5-Engpass-Hotspots.
- **`fx.drawMovementHeatmap(ctx, heatmap, { base, tx, ty })`**: Reine Präsentationsschicht (türkise Dichte-Füllung, bernsteinfarbener Rahmen für blockierte Kacheln), schaltbar über den neuen Toolbar-Button **„Laufweg-Heatmap umschalten“** (`#toggleHeatmap`).

## Geprüft
- `node --test mind/event-trigger-telemetry.test.mjs dashboard/semantics.test.mjs`
- Alle 6 statischen Architektur-, Vertrags- und Build-Prüfungen (`check-architecture.mjs`, `check-dispatcher-contract.mjs`, `check-scoped-authority.mjs`, `check-decision-ports.mjs`, `check-operational-ports.mjs`, `check-runtime-build.mjs`).
- Hinweis: Vollständige SQLite-Langläufe (`node:sqlite`, Node ≥ 22.16) und native Mac-Browser-Klicktests bleiben nach dem Entpacken auf dem Zielrechner mit Node 22.16+ auszuführen.
