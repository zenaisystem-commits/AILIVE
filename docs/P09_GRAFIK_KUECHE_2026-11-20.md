# P09 – Grafische Aufwertung von Küche, Holzflächen und räumlicher Tiefe

## Ausgangspunkt
Ausgangspunkt ist das vollständige, zuvor geprüfte **P08-Projekt**. Die P07-Welt, der P07-Grundriss, Bewohnerpositionen, Simulation, Journal, SQLite und das Interface werden **nicht** verändert.

## Tatsächlich umgesetzt
1. **Zwei lokale Material-PNGs neu abgeleitet** aus den beiden intakten P08-Quellen:
   - `render/textures/oak-floor.png`: warme helle Eiche, abgeleitet aus `walnut-floor.png`.
   - `render/textures/kitchen-limestone.png`: warmer kalksteinartiger Küchenboden, abgeleitet aus `bathroom-floor.png`.
   - Der Autoringschritt ist vollständig wiederholbar mit `tools/derive-floor-materials-p09.py` und benötigt nur Pillow/NumPy. Runtime benötigt diese Pakete nicht.
   - Die drei im Archiv beschädigten Originaltexturen wurden nicht als repariert ausgegeben oder eingebunden.
2. **Raumgebundene Texturen:** P09-Kalkstein nur für `kind=kitchen`; helle Eiche für private Zimmer, freies Zimmer und Flur; Wohnzimmer/Werkstatt weiterhin P08-Nussbaum; Bad/WC weiterhin P08-Fliesen. Keine neuen Räume.
3. **Kontakt- und Raumkantenschatten:** Weiche grafische Schatten der vorhandenen Sprite-Silhouetten und sehr zurückhaltende statische Raumkantenschatten entlang der existierenden Raumgeometrie. Keine angenommenen Lampen- oder Aktivitätszustände.
4. **Sichere Asset-Auslieferung:** `kitchen-limestone.png` wird über die bestehende strenge `/textures/`-Allowlist ausgegeben; kein offenes Dateiverzeichnis.
5. **Regressionsschutz:** Tests für Textur-Clipping, PNG-Format und unangetastete P07-Geometrie. Ein bereits in P08 fehlschlagender reiner Lichttest wurde korrigiert: Er erzeugt jetzt **nur im Test** eine fiktive Lampe, statt eine nicht vorhandene produktive Lampe anzunehmen.

## Nachgewiesen
- 15/15 fokussierte Renderer-/Material-/Asset-Tests bestanden.
- Isolierter Chromium-Canvas-Render mit echten kanonischen P07-Raum-/Möbelkoordinaten: 60 Sprites und drei zusätzlichen Bodenmaterialien geladen, keine JavaScript-Fehler.
- P07-HTTP-Smoke mit temporärer In-Memory-Welt: `/textures/kitchen-limestone.png`, `/textures/oak-floor.png` und `/render/material-textures.mjs` geben 200 zurück, sechs Bewohner und P07-Layout sind vorhanden; nicht erlaubte Textur ist nicht erreichbar.

## Grenzen
- Die Screenshots sind ein **Darstellungscheck ohne simulierte Bewohneraktionen**, kein end-to-end Langzeittest.
- Die neuen Bilder sind hochwertige **abgeleitete** Materialien aus P08-Quellen, keine neu generierten KI-Illustrationen. Sie verbessern die vorhandene Darstellung, ersetzen aber nicht den noch fehlenden kohärenten HD-Möbelkatalog auf Referenzniveau.
- Ein persistenter Altspielstand wird nicht umgeschrieben; eine P06→P07-Migration bleibt weiterhin nicht implementiert.
- Der React-Renderer und CSS wurden in P09 nicht verändert; die Verbesserungen betreffen den startbaren Dashboard-Canvas-Renderer.

## Als Nächstes
Küche und Gemeinschaftsbereiche mit weiteren **konsistenten, maßstabsgerechten Top-down-Sprites** (Küchenmöbel, Dekor nur bei echten Möbel-IDs) weiterentwickeln. Detailzoom statt gefälschter Weltelemente.
