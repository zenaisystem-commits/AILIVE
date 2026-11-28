# DEV74 · Ausbau Phase 2 & 4 Fundamente (Kandidaten-Arbiter, SFC-Ökonomie, 32×32-Chunks & Dashboard)

**Stand:** 27.11.2026 · **Aufbauend auf:** `DEV73` (`docs/DEV73_AUSBAU_PHASE1.md`)  
**Kompatibilität:** Keine Änderung an SQLite-Schemata, Event-Versionen, kompilierter TypeScript-Laufzeit (`simulation/dist`, 155 Fingerabdrücke unverändert) oder bestehenden Spielständen.

## Neue Bausteine

### 1. Erklärbarer Multi-Faktor-Kandidaten-Arbiter (`simulation/sandbox-web/candidate-scorer.mjs`)
- **`scoreResidentCandidates(candidates, { weights })`**: Einheitliche, deterministische Bewertung wählbarer Handlungsoptionen anhand von Bedürfnisdruck, Wegzeit-Abzug, bestätigter Praxiserfahrung, aktiven Zusagen, Wartezeit und begrenztem Interesse (`[-12, +12]`). Unerreichbare Optionen werden vorab sauber unter `rejected` mit Grund dokumentiert.
- **`formatDecisionTrace(scored)`**: Erzeugt eine kompakte deutsche Kausalspur (Gewinner, Einflussfaktoren, Zweitplatzierte Option, verworfene Kandidaten) für Inspektor und Diagnose.

### 2. Stock-Flow-Consistent (SFC) Ökonomie & Spezialisten-Vertretung (`simulation/sandbox-web/economy-sfc.mjs`)
- **`auditStockFlowLedger(...)`**: Prüft strikte Ganzzahlcent-Konsistenz (`Startbestand + Außen-Zuflüsse − Außen-Abflüsse === Summe aller Konten`), Nullsummen-Integrität interner Transfers, negative Salden und doppelte Transaktions-IDs.
- **`computeDynamicMarketPrice(...)`**: Berechnet deterministische, streng begrenzte Preisreaktionen (`SCARCITY` / `BALANCED` / `SURPLUS`) nach Bestandsverhältnis ohne unbegrenzte Inflation.
- **`evaluateSpecialistCoverage(...)`**: Bewertet bei Ausfall einer Schlüsselperson freiwillige, erreichbare Nachbarn nach bestätigter Praxis, Weglänge und Bedürfnispuffer — und lässt `UNSTAFFED_BOTTLENECK` ausdrücklich als gültiges Ergebnis zu.

### 3. Signierte 32×32-Chunk-Koordinaten & Stadtatelier-Compiler (`simulation/sandbox-web/chunk-world-bridge.mjs`)
- **`tileToChunk`, `chunkBounds`, `chunksForRect`, `legacyBoundsToChunks`**: Vorzeichenbehaftete 32×32-Sektor-Arithmetik (inkl. negativer Koordinaten über das 128×128-Limit hinaus) bei vollständiger Abwärtskompatibilität bestehender 80×45-Grundrisse (`0,0` bis `2,1`).
- **`compileCityDesignToBuildPlan(design, { origin })`**: Reiner, lesender Stücklisten-Compiler für Stadtatelier-Entwürfe (`wood`, `stone`, `laborMinutes`, berührte Chunks) unter strikter Wahrung von `VISUAL_PROPOSAL_NOT_CONSTRUCTED` / `AUTHORIZED_PLAN_REQUIRED`.

### 4. Dashboard-Ergänzungen (`dashboard/semantics.mjs`, `dashboard/dashboard.js`)
- **`economyFlowSummary(world)`**: Reine Leseprojektion der Haushaltskasse, reservierter Mittel, verdienter Löhne, persönlicher Wallets und offener Aufträge (unbekannte Werte bleiben `null`, nie künstlich `0`).
- **Tastenkürzel `H`**: Schaltet die Laufweg- und Engpass-Heatmap direkt über die Tastatur um (sofern kein Eingabefeld fokussiert ist).

## Geprüft
- `node --test simulation/sandbox-web/candidate-scorer.test.mjs simulation/sandbox-web/economy-sfc.test.mjs simulation/sandbox-web/chunk-world-bridge.test.mjs mind/event-trigger.test.mjs dashboard/semantics.test.mjs`
- Alle 6 statischen Architektur-, Vertrags- und Build-Prüfungen bestanden (0 Zyklen, 0 Grenzverletzungen, 155 Build-Fingerabdrücke OK).
