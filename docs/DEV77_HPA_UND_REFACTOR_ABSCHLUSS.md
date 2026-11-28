# DEV77 · HPA*-Chunk-Pfadfinder, Live-Marktsignale & Dashboard-Aufräum-Refactor

**Stand:** 27.11.2026 · **Aufbauend auf:** `DEV76` (`docs/DEV76_LIVE_VERDRAHTUNG.md`)  
**Kompatibilität:** Alle bestehenden SQLite-Spielstände, Event-Versionen und die 155 kompilierten TypeScript-Fingerabdrücke bleiben unverändert.

## Neue Bausteine & Refactoring

1. **Hierarchischer Chunk-Portal-Pfadfinder (`simulation/sandbox-web/chunk-pathfinder.mjs`)**:
   - `buildChunkPortalGraph(portals)` und `findChunkMacroRoute(graph, { fromTile, toTile })` berechnen deterministische Makro-Routen über beliebig viele signierte 32×32-Chunks (inkl. negativer Koordinaten) sowie `estimateOffscreenTravelMinutes` für ferne Bezirke.
   - Über `simulation/sandbox-web/expansion-facade.mjs` zentral re-exportiert.
2. **Chronik-Auslagerung (`dashboard/chronicle-panel.mjs`, `dashboard/dashboard.js`, `simulation/sandbox-web/server.mjs`)**:
   - Der 45-zeilige Chronik-Renderer (`renderEvents`) wurde sauber aus `dashboard/dashboard.js` in `dashboard/chronicle-panel.mjs` extrahiert (inkl. testbarer `filterVisibleChronicleEvents`-Funktion) und in `server.mjs` (`'/chronicle-panel.mjs'`) freigegeben.
3. **Live-Marktpreis- & Vertretungsanzeige (`dashboard/inspector-panel.mjs`)**:
   - Zeigt die aus `world.expansion` berechneten Orientierungspreise (`marketPricing`) sowie die aktuelle Marktstand-Vertretungslage (`specialistCoverage`) direkt im Bewohner-Inspektor an.

## Gesamtstand der Ausbau-Serie (DEV73–DEV77)
- **Mind 2.0 Basis**: Ereignisgetriebener Trigger (`mind/event-trigger.mjs`) + reale Token-Telemetrie (`mind/service.mjs`).
- **Beobachtbarkeit & Grafik**: AP07 „Warum jetzt?“-Belegspur, schaltbare Laufweg-/Engpass-Heatmap (Taste `H`), Live-Wetter-Atmosphäre & Jahreszeiten-HUD.
- **Simulation & Skalierung**: Erklärbarer Multi-Faktor-Arbiter (`candidate-scorer.mjs`), SFC-Ökonomie & Spezialisten-Vertretung (`economy-sfc.mjs`), 3-Stufen-Institutionen (`institutions-policy.mjs`), Wetter/Jahreszeiten (`weather-seasons.mjs`), signierte 32×32-Chunks + Stadtatelier-Stücklisten-Compiler (`chunk-world-bridge.mjs`) und HPA*-Portal-Pfadfinder (`chunk-pathfinder.mjs`), gebündelt in `expansion-facade.mjs` und live in `/api/state` eingebunden.
- **Dashboard-Refactoring**: `inspector-panel.mjs` und `chronicle-panel.mjs` sauber aus `dashboard.js` extrahiert.
