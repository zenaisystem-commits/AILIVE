# AI Living World – UI-Paket 02: echte Kartenoptik und Figuren

**Stand:** 20.11.2026. Grundlage: das zuvor gelieferte UI-Paket 01. Es wurde **keine** bestehende Weltdatei geöffnet, migriert, überschrieben oder zurückgesetzt. Keine Simulationsdomäne und kein Mind-/Provider-Verhalten geändert.

## Umsetzung

- Aus den existierenden React-Modulen `frontend/src/render/house2.js`, `lighting.js`, `characters.js` und der Figur aus `frontend/src/components/sim/Figure.jsx` wurde eine **frameworkfreie Canvas-Portierung** unter `render/` geschaffen. Das startbare Dashboard verwendet diese Module unmittelbar ohne React, Mongo oder WebGL.
- Raumtypen bekommen die bereits definierten Bodenmaterialien, Fugen, Wände, Fenster, Türen und Möbelformen. Grundlage bleibt **ausschließlich** `world.localLayout` und der öffentliche Türstatus aus `world.localNavigation.doors`.
- Die sechs Bewohner erhalten eindeutige Profile mit Haaren, Kleidung und Gesicht. Ihre Bewegung wird ausschließlich zwischen bestätigten `localTile`-Positionen interpoliert; es gibt keine erfundenen Gehziele. Bei `WORK`, `WAIT`, `PROJECT` und ähnlichen Rohstatus wird **keine** Essen-, Dusch-, Trag- oder Gesprächspose erfunden. `REST` zeigt lediglich eine ruhige Haltung, nicht behaupteten Schlaf.
- Tag-/Nacht-Tönung wird aus `world.simMinute` berechnet. Da das öffentliche Read-Model keine expliziten eingeschalteten Lampen belegt, werden **keine** fiktiven Raumlampen eingeschaltet.
- Erfunden wirkende Hofwege, Terrasse, grüne Gartenpflanzen auf leeren Beet-Footprints, halbvoller Wassertank und rein dekorative Wandbilder der übernommenen Originalzeichnung wurden **nicht** als tatsächliche Weltzustände gerendert. Die Karte zeichnet reale Gartenbetten als neutrale Erde; Wasserstand erst bei einer echten, öffentlichen Quelle.
- Statische Weltzeichnung wird nach Layoutrevision/Layout-Hash/Türstatus gecacht. Beleuchtung wird nur bei Änderung der Simulationsminute neu berechnet. Animationen laufen nur bei bestätigter Interpolation; `prefers-reduced-motion` respektiert sofortiges Umschalten. HiDPI-Klickkoordinaten und Bewohnerauswahl von Paket 01 bleiben erhalten.
- Portraits in der Bewohnerliste stammen aus denselben Canvas-Figuren. Server liefert ausschließlich die vier ausdrücklich erlaubten `render/*.mjs`-Dateien (`nosniff`, keine öffentliche Verzeichnisfreigabe).

## Gezielte Prüfungen

- `node --check` für Dashboard, Server und Render-Module: **PASS**.
- `node --test render/figures.test.mjs dashboard/clock.test.mjs dashboard/semantics.test.mjs`: **6/6 PASS**, inklusive öffentlicher Render-Asset-Allowlist, geschützter Bedienung, nicht erfundener Aktionen und kanonischer Geometrie.
- Ein isolierter **Chromium-DOM-/Canvas-Smoke** mit echten `/api/state`-, `/api/clock`-, `/api/ai/status`- und `/api/events`-Read-Models aus **ausschließlich In-Memory-Testwelt**: Desktop 1440×900 und Mobil 390×844 (DPR 2); keine JS-Pageerrors; Karte in beiden Auflösungen sichtbar; Auswahl per Canvas und Bewohnerleiste funktioniert; kein horizontaler Überlauf.
- Chromium wurde mit gemockten `fetch`-Antworten und zusammengeführten lokalen Modulinhalten getestet, da die Browser-Laufzeit in dieser Umgebung Navigation zu `localhost` blockiert. **Kein** echter HTTP-Browser-End-to-End-Test und kein React-Build behauptet.

## Abgrenzungen

- `frontend/` läuft weiterhin auf seiner bisherigen Renderer-Implementierung. Die Portierung ist ein nutzbares, eigenständiges Modulset fürs Dashboard; **Import-Parität und Auflösung des doppelten Quellcodes in React sind noch nicht abgeschlossen**.
- Noch kein animiertes Tragen, Essen, Duschen, Sprechen oder prozeduraler Gartenstatus ohne eindeutige journalisierte Quelle. Keine Dauerstatistik, Mind-UI und keine neue Regel im Arbiter.
- Kein 72h-Multiseed-Nachweis, kein externer Provider-Test, kein Live-World-Test mit Benutzer-`world.sqlite`.

## Installation / Start

`./Starten.command` im Projektverzeichnis. Node.js >=22.13 erforderlich. Der vollständige ZIP-Stand enthält **keine** vorhandene Nutzer-`world.sqlite` und keine lokal gespeicherten Zugangsdaten. Bei bereits weiterentwickeltem lokalem Stand nur die Änderungen nach Abgleich übernehmen; insbesondere `simulation/data/world.sqlite`, `.env.local` und `mind/data/` dürfen niemals überschrieben werden.

**Nächster sinnvoller Entwicklungsschritt:** `Warum?`-Inspector/Arbiter-Ergebnisrückmeldung und ein eindeutig belegter Entscheidungsweg. Danach UI-Verfeinerung für Objektzustände, aber nur wenn öffentliche Projektionen tatsächlich vorhanden sind.
