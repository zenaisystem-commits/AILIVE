# AI Living World – Figuren, Maßstab, Asset-Generator und Stadtatelier

Stand: 21. November 2026 · Ausgangsbasis: das am 21.11. bereitgestellte Projektarchiv.

## Was in dieser Version funktioniert

**Figuren:** `render/characters.mjs` und `render/figures.mjs` gestalten die sechs bisherigen Bewohner individueller: differenzierte Farbpaletten, Haare, Outfits, Accessoires und lesbarere Gesichtszüge. Canvas-Pose, Blickrichtung, Fußanker, Animationsfunktion und Klick-Hitbox bleiben auf der bisherigen Weltkoordinatenbasis.

**Möbel und Proportionen:** `render/furniture-art.mjs` leitet die sichtbare Fläche aus der tatsächlich belegten Grundfläche des jeweiligen Möbelstücks ab. Die frühere zweite Tabelle mit willkürlichen Bildhöchstgrößen entfällt. Diese Änderung ist **darstellerisch**: Kollisionsregeln, Raumwände und Platzierungen werden nicht heimlich verschoben. Bestehende Möbel passen innerhalb ihrer reservierten Rechtecke.

**Asset-Generator:** `tools/author-p07-sprites.py` erzeugt die 39 bereits vorgesehenen Original-Möbelgrafiken neu. Standardauflösung nun **128 Pixel pro Simulationskachel** statt niedrigerer Vorgaben; `--pixels-per-tile 96|128|192`. Das Ergebnis ist deterministisch. Kachelmaß, Bildmaß und generierter `render/sprite-catalog.mjs` bleiben synchron. Für eine Neugenerierung ist lokal Python mit Pillow notwendig; **zur Laufzeit nicht**.

```bash
python3 tools/author-p07-sprites.py --pixels-per-tile 128
```

**Stadtatelier:** In der Dashboard-Oberfläche lässt sich das aufklappbare Stadtatelier nutzen. Stil (gemischt, grün, Ziegel, modern), Bebauungsdichte, Neuentwurf und das Hinzufügen weiterer Stadtteile sind auswählbar. Die Ansicht enthält eine große Vorschau des letzten Stadtteils und eine gemeinsame Stadtübersicht. Entwürfe können als JSON exportiert werden.

**Freier Städtebau als Datenarchitektur:**

- `render/city-design.mjs`: reproduzierbare Viertel mit verschieden breiten Parzellen, grünen Freiflächen, unabhängigen Abständen, L-förmigen und gestuften Grundrissen, individuellen Dächern und Materialien; strikte räumliche Validierung.
- `render/city-atlas.mjs`: mehrere benachbarte Viertel mit eigenen Ursprüngen und unterschiedlichen Außenmaßen, auch auf **negativen Weltkoordinaten** nach Norden und Westen. Verbindungsstraßen müssen an beiden Seiten tatsächlich auf eine Hauptstraße treffen; Prüfungen verweigern Überschneidungen und getrennte Gebiete. Übersicht und JSON sind von der Simulationswelt isoliert.
- `simulation/sandbox-web/server.mjs`: beide neuen Grafikmodule über die bestehende Whitelist auslieferbar, ohne offene Dateipfade hinzuzufügen.
- Eine `expansionEnvelope`-Funktion lässt bestehende positive Erweiterungen **innerhalb der bisherigen Domain-Grenze von 128×128** unverändert über die vorhandene, sicherheitsgeprüfte `MAP_EXPAND`-Logik laufen, wenn der Host später ausdrücklich damit beauftragt wird. Das Atelier selbst sendet **keine** solchen Befehle.

## Architekturgrenze und nächste echte Baustufe

Die vorhandene Welt-/Wegfindungs-/Event-Domain kennt weiterhin nur eine zusammenhängende lokale Fläche mit einer Grenze von 128×128 Kacheln und kann bisher nur rechts/unten erweitern. **Die neue Stadtatlas-Datenstruktur ist noch keine Erweiterung dieses kanonischen Weltzustands.** Sie kann beliebig viele Planviertel ohne Speicher- oder Kollisionsveränderungen der aktiven Welt entwerfen (derzeit pro Atlas 24 Viertel als absichtliche UI-/Validierungsgrenze).

Ein echter, persistenter Städtebau über diese Grenze hinaus braucht:

1. eine serverseitige, versionierte Weltsektor-/Chunk-Koordinatenarchitektur mit negativen Koordinaten, lokalen Chunk-Indizes und separater Sichtbarkeits-/LOD-Ladung;
2. autorisierte Bauvorhaben mit Boden- und Besitzrechten, Materialien, Finanzierung, Arbeitskräften und Zustimmung für öffentliche Flächen;
3. persistente, journalisierte Bauphasen, Raumkollisionen und Navigation über Chunk-Grenzen, ohne künstliche Gebäude oder Ressourcen zu erzeugen;
4. NPC-Entscheidungen aus wahrgenommenen Bedürfnissen und Erlebnissen: Bewohner *können* etwa über fehlende Bänke, dunkle Wege oder ungepflegte Plätze sprechen, Ideen vorschlagen, Mehrheiten gewinnen und Aufträge auslösen. Die drei `opportunities` pro Design sind **nur neutrale Gestaltungsanlässe**, keine eingebauten NPC-Entschlüsse oder ausgeführten Bauprozesse.

**Grundregel:** Project-Sid-artige emergente Gestaltung bedeutet Agenten mit eigenen Zielen, Beobachtungen, Konflikten und gesellschaftlichen Prozessen – **kein** heimlicher Zufallsbau. Die Politik- und Konsensschicht entscheidet später über das Vorhaben, die bestehende Bau-/Logistikdomäne führt es bei erfüllten Bedingungen aus. Auch ein optisch schöner Entwurf bleibt vorerst Entwurf.

## Tests

- `node --test render/*.test.mjs` (Figuren-, Sprite- und Stadtentwurftests)
- `node tools/check-architecture.mjs`
- `cd simulation && npm run build`
- `node --test simulation/sandbox-web/{map-expansion,architecture-assets,pbr-assets-route,material-texture-route,current-world}.test.mjs`

Die grafischen Vorschauen wurden zusätzlich mittels isolierter Canvas-Ausführung erstellt. Ein vollständiger browserbasierter End-to-End-Test der live gestarteten Dashboard-URL war in der Ausführungsumgebung nicht möglich; die Server- und Render-Tests sind keine Behauptung eines erfolgreichen Browser-E2E-Tests.
