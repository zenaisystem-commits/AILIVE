# P10 – Architektur-Skins im kanonischen Kartenrenderer

## Tatsächliche Änderungen
- Das unveränderte P09-Quellprojekt bildet die Grundlage.
- Zehn bereits im P10-Produktionskit enthaltene transparente Architektur-PNGs wurden als Präsentations-Skins in `render/architecture-sprites/` eingefügt.
- Das neue Modul `render/architecture-skin.mjs` lädt nur diese explizit bekannten Namen. Der vorhandene Renderer wählt basierend auf den bestehenden kanonischen Türen, Fenstern und Wänden die entsprechenden Skins. Keine neuen Hindernisse, Türen, Fenster, Bewohner, Lichter oder Zustände.
- `dashboard/dashboard.js` lädt die Grafikbilder einmalig nach und rendert neu, wenn ein Skin ankommt.
- `simulation/sandbox-web/server.mjs` liefert Modul und Dateien ausschließlich über eine explizite Allowlist. Nicht erlaubte Assetnamen werden abgewiesen.
- Fallback: Wenn Bilder fehlen oder nicht geladen werden, funktioniert die ursprüngliche Canvas-Zeichnung weiter.
- An vorhandenen Raumkoordinaten, Objekt-IDs, Navigation, Arbiter, Welt-Journal und Persistenz wurde nichts geändert.

## Verifikation
- Architektur-Skin-Tests für opt-in/opt-out, Türzustände, kanonische Fenstergröße und Wall-Only-Darstellung.
- HTTP-Server-Smoke mit sechs Bewohnern und verifizierter Auslieferung aller zehn PNG-Dateien sowie 404 für unbekannte/gesperrte Pfade.
- Isolierte Chromium-Vorschau mit dem tatsächlichen P07-Grundriss, P09-Materialien und vorhandenen Möbelgrafiken; alle zehn Architekturmodule erfolgreich geladen, keine JavaScript-Fehler.
- Nur die geänderten Module gezielt getestet; kein 72-Stunden-Simulationslanglauf durchgeführt.

## Noch NICHT integriert
- Extern über Runway erzeugte Eichenholz-Textur und Küchenzeilen-Motiv: Die Generierungsjobs sind erfolgreich, aber die Binärdateien konnten hier nicht heruntergeladen werden. Das Küchenzeilenmotiv im Quadratformat ist zudem noch kein maßhaltiges, transparentes Möbel-Sprite und darf nicht verzerrt auf das kanonische Objekt gelegt werden.
- Der Canva-Generierungsauftrag wurde gestartet, aber kein lokaler Export verifiziert.
- Die zehn Architekturmodule sind lokal gezeichnete Prototypen, **keine KI-generierten Fototexturen**. Ihre Optik kann weiter verbessert werden.

## Sauberer Folgeworkflow
Exportierte Plugin-Bilder als lokale PNG-Dateien bereitstellen, Perspektive/Alpha/Footprint gegen `docs/P09_OBJECT_MANIFEST.csv` prüfen, mit `python tools/import-plugin-asset.py INPUT.png --id k-counter --destination staged/` zunächst nur in den Staging-Ordner übernehmen. Erst nach echter Karten-Sichtkontrolle im Sprite-Katalog freigeben.
