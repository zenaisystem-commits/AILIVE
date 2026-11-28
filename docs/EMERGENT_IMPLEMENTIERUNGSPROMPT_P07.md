# Arbeitsauftrag für Emergent – AI Living World: Grundriss P07 sicher integrieren und Spielweltgrafik verbessern

Du arbeitest als verantwortliche Senior-/Staff-Engineerin **und** Technical Artist am **beigefügten bestehenden AI-Living-World-Projekt**. Ziel ist eine **wirklich startbare, konsistente Simulation mit neuem Grundriss**, nicht ein neues Konzept, Demo, Fake-Mockup oder eine zweite Welt. Verwende die gelieferten Dateien als alleinige technische Ausgangsbasis. Versionszahlen und Dateinamen sind Hinweise, keine Anweisung zum Zurücksetzen oder zum Austausch von Komponenten.

## Ausgangszustand – zuerst verifizieren, nicht blind übernehmen

- Die bisher **aktive** Layoutquelle ist `simulation/sandbox-web/house-layout.mjs` (grafisch P06, noch weitgehend zweireihig).
- **P07 ist noch NICHT aktiv**, sondern ein getrennter, geometrisch geprüfter Entwurf unter `simulation/sandbox-web/house-layout-proposal.mjs` mit `simulation/sandbox-web/layout-proposal.test.mjs` und `docs/GRUNDRISS_ENTWURF_P07.md`.
- Die echte Laufzeit startet über `Starten.command` → `launcher.mjs` → `simulation/sandbox-web/server.mjs`. Maßgeblich sind WorldStore, SQLite-Journal, `makeHouseLocalSpaceConfig()`, validierte Aktionen und die öffentliche `/api/state`-Projektion.
- Das startbare Dashboard zeichnet mit `render/architecture.mjs`, `render/surface-detail.mjs`, `render/sprite-assets.mjs`, `render/lighting-fx.mjs`, `render/figures.mjs`. Es gibt bereits 10 PNG-Möbel-Sprites unter `render/sprites/` mit maßgebundener Zuordnung und Canvas-Fallback. Die ältere React-Zeichenstrecke `frontend/src/render/house2.js` existiert daneben; sie darf nicht unbemerkt mit der startbaren Karte auseinanderlaufen.
- Die **visuelle Hauptreferenz** liegt unter `docs/assets/STYLE_REFERENZ_TOPDOWN.jpeg`, der P07-Grundriss unter `docs/assets/P07_Grundriss_Entwurf.png`, der direkte Vergleich unter `docs/assets/P07_Vorher_Nachher.png`. Die Referenz ist eine **Art-Direction-Vorlage, keine tatsächlich implementierte Welt**: Keine darin sichtbaren NPC-Aktivitäten, Warenmengen, Wege, Bauwerke oder Events als vorhandene Fakten übernehmen.
- `docs/EMERGENT_HANDOFF_P07.md` beschreibt den genauen Paketstand. Prüfe die dort genannten Dateien vor Änderungen.

## Priorität 1 – echten Grundriss verantwortungsvoll integrieren

