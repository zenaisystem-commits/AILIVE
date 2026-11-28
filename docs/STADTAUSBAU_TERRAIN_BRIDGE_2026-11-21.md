# Stadtentwicklung – echte, überprüfbare Gelände-Anschlüsse

**Stand 21. November 2026** – Fortsetzung des Grafik-/Stadtatelier-Pakets. Dies ist bewusst eine **Terrain-Stufe**, kein fertiger Stadtbau und kein autonom handelnder Stadtrat.

## Was sich jetzt technisch verändert hat

- `simulation/sandbox-web/city-terrain-bridge.mjs` nimmt die aktuelle **persistente Welt** als Ausgangspunkt. Es findet einen real existierenden, bisher gesperrten Randdurchlass mit dahinter begehbarer Gemeinschaftsfläche. Der Anschluss wird nicht aus einer hübschen Vorschaugrafik heraus frei erfunden.
- Es erzeugt einen reproduzierbaren, variablen Stadtteil-Entwurf über den vorhandenen `render/city-design.mjs`-Generator. Sein Straßenstreifen muss auf den ermittelten Durchlass treffen; Gebäude, Parzellen, Bäume und Bänke bleiben Entwurf.
- Die neue `GET /api/city/terrain-preview`-Schnittstelle ist ausschließlich lesend. Im **Stadtatelier → Anschluss an die laufende Welt → Weltanschluss prüfen** sieht man Richtung, Anschlusskoordinaten, geplante Gebäude und die neuen Weltabmessungen. Weder Vorschau noch das bloße Öffnen des Ateliers verändern einen Spielstand.
- Der Host hat zwei explizite **nur intern aufrufbare** Methoden: `proposeCityTerrain(options)` und `commitCityTerrain(proposal)`. `commitCityTerrain` führt keine direkte Mutation am Weltobjekt aus, sondern verifiziert die gesamte unveränderte, zur aktuellen Weltversion passende Planung und gibt ausschließlich ein `MAP_EXPAND` an den autoritativen WorldStore weiter. Keine neue REST-Schreibroute, kein versteckter NPC- oder Admin-Baubefehl.
- `MapBoundsExpandedV2` verschließt den **neuen** äußeren Kartenrand. Dadurch können weitere echte, journalisierte Erweiterungen angeschlossen werden. Der Renderer erhält die neuen Grenzhindernisse aus derselben kanonischen Konfiguration wie die Wegfindung. V1-Events behalten ausdrücklich ihre alte Reducer-Semantik; V2 interpretiert historische Events nicht neu.
- Die `mapSkin.viewBox`-Metadaten orientieren sich nun an den tatsächlichen Kartenabmessungen statt stets 800 × 450 anzunehmen. Keine Figur oder bestehende Einrichtung wurde verschoben.

## Grenzen, die nicht umgangen werden dürfen

1. Die laufende lokale Domain ist weiterhin auf **128×128** Kacheln und auf Expansion **nach Osten/Süden** begrenzt. Die neuen Stadtatlas-Dokumente können weiter reichen und auch negative Koordinaten haben; dieser Atlas ist **nicht** bereits die live gespeicherte Chunk-Welt.
2. Die technische Geländeerweiterung öffnet **nur** den Weg und den zugrunde liegenden Gelände-/Kontextbereich. **Keine Häuser, Straßenbeläge, Baum-Objekte, Bänke, Arbeitsplätze, Ressourcen oder Eigentumsrechte** werden dadurch gebaut. Die frei gezeichneten Hausumrisse bleiben eine visuelle Idee.
3. Technische Weltflächen dürfen nicht stillschweigend mit rechtmäßigen Bauparzellen gleichgesetzt werden. Für echte Stadtquartiere fehlen noch sektorbasierte Kollisions-/Navigationsdaten, Grundstücks-/Nutzungsrechte, gebäudespezifische Rezepte, belastbare Materiallogistik sowie Beschluss- und Bauphasen im Journal.
4. Der grafische Entwurfs-Atlas ist nicht als persistentes Architektur-Register im WorldStore übernommen. Das neue Geländejournal speichert seine **gültigen Grenzen und Durchlässe**, nicht den gesamten Entwurfsplan. Ein Neustart kann deshalb die begehbare Welt zuverlässig wiederherstellen, aber keine Häuser aus einem bloßen Vorschau-JSON als gebaut ausgeben.
5. Die öffentliche Oberfläche enthält absichtlich keine Direkt-Bau-Taste. Die Commit-Funktion ist eine vertrauenswürdige Host-Schnittstelle für künftige autorisierte Bauprozesse und Integrationstests. Das bloße Exportieren eines Entwurfs gilt nicht als Zustimmung der Bewohner.
6. Bestehende Weltarchive mit alten `MapBoundsExpandedV1`-Ereignissen behalten das bisherige Verhalten ohne zusätzliche neue Grenzmauer. Für ihre nächste Erweiterung benötigt die spätere Migration einen gesondert autorisierten, journalisierten Frontier-Upgrade-Schritt – keine stille automatische Änderung.

