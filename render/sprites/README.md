# Kanonische 2D-Möbel-Sprites – Stufe 1

Die PNG-Dateien sind **rein kosmetisch** und hängen ausschließlich an vorhandenen
Objekten von `localLayout.furniture`. Jeweils `10 × 10` virtuelle Zeichenpunkte =
eine Layout-Kachel. Das Dashboard rastert die Szene anschließend in dreifacher
Auflösung. Die Sprites selbst sind deutlich höher aufgelöst und werden skaliert.

Der P07-Generator begrenzt die sichtbaren Möbelmaße pro Typ und speichert die
Zeichenfläche innerhalb der transparenten PNG. Der Renderer nutzt dieselben Maße
für generierte Sprites, PBR-Texturen und die Canvas-Ersatzzeichnung. Die
Grundrisse und Kollisionsflächen stammen weiterhin aus der Simulation.

`python3 tools/author-p07-sprites.py` erzeugt mit Pillow alle 39 P07-PNGs
und den Katalog. Mit `--render-dir /pfad/zur/vorschau` lässt sich das Ergebnis
vor der Übernahme in einem eigenen Ordner prüfen.

| Sprite-IDs | `furniture.kind` | `w×h` Kacheln | Bemerkung |
|---|---|---|---|
| `bed-lea`, `bed-mia`, `bed-tim`, `bed-jonas`, `bed-sarah`, `bed-nora` | `bed` | 2×3 | Nur bereits eingerichtete Betten mit bekanntem `owner`; `plain`-Bett bleibt Canvas |
| `sofa-leather` | `sofa` | 6×1 | Ausrichtung und Zeichenfläche wie im kanonischen Layout, kein neues Sofa |
| `dining-walnut` | `diningtable` | 5×2 | Künstlerische, nicht-interaktive Oberflächendetails |
| `counter-walnut` | `counter` | 5×1 | Nur Küchenzeile, keine Erzeugung von Ressourcen |
| `workbench-oak` | `workbench` | 5×1 | Abgebildete Werkzeuge sind visuelle Ausstattung, keine Inventargegenstände |

- Keine Sprites für Pflanzenwachstum oder Ressourcenfüllstände ohne öffentliche Datenquelle.
- Keine Badewannen-Wassertextur: Wasserstand ist nicht als Zustand bestätigt.
- Fehlende oder beschädigte Bilder und abweichende Maße fallen auf die vorherige Canvas-Zeichnung zurück.
- Objekte dürfen nur aus der kanonischen Layout-Liste gerendert werden; keine neuen Kollisionen oder Interaktionsflächen.
- Sichtbar gerenderte Möbel erhalten *nicht* automatisch neue KI-Funktionen.
- Quelldatei: `docs/assets/furniture-sprites-source.png`; reproduzierbare Aufbereitung: `tools/build_furniture_sprites.py` (Entwicklung: Pillow, NumPy; nicht zur Laufzeit benötigt).
- Stil: illustrierte, semirealistische Draufsicht, warme Materialien, PNG mit Alpha.
- Herkunft: für dieses Projekt neu erzeugte Originalgrafiken, nicht aus fremden Spielen extrahiert.

Weitere Möbel sollten dieselben Größen- und Pivot-Konventionen erhalten. Erst
Renderqualität und Kollisions-/Objektvertrag prüfen, dann weitere `kind`-Bindings
zur expliziten Liste `render/sprite-assets.mjs` und zur Server-Allowlist hinzufügen.