1. Untersuche die tatsächlichen Datenflüsse und Abhängigkeiten: Layout-Hash/-Revision, Seed-Topologie, persistierte `localSpace`-Konfiguration, NPC-Positionen, lokale Ziele und Routen, Türzustände, private Zimmer/Eigentumszuordnung, `careRooms`, Wasser-Tank/Brunnen, Schrank/Kühlschrank, Nahrung, Garten, Aufgaben/Arbiter, Landmarks, KI-Intents, Kollisionsprüfung, Renderer und Browser-Read-Models. Stelle fest, welche Daten nur Projektionen und welche **journalisierte Weltfakten** sind. Melde konkrete Probleme mit Dateipfad und Beleg.
2. Verwende P07 als **Grundlage**, statt die alte P06-Reihenstruktur erneut leicht zu verschieben. P07 soll eine große, offen angebundene Wohn-/Küchenmitte, einen untergliederten rechten Werkstatt-/Wohnblock, zusammengefasste Sanitär-/Technikräume und passende Gruppen privater Zimmer besitzen. Baue nur funktional begründete Änderungen am P07-Entwurf. Die begehbaren Öffnungen müssen auch im Kollisions- und Navigationsmodell offen sein.
3. **Kritischer Persistenzvertrag:** Es gibt genau eine Welt-ID `ai-living-world-main` und **einen** WorldStore/ein SQLite-Journal. Niemals eine bestehende `simulation/data/world.sqlite` überschreiben, löschen, neu seeden, still migrieren, zur alten Topologie zurückbiegen oder eine alternative Welt erstellen. Vor jeglicher dauerhaften Topologieänderung zunächst auf einer isolierten Kopie/temporären Testwelt prüfen. Bestehende SQLite-Daten dürfen nur mit explizit nachvollziehbarer, validierter, wiederaufnehmbarer und getesteter Übergangslogik verändert werden. Entwickle, falls nötig, eine explizite, idempotente und journalisierte Layout-Transition mit bewahrter Historie, Rechten, Bedürfnissen, Ressourcen, Aufgaben, Positionen und laufenden Wegen. **Keine automatische Migration beim normalen Start.** Wenn sichere Übernahme in vorhandene Spielstände noch nicht beweisbar ist, belasse P07 als nicht aktivierten Vorschlag, dokumentiere den Blocker und gib keine Erfolgsbestätigung aus.
4. Eine erstmalig neu erzeugte Welt darf P07 erst nutzen, wenn sämtliche Start-, Navigations- und Gameplay-Verträge bestehen und es keinen unbeabsichtigten Wechsel alter gespeicherter Welten auf P07 gibt. Die aktive `/api/state`-Karte, das physische Kollisionsmodell und der WorldStore müssen dieselbe Layoutrevision verwenden – niemals nur eine grafische „Umdekoration“ des alten Journals.
5. Behalte stabile Personen- und Objekt-IDs, wenn möglich. Aktualisiere alle echten Anker und Raumgrenzen: Spawn-/Bett-/Schrankkoordinaten, Kühlschrank, Tank, Werkbank, WC/Dusche, Eingang, Wasser/Ernte, Handlungspunkte und Türen. Keine blockierten Startkacheln, durch Wände laufenden Figuren, überlappenden festen Möbel, unzugänglichen Aktionsziele oder fallengelassene Arbeitsaufträge.

## Priorität 2 – echte Spielweltgrafik näher an die Stilreferenz bringen

Arbeite **nur an Karte, Architektur, Materialien, Möbeln, Vegetation und Figuren in der Welt**. Bitte **kein Interface-Redesign**: Keine zusätzlichen Dashboards, neue Seitenleisten, UI-Farbexperimente oder erfundenen Statuswerte.

- **Architektur:** Maßstäbliche Raumproportionen, nachvollziehbare Innen-/Außenwände, Tür-/Fensterpositionen, Schwellen, Raumdurchgänge, Wandstärke, klare Tiefe und stimmige Kameradistanz. Großes zentrales Gemeinschaftsleben statt endloser Flur. Unterschiede zwischen privaten, sozialen, Arbeits- und Servicebereichen sichtbar machen.
- **2D-Art:** Eine konsistente detaillierte Top-down-Sprache wie in der Stilreferenz: warme Holzplanken mit Maserung, glaubwürdige Fliesen und Stein, Stoffe, Bettwäsche, Polster, Küchen-/Werkstattdetails, Möbeloberflächen, Pflanzen und Garten. Renderqualität nicht durch zufällige Texturstreuung oder bloße Erhöhung des `devicePixelRatio` vortäuschen.
- **Asset-Pipeline:** Die vorhandenen transparenten Sprites weiterverwenden und anhand stabiler Objekt-IDs/Kinds und kanonischer Footprints weitere Assets ergänzen. Keine unpassend gestreckten Möbel; korrekte Seitenverhältnisse, Ankerpunkte, Z-Reihenfolge, Skalierung, Schatten und transparente Ränder. Fallback auf vorhandene Canvas-Zeichnung, wenn Asset fehlt oder der Footprint nicht passt. Quelldateien, Zuordnung und Abmessungen dokumentieren.
- **Licht/Atmosphäre:** Tagesphasen auf echter Simulationszeit, Fensterlicht, weiche Kontakt- und Wandschatten, warme Farbtemperatur. **Keine eingeschalteten Lampen allein aus NPC-Anwesenheit behaupten**; eine aktive Lampe benötigt einen bestätigten Status, andernfalls nur allgemeines Umgebungslicht. Keine nicht vorhandenen Beete, angepflanzten Kulturen, Ernten, Häuser, Wege, aktiven Maschinen oder sonstigen Weltfakten zeichnen.
- **Performance:** Statische Materialien cachen, dynamische Zustände separat zeichnen; DPR/Zoom, Mobilansicht, Sprite-Ladefehler und Canvas-Hit-Testing bleiben funktionsfähig. Vorhandene Renderfunktionen bevorzugen; keine neue Browserengine oder parallele Simulationswelt anfangen.

