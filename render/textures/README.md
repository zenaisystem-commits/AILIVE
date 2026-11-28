# Optionale Top-down-Materialien (P09)

Diese Bilder sind **rein visuelle Oberflächen**, keine Simulationsressourcen.
Der Canvas-Renderer zeichnet sie ausschließlich über vorhandene Raumrechtecke.

| Datei | Herkunft | Verwendung |
|---|---|---|
| `walnut-floor.png` | intaktes Original aus `Archiv.zip`, P08 | Wohnzimmer, Werkstatt |
| `bathroom-floor.png` | intaktes Original aus `Archiv.zip`, P08 | Bad, WC |
| `oak-floor.png` | **P09-Ableitung** von `walnut-floor.png` | Schlafzimmer, freies Zimmer, Flur |
| `kitchen-limestone.png` | **P09-Ableitung** von `bathroom-floor.png` | Küche und Essbereich |

Die zwei P09-Bilder sind reproduzierbare **Farb-/Kontrast-Varianten** der beiden intakten P08-Originale, **keine** wiederhergestellten Versionen der drei beschädigten Quellen und **kein** originaler Canva-/Runway-Export.

Neu erzeugen mit: `python tools/derive-floor-materials-p09.py` (Pillow + NumPy; nur für den Authoring-Schritt). Für das laufende Spiel werden weder Python noch ein externer Dienst benötigt.

- Maße: 768 × 768 px PNG, 90°-Top-down, kachelbar auf festen Weltkoordinaten
- Laufzeit: `/textures/<dateiname>` aus einer strengen Server-Allowlist
- Fehlende Bilder: prozeduraler Material-Fallback; kein Crash, keine Datenänderung
- Beeinflusst keine Kollisionen, Möbelobjekte, Bedürfnisse oder SQLite/Journale
