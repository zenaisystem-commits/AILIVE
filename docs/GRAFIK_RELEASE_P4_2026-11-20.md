# AI Living World – Grafikpass 04 (20.11.2026)

## Schwerpunkt
**Ausschließlich die grafische Darstellung der Simulationswelt.** Keine Änderungen an Navigation, Bewohnerverhalten, UI-Anordnung, Dashboard-Farben, Spielstand oder Datenmodell.

## Konkrete Änderungen
- `render/architecture.mjs`: Böden jetzt in kacheltreuer, ruhiger Materialzeichnung. Wohn-/Küchenbereiche mit feinen Holzdielen statt großflächiger Mikro-Zement-Kleckse; Bad, WC und Hauswirtschaft mit subtilen Fugen; übrige Räume mit feiner Oberfläche und Lichtabfall.
- `render/surface-detail.mjs` (neu): deterministische Materialfinish-Ebene *nur* für im kanonischen Layout tatsächlich vorhandene Möbel. Details für Bettdecken/Kissen, Teppichwebung, Sofapolster, Schränke und Tischoberflächen, Küchenzeile, vorhandene Pflanzobjekte/Bäume, Beet-Erde, Kühlschrank und Sanitärobjekte.
- `dashboard/dashboard.js`: statischer Renderer mit internem dreifachem Zeichenraster (2400×1350 bei 80×45 Kacheln), ohne Änderung der Anzeigegröße, Hitboxen oder der logischen Kachelkoordinaten. Lichtbuffer bleibt eigenständig bei 800×450.
- `simulation/sandbox-web/server.mjs`: neues Render-Modul explizit zur bestehenden minimalen Asset-Allowlist hinzugefügt (kein statischer Zugriff auf den übrigen Projektbaum).
- `dashboard/clock.test.mjs`: neuen Assetpfad explizit mitgeprüft.
- `render/surface-detail.test.mjs`: deterministische Renderbefehle und unverändertes Welt-Layout geprüft.

## Was bewusst nicht getan wurde
- Keine zusätzlichen interaktiven Objekte, keine neuen Möbel, keine geänderten Kollisionen.
- Keine frei erfundenen Pflanzenstadien oder neuen Tagesaktivitäten.
- Keine Änderungen an den UI-Panels, Buttons oder Farben dieses Grafikpasses.
- Noch **keine** echten hochauflösenden Textur-/Sprite-Assets. Die Stilreferenz weist einen erheblich höheren Asset-Detailgrad und eine andere Raumaufteilung auf. Dies ist ein Zwischenschritt, keine Behauptung von Parität.

## Prüfung
- 11/11 gezielte Node-Tests erfolgreich.
- Isolierter Chromium-Canvas-Smoke bei Desktop 1536×960 und Mobil 390×844 @ DPR 2: keine `pageerror`, kein horizontaler Seitenüberlauf.
- Die Browseransicht verwendet echte `/api/state`, `/api/events`, `/api/clock`, `/api/ai/status`-Daten aus einer temporären In-Memory-Welt mit im Browser simulierten Fetch-Antworten. **Kein vollständiger HTTP-Browser-E2E-Test**.
- Weder `world.sqlite` noch eine Benutzerwelt geöffnet oder verändert.

## Nächster grafischer Schritt
Um den hochauflösenden, illustrativen Stil der festgelegten Referenz tatsächlich zu erreichen, ist eine texturierte **Asset-Pipeline pro existierendem Möbeltyp** und pro baulichem Material sinnvoll: nachvollziehbare Asset-IDs, Maß- und Pivot-Konventionen, konsistente Top-Down-Perspektive, Sprite/Atlas-Lader, LOD und Fallback auf diesen Canvas-Renderer. Neue Deko/Wege erst, wenn sie im Weltlayout als rein dekorativ bzw. tatsächlich existent definiert sind.
