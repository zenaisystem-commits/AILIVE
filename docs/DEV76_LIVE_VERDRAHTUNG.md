# DEV76 · Live-Verdrahtung der Ausbau-Module in Server, Arbiter & Dashboard

**Stand:** 27.11.2026 · **Aufbauend auf:** `DEV75` (`docs/DEV75_INSTITUTIONEN_WETTER_UND_REFACTOR.md`)  
**Kompatibilität:** Alle bestehenden SQLite-Spielstände, Event-Versionen und die 155 kompilierten TypeScript-Fingerabdrücke bleiben unverändert.

## Live-Verdrahtung

1. **Server-Projektion (`simulation/sandbox-web/expansion-facade.mjs`, `simulation/sandbox-web/server.mjs`)**:
   - `projectLiveExpansion(worldSnapshot, { seed })` berechnet aus dem laufenden Weltzustand deterministisch und seiteneffektfrei `weather`, `chunks` (32×32-Sektoren), `marketPricing` (begrenzte Knappheits-/Überschuss-Orientierungspreise für Brot/Äpfel) und `specialistCoverage` (Vertretungsprüfung für den Marktstand).
   - `GET /api/state` liefert das Ergebnis direkt als `world.expansion` mit aus; zusätzlich steht `GET /api/expansion/diagnostics` als reiner Lese-Endpunkt zur Verfügung.
2. **Arbiter-Anbindung (`simulation/sandbox-web/resident-task-arbiter.mjs`)**:
   - Exportiert `explainTaskArbitration(candidates)` direkt über `candidate-scorer.mjs` (`scoreResidentCandidates` + `formatDecisionTrace`) für einheitliche, nachvollziehbare Entscheidungsbegründungen.
3. **Dashboard- & Canvas-Anbindung (`dashboard/index.html`, `dashboard/dashboard.js`, `dashboard/inspector-panel.mjs`)**:
   - `fx.drawWeatherAtmosphere(ctx, snapshot.expansion.weather, { w, h, now, motion })` rendert die Wetter-Atmosphäre live im Karten-Canvas direkt nach der Tageslicht-Schicht.
   - Die neue HUD-Anzeige `#weatherStatus` zeigt die aktuelle Jahreszeit und das Wetter (`seasonWeatherLabel`) neben dem Hof-Status.
   - Der Bewohner-Inspektor (`inspector-panel.mjs`) zeigt neben der Kachelkoordinate direkt den zugehörigen 32×32-Chunk `(cx, cy)` an.

## Geprüft
- Alle 41 Unit-Tests (inkl. `expansion-facade.test.mjs`) bestanden.
- Alle 6 Architektur-, Port-, Dispatcher- und Build-Prüfungen bestanden (0 Zyklen, 0 Grenzverletzungen, 155 Build-Fingerabdrücke OK).
