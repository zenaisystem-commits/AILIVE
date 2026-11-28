# P08 – Aufbereitung der von René gelieferten Assets

## Status
**Tatsächlich integriert:** 11 neue PNG-Sprites aus RGB-Quellen, eine bereits transparente Medienkonsole als Laufzeit-Sprite und 2 nutzbare Bodentexturen. Der P07-Grundriss, Journal- und Weltzustand sind unverändert.

## Quelle und Verarbeitung
- Quelle: `Archiv.zip` (17 echte PNG-Dateien, 17 macOS-Metadaten). Die ZIP-Datei wird nicht erneut verteilt; zum Rebuild muss sie beim Nutzer vorhanden sein.
- `tools/prepare-archiv-assets.py <Archiv.zip>`: liest die hochgeladenen Quellen, ermittelt die Außenhintergrundfarbe, entfernt den magentafarbenen/mauvefarbenen Hintergrund inklusive Innenlücken, exportiert RGBA und passt das Motiv proportional an die kanonische Breite und Höhe an. Der Quellnachweis mit Hashes steht in `docs/P08_ASSET_PROVENANCE.json`.
- Die Quellen für warme Eiche, Küchenstein und Hauswirtschaftsfliesen waren innerhalb der PNG-Bilddaten beschädigt. Sie werden **nicht** in den Renderer eingebunden oder mit erfundenen Flächen ergänzt. Bitte neu exportieren.
- 2048² Nussbaumholz und Badezimmerfliesen sind auf 768² verkleinert und an den Außenkanten für wiederholtes Zeichnen angeglichen worden. Kein neuer Kollisionsboden wurde erzeugt.
- `p07-media-5x1.png` war bereits transparent und wird als `p08-living-media.png` unverändert verwendet. Ein zweites Medienkonsolenmotiv liegt nur als ungewählte Alternative unter `docs/asset-sources/`.

## Bindings: ausschließlich reale P07-Objekte

| Sprite | Canonical IDs | Tiles | Hinweise |
|---|---|---:|---|
| `p08-vacant-bed` | `vacant-bed` | 2×3 | Neutrales freies Zimmer |
| `p08-kitchen-tank` | `k-tank` | 1×1 | Keine Füllstandsanzeige im Sprite |
| `p08-kitchen-stool` | `k-chairs` | 8×1 | Einzelbild achtmal entlang der kanonischen Gruppe |
| `p08-living-coffee` | `l-coffee` | 3×1 | Ein Bild, nicht gestreckt |
| `p08-living-media` | `l-media` | 5×1 | Bereits transparent geliefertes Original |
| `p08-living-armchair` | `l-armchair` | 1×1 | Top-down |
| `p08-entrance-coatrack` | `h-coat` | 1×1 | Top-down |
| `p08-entrance-bench` | `h-bench` | 1×1 | Top-down |
| `p08-yard-well` | `y-well` | 2×2 | Nur bestehender Brunnen, kein erfundener Wasserstand |
| `p08-yard-gardenbed` | `y-garden-1`, `y-garden-2` | 6×2 | Leere Erde, keine erfundenen Pflanzenzustände |
| `p08-yard-tree` | `y-tree` | 1×1 | Darstellungsfläche an die bestehende Kachel gebunden |

`render/sprite-external-p08.mjs` verlangt exakt übereinstimmende ID, Art und Kachelmaße. Fehlt ein Asset, bleibt die bisherige Canvas-Zeichnung erhalten. P06 besitzt andere Objektmaße und behält daher korrekterweise seine bisherigen Fallbacks.

**Bodentexturen:** `walnut-floor.png` wird über den bestehenden Renderer in Wohnzimmer und Werkstatt, `bathroom-floor.png` in Bad und WC gezeichnet. Andere Räume behalten ihre bisherigen Materialien. Das bereits vorgesehene `oak-floor.png` wird weiterhin nur dann verwendet, wenn später eine gültige Datei geliefert wird.

## Prüfergebnis
- Gezielte Node-Tests und Browser-Canvas-Screenshot ausgeführt; keine JS-Fehler beim isolierten Vorschau-Rendering.
- 60 Sprite-Bilder und die beiden neuen Bodentexturen luden im Browser-Renderer.
- Vorschau zeigt das unveränderte P07-Layout ohne erfundene Bewohnerhandlungen. Sie ist ein Darstellungscheck, kein laufender End-to-End-Langtest.
- Bewusst keine Änderung an SQLite, WorldStore, KI, Architektur, Grundriss oder gespeicherten Zuständen.

## Nächste Verbesserung
Die Holz- und Küchensteinquellen neu exportieren; anschließend Küche und Gemeinschaftsbereiche mit konsistenten HD-Texturen ergänzen. Eine größere Außenwelt ist nicht Teil dieses Schritts.
