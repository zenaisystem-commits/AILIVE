# P07 – Externe Grafikassets (Plugin-Anschluss)

## Ergebnis dieses Durchgangs

- **Canva** wurde während dieser Arbeit verbunden. Ein Bildgenerierungsauftrag wurde angenommen und über die Plugin-Vorschau bereitgestellt; ein lokaler PNG-Export wurde noch nicht nachgewiesen. Im vorliegenden ZIP ist deshalb bewusst kein unbestätigtes Canva-Bild enthalten.
- **Runway** war bereits verbunden; genau **ein** externes KI-Bild (quadratische, von oben gesehene Eichenboden-Textur) wurde erfolgreich generiert. Die Auslieferung erfolgt über die Plugin-Medienvorschau (Task-ID `6bc8b83b-d819-4c98-97ed-adbb57e19575`). Das Ergebnis ist nur als externes JPEG verfügbar und konnte hier nicht in die Arbeitsumgebung heruntergeladen werden. Es ist daher **nicht** im ZIP enthalten oder visuell auf Kachelnahtlosigkeit geprüft.
- Optionalen Bodenmaterial-Loader als kleinen, reversiblen Präsentations-Patch implementiert.
  - `render/material-textures.mjs` erwartet `render/textures/oak-floor.png`.
  - Der Server liefert nur genau diese Datei über `/textures/oak-floor.png` aus; fehlt sie, antwortet er mit 404.
  - Das Dashboard lädt optional genau diese Textur und baut die statische Karte bei Erfolg neu auf.
  - `drawOptionalFloorTexture` zeichnet die Textur nur auf vorhandene Holzflächen; Fliesen, Möbel und Wände werden nicht überzeichnet.
  - Kein Dateiinhalt, keine Bildposition und kein Rendercode verändert die gespeicherte Welt.
  - Fehlt die Textur, bleibt das bestehende grafische Rendering wie zuvor.

## Installation der extern generierten PNG

1. Das aus Runway bzw. Canva exportierte **fertige** quadratische Bild prüfen: orthografisch, von oben, ohne Raumobjekte, Kanten möglichst nahtlos. Falls es als JPEG vorliegt, auf dem Mac über Vorschau oder `sips -s format png QUELLE.jpg --out oak-floor.png` zu PNG konvertieren.
2. Als `AI_Living_World/render/textures/oak-floor.png` ablegen.
3. Das laufende Dashboard neu laden. Der Bild-Loader schaltet die Textur ohne weitere Codeänderung für vorhandene Holzflächen frei.
4. Sichtprüfung im Gesamtgrundriss **und** in der Küchen-Nahansicht. Wenn Nähte, falscher Maßstab oder Bild-Artefakte stören: Datei entfernen und neu laden; der Fallback greift automatisch.

## Sicherheits- und Funktionalitätsgrenzen

- Keine Änderung von `world.sqlite`, WorldStore, Seed, Navigation, Arbiter, Kollisionsräumen oder NPC-Koordinaten.
- Kein Import aus öffentlichen URLs zur Laufzeit, keine externe KI im Spielprozess.
- Das Projekt enthält die vorherigen 49 PNG-Sprites unverändert.
- Der Runway-Asset-Export wurde nicht lokal heruntergeladen und wird nicht als Bestandteil dieses Pakets behauptet. Canva-Medien ebenso nicht.

## Gezielte Tests

```sh
node --test render/material-textures.test.mjs simulation/sandbox-web/material-texture-route.test.mjs render/sprite-assets.test.mjs render/surface-detail.test.mjs dashboard/clock.test.mjs
```

Die geänderten Dateien sind: `render/architecture.mjs`, `render/material-textures.mjs`, `render/material-textures.test.mjs`, `render/textures/README.md`, `dashboard/dashboard.js`, `simulation/sandbox-web/server.mjs`, `simulation/sandbox-web/material-texture-route.test.mjs`, dieses Dokument.