## Arbeitsweise – kleine echte Schritte, minimale relevante Tests

A. **Bestandsaufnahme:** Dateien tatsächlich öffnen; 1 kurzer Befund, konkrete Risiken, dann implementieren. Nichts als „bereits umgesetzt“ deklarieren, das nur im Proposal/Screenshot existiert.

B. **Topologie:** P07-Koordinaten und Spielverträge vollständig konsistent machen. Schreibe nur die nötigen Tests für begehbare Übergänge, sechs Startpositionen, Anker, Möbelkollisionen, Bedürfnisse/Aktionen und vorhandene Weltkompatibilität. Vor dem Test alter Spielstände immer eine isolierte Kopie nutzen.

C. **Vertikaler Gameplay-Slice:** Einen Bewohner aus einem privaten Zimmer in Küche oder Wohnbereich navigieren lassen; bestätigte Aktion mit Journaleintrag, erneute Abfrage und Cold-Reopen/Replay. Zusätzlich je ein Beispiel für WC/Wasser/Arbeitsplatz, ohne eine komplette Langlauftestsuite bei jedem kleinen Stil-Pass auszuführen.

D. **Grafischer Pass:** Bestehenden Renderer direkt verbessern und **echte Screenshots** aus der laufenden `/api/state`-Welt produzieren: Gesamtansicht, nah gezoomte Küche/Wohnen, ein privates Zimmer, Desktop und Mobil. Gleiche Zoomstufe und Kameraposition für Vorher/Nachher. Falls Browser-E2E nicht möglich ist: klar als isolierten Browser-Smoke kennzeichnen und nicht als echte HTTP-E2E-Abnahme behaupten.

E. **Abschluss:** Nötige gezielte Tests plus ein kurzer Simulationslauf, Ergebnis mit tatsächlichen PASS/FAIL-Zahlen. Keine langen Audit-Wiederholungen statt Entwicklung. Größeren 72h-Multiseed-Langlauf als separates Gate vorm finalen Release kennzeichnen.

## Abnahmebedingungen

- Wirklich andere, im Spiel wirksame P07-Raumstruktur; **nicht nur eine schickere Karte**.
- NPC-Bewegung und Aktionen auf korrekter Topologie mit belastbaren Belegen; keine Geisterwege oder stumme Fallbacks.
- Bei existierendem SQLite-Spielstand keine Datenverluste; Layoutwechsel nur als ausdrücklich kontrollierter, getesteter Übergang oder bewusst als noch nicht integriert markieren.
- Spielwelt sichtbar näher an der Stilreferenz durch echte hochwertige Materialien/Assets, ohne Interface-Redesign und ohne erfundene Simulationszustände.
- Ein **startbares Projekt-ZIP mit sauberem Top-Level-Ordner `AI_Living_World/`**, daneben optional ein Delta-ZIP, Screenshots, `CHANGELOG.md`, dokumentierte Tests, offene Risiken und klare Startanleitung. Keine privaten Credentials, SQLite-Spielstände oder erfundenen Erfolgsmeldungen in die Ausgabe aufnehmen.

**Beginne jetzt mit dem vorhandenen Code. Keine Neuplanung als Selbstzweck, kein Neubau, kein Reset. Liefere den tatsächlich umgesetzten Stand.**
