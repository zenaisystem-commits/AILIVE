# DEV53 – Lesbare Körpersprache

Basis: DEV52-Release. Nutzerbefund: Tätigkeiten sahen nahezu gleich aus. Die alten Tests auf unterschiedliche Pixelhashes belegten keine gute visuelle Unterscheidbarkeit.

## Umsetzung
- Gelenkbasierte Arme mit getrennten Ellenbogen- und Handpositionen, Oberkörperneigung, unterschiedliche Knie-/Sitzhaltungen, stärkerer Schrittrhythmus. Hämmern hebt Werkzeug und Arm, Handwerk bewegt eine illustrative Säge quer, Gartenarbeit beugt und senkt den Körper mit Spaten, Pumpen hebt und senkt den Oberkörper. Essen führt die Hand Richtung Mund; Erholen und Schreibtisch unterscheiden sich durch Haltung/Handwege; Gespräche gestikulieren mit beiden Armen. Untersuchung bleibt beobachtend ohne erfundenes Buch. Private Körperpflege bleibt diskret.
- Die Werkzeuge und Mahlzeitdarstellung sind illustrative Renderer-Requisiten und keine neuen Inventarobjekte. Vorhandene bestätigte Aktivitäts-, Trage- und Bauphasenprojektion bleibt unverändert. Keine neuen Wege oder Tätigkeiten. Kurze Poseübergänge, eingefrorene Animation bei reduzierter Bewegung. Renderer-Spiegel aktualisiert; keine Änderungen am Simulationskern, den HTTP-Projektionen oder Bauphasen.
- GIF-Vorschau (36 Renderer-Zeichnungen im Abstand von 90 ms) zeigt dieselbe Figur bei zwölf Tätigkeiten in vergrößerten synthetischen Zuständen. Keine Aufnahme einer echten Welt. Erzeugung mit tools/figure-motion-preview.py.

## Prüfungen
- 21/21 gezielte Figuren-, Bewegungs-, Aktivitätsprojektionstests einschließlich HTTP. Neu: Gelenkbewegungsamplituden, Körperneigung, Sitzhaltung, eingefrorene Posen.
- 9/9 Chromium-Canvas-Prüfungen. Zusätzlich Vergleich von acht Tätigkeitspaaren mit gleicher Figur, Richtung, Hintergrund und 16 px pro Kachel über je zwölf Zeitpunkte. Durchschnittliche Anzahl sichtbar geänderter Pixel (RGB-Abstandssumme >65): Warten/Garten 345, Warten/Ruhe 309, Garten/Ruhe 224, Essen/Handwerk 174, Bauen/Handwerk 195, Schreibtisch/Ruhe 164, Gespräch/Untersuchung 218, Pumpen/Abgeben 225. Mindestgrenze des Regressionstests: 30 Pixel. Pixelunterschiede sind kein Nachweis menschlicher Erkennbarkeit. Isolierter Renderer, 150 Zeichnungen: Median 0,5 ms, p95 1,8 ms.
- Keine erneute vollständige Quick/FULL-Suite, kein Live-Dashboard- oder Ziel-Mac-Test. Keine FPS-Garantie. Posen bleiben stilisierte 2D-Darstellungen; Werkzeugdetails können bei weitem Zoom verschwinden. Die Animationen werden nicht zu simulierten physischen Tätigkeiten. Bauphasen aus DEV52 unverändert. Visuelle Nutzerabnahme steht aus.
