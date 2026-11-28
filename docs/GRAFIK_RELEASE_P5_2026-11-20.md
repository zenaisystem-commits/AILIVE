# AI Living World – Grafikpass 05: echte Sprites und Asset-Pipeline

**Stand:** 20.11.2026 · baut auf Grafikpass 04 auf.

## Implementiert

- Ein neues Sprite-System (`render/sprite-assets.mjs`) mit **strikter Prüfung** von `furniture.kind`, Besitzer und tatsächlicher Layout-Footprint-Größe. Grafiken werden nur auf existierenden Möbel-IDs gerendert.
- Zehn neue, transparente Top-down-PNGs in `render/sprites/`: 6 individuelle Betten sowie Sofa, Esstisch, Küchenzeile und Werkbank.
- In `render/architecture.mjs` ersetzt die Bildgrafik genau dann den Canvas-Fallback, wenn das Asset vollständig geladen und zur tatsächlichen Geometrie passend ist. Andernfalls bleibt die grafische Darstellung aus P04 bestehen.
- Das Dashboard lädt die Bilder einmal und invalidiert nur die statische Renderfläche, sobald Grafiken eintreffen. Keine Änderung an Simulationszustand, Kollisionsgeometrie, Navigation oder Inspector.
- Der vorhandene Minimalserver liefert ausschließlich erlaubte PNG-Namen unter `/sprites/<name>.png` aus (separate Allowlist, `Content-Type: image/png`, `nosniff`). Keine allgemeine Ordnerfreigabe.
- Generierte Ausgangsgrafik für die Assets und reproduzierbare Offline-Aufbereitung liegen unter `docs/assets/` bzw. `tools/`.

## Ehrliche Grenzen

Die hochauflösenden Assets werden auf die **bereits existierenden, teilweise sehr schmalen 2D-Footprints** skaliert, etwa Sofa 6×1. Das ist ein erster Bild-Asset-Schritt, noch keine 1:1-Umsetzung der atmosphärischen Referenz. Grundriss, Raumaufteilung, bauliche Grenzen und bislang fehlende Deko bleiben unverändert. Statische Detailobjekte auf den Bildern sind Dekoration, keine zusätzlichen Inventar- oder Interaktionsobjekte. Die React-Oberfläche verwendet vorerst noch ihren bisherigen Renderer.

## Prüfungen

- `node --test dashboard/clock.test.mjs render/sprite-assets.test.mjs render/surface-detail.test.mjs render/figures.test.mjs render/lighting-fx.test.mjs dashboard/semantics.test.mjs`
- In-Memory-Welt-Server prüft erlaubte PNG-Auslieferung (Header und PNG-Signatur), blockierte Dateipfade und bestehende Uhr-/Journal-Funktionen.
- Isolierter Chromium-DOM-/Canvas-Smoke mit echten Read-Models aus temporärer In-Memory-Welt und lokal abgefangenen Asset-URLs (keine veränderte `world.sqlite`): 10/10 PNGs geladen, Desktop 1536×960 und Mobil 390×844 DPR2 ohne JavaScript-Fehler oder horizontalen Überlauf.
- Kein vollständiger HTTP-Browser-End-to-End-Test. Keine Live-Provider-Tests.

## Nächstes

Mit den gleichen Bindings weitere hochauflösende Boden-/Wandmaterialien, Teppiche, Pflanzen und Kleinmöbel erstellen; anschließend asset-genaue Geometrievarianten für Sofa/Küche/Werkbank, damit ihre Texturen nicht länglich skaliert werden müssen. Fokus ausschließlich auf die Spielwelt, keine weitere UI-Überarbeitung.
