# DEV75 · Institutionen, Wetter/Jahreszeiten & Gezieltes Refactoring

**Stand:** 27.11.2026 · **Aufbauend auf:** `DEV74` (`docs/DEV74_AUSBAU_PHASE2_UND_CHUNKS.md`)  
**Kompatibilität:** Keine Änderung an SQLite-Schemata, Event-Versionen, kompilierter TypeScript-Laufzeit (`simulation/dist`, 155 Fingerabdrücke unverändert) oder bestehenden Spielständen.

## Neue Simulations- & Atmosphären-Module

### 1. Dreistufiges Institutionen-Modell (`simulation/sandbox-web/institutions-policy.mjs`)
- **`INSTITUTION_TIERS` & `evaluateInstitutionalValidity`**: Trennt strikt zwischen persönlicher Gewohnheit (`HABIT`), befristeter freiwilliger Vereinbarung mit Beteiligten- und Eigentümerzustimmung (`LOCAL_AGREEMENT`) sowie verbindlicher öffentlicher Regel (`PUBLIC_RULE`), die zwingend Gründerherkunft (`founderOriginIds`) und aktives Mandat (`activeMandateHolderIds`) verlangt.
- **`checkInstitutionalSlotConflict`**: Prüft laufende Ressourcenkonflikte (z. B. Werkbank-Zeitslots) deterministisch gegen aktive, nicht abgelaufene Vereinbarungen.

### 2. Deterministisches Wetter- & Jahreszeiten-Modell (`simulation/sandbox-web/weather-seasons.mjs`)
- **`evaluateSeasonWeather(simMinute, { seed, daysPerSeason })`**: Leitet Jahreszeit (`SPRING`, `SUMMER`, `AUTUMN`, `WINTER`) und 3-Stunden-Wetterblöcke (`CLEAR`, `CLOUDY`, `RAIN`, `STORM`, `COLD_SNAP`) ohne zusätzliche Datenbankfelder ab und liefert konkrete Modifikatoren (`waterCatchmentBonus`, `gardenGrowthFactor`, `outdoorRestPenalty`, `lightTint`).
- **Visuelle Schicht (`render/world-fx.mjs`, `dashboard/semantics.mjs`)**: `drawWeatherAtmosphere` zeichnet dezente Regen-/Sturm- und Kälte-Effekte rein darstellerisch; `seasonWeatherLabel` formatiert kompakte deutsche HUD-Labels.

## Gezieltes Refactoring (Architektur-Hygiene)
- **`dashboard/inspector-panel.mjs`**: Der dichte Bewohner-Inspektor-Builder (inkl. AP07 „Warum jetzt?“-Belegspur) wurde aus `dashboard/dashboard.js` in ein eigenständiges, unit-getestetes ES-Modul extrahiert und in der statischen Routen-Whitelist von `simulation/sandbox-web/server.mjs` (`'/inspector-panel.mjs'`) freigegeben.
- **`simulation/sandbox-web/expansion-facade.mjs`**: Bündelt alle fünf neuen Ausbau-Module (`candidate-scorer`, `economy-sfc`, `institutions-policy`, `weather-seasons`, `chunk-world-bridge`) samt `evaluateExpansionDiagnostics` über eine einzige, zyklusfreie Fassade.

## Geprüft
- Alle Unit-Tests (`institutions-policy`, `weather-seasons`, `candidate-scorer`, `economy-sfc`, `chunk-world-bridge`, `mind/event-trigger`, `dashboard/semantics` + `inspector-panel`).
- Alle 6 statischen Architektur-, Port-, Dispatcher- und Build-Prüfungen bestanden (0 Zyklen, 0 Grenzverletzungen, 155 Build-Fingerabdrücke OK).