## Tests und Nachweis

Gezielter Befehl: `npm --prefix simulation run test:city-terrain`.

Der Integrationstest verwendet eine **isolierte SQLite-Welt**, prüft unveränderte Versionsnummern nach der Vorschau, Ablehnung manipulierten Vorschlags, technische Erweiterung erst nach bewusstem Host-Commit, eine erreichbare Route, einen **Kaltstart zwischen zwei** Stadtteilanschlüssen sowie die wiederholte Prüfung nach dem zweiten Kaltstart. Im Test: **80×45 → 80×73 → 108×73 Kacheln**, ohne neue Bewohner oder unverdiente Gebäude. Die Domain-Version für die abgedichtete Frontier wird explizit von der historischen V1-Version unterschieden. Ebenfalls abgedeckt: Größenlimit, falsche Richtung, fehlende Berechtigung und Stale-Version.

`node tools/check-architecture.mjs`, `npm --prefix simulation run build` und `node tools/check-runtime-build.mjs` sind als separate Release-Gates vorhanden.

## Nächster inhaltlicher Meilenstein

Eine **versionierte City-Sector-Registry im WorldStore** mit lokalen Chunk-Koordinaten, Straßentopologie, Boden- und Eigentumskarten sowie persistenter Entwurfsversion. Erst danach können Agenten aus **persönlichen Beobachtungen** Vorschläge für Plätze, Beleuchtung, Gärten, Fassaden und Stadtgestaltung entwickeln, über Zustimmung und öffentliche Flächen verhandeln, benötigte Materialien und Arbeiter organisieren und konkrete Bauphasen durchführen. Keine vorprogrammierten Städte, kein einheitliches Hausraster, keine kostenlosen Dekorationen.

## Abnahme der aktuellen Paketversion

- Projektweite Quick-Prüfung am 21.11.2026 **PASS**: 278/278 ausgeführte Tests in den Testschritten (neben eigenständigen Architektur-, Fingerabdruck- und Domänenprüfungen). Darin 105 generische Architektur-/Funktionsverträge, 102 Controller-/Mind-Tests, 35 Gedächtnis-/Beziehungs-/Planungstests, 19 Bedarfs-/Haushaltstests und die vier neuen Erweiterungstests.
- TypeScript-5.9.3-Projektbuild, Source/Runtime-Fingerabdruck (122 TypeScript-Module) und Architekturprüfung (258 Produktionsdateien) **PASS**.
- Zusätzlich die fünf gezielten Dashboard-/Welttestfälle sowie die zehn fokussierten Karten- und Weltidentitätstests **PASS**.
- Eine separat gestartete größere Sammlung wurde nach 48 bestandenen Teiltests vom Ausführungs-Zeitlimit gestoppt; das zählt ausdrücklich **nicht** als vollständiger Regressionserfolg. Auch ein vollständiger freier 72h-Städtebaulauf mit autonomer Agentenentscheidung sowie ein automatisierter realer Browser-E2E-Test wurden **nicht** durchgeführt.
