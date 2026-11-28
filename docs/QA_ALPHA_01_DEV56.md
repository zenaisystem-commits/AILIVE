# DEV56 – Urban Interiors

## Änderungen
- 48 neue kompakte kaufbare Objekte in sechs neuen Stilkollektionen zu je acht Artikeln. Gesamtbestand 102. Die 54 vorherigen Produktdefinitionen sind nach direktem Vergleich mit DEV55 unverändert, einschließlich IDs, Preise, Händler und Tagesbestände. Bestehende Lieferzeiten und finanzielle Schutzregeln unverändert.
- Engine liefert Stilmetadaten, Shop lädt Filter aus denselben Metadaten. Standardfilter Urban / Modern, alle zwölf Stile weiterhin auswählbar. Einrichtungspräferenzen enthalten einen bewusst gesetzten Bonus von 5,5 Punkten für die neue Kollektion plus eine stabile personenspezifische Stilvariation. Kein verbindlicher Stil je Bewohner.
- 24 neue Zeichnungsformen (einschließlich Materialvarianten), neutrale Konturen und Farbpaletten, Kachel-Clipping. Generator liest tatsächlichen Engine-Katalog und Renderer, gruppiert nach Stil. Keine KI-generierten Asset-Bilder.

## Prüfungen
- TypeScript-Build und Fingerprint 127 Module, Architekturprüfung 343 Produktionsdateien und 29 erlaubte Kanten ohne Verstoß. JavaScript-Syntax geprüft.
- 6/6 kombinierte Kauf-, Liefer-, Replay- und Domain-/Auswahltests, 41,16 Sekunden. Echter HTTP-Kauf eines Stahl-Beistelltischs nach Zustimmung, verzögerte Lieferung, autonomes Abholen und Aufstellen, Journalverifikation und SQLite-Neustart. Die vorherigen Auswahlproben scheiterten zunächst an zu geringer Gewichtung der neuen Linie; nach Anpassung grün.
- Sechs reale Startprofile, je sieben hypothetische Entscheidungen bei 800 Cent pro Wahl: sechs unterschiedliche Sammlungen, 42/42 urbane Produkte. Keine tatsächlichen autonomen Zimmerkäufe aus diesem Test ableitbar; mehrere Personen mögen dieselbe Stilrichtung. Budget und Bestand bleiben wirksam.
- 22/22 benachbarte Node-Tests für Figuren, Bewegung und Stadtgestaltung. Chromium-Vorschaugenerator: 102/102 unterschiedliche Bild-Hashes bei 100 und 16 px, darunter 48/48 neue Objekte. Ein visueller Befund (Fischgrätlinien ragten über Kachel hinaus) wurde per Clipping behoben und die Vorschau erneut erzeugt. Hash-Unterschiede sind kein Wahrnehmungstest.

## Designentscheidung und offene Grenzen
- Erwachsene urbane Welt als zukünftige Gestaltungsrichtung: Metall, Stein, Glas, Lederoptik, Holz als bewusstes Material, gezielte Farben, architektonische Formen; keine überwiegend rustikale oder niedliche Ästhetik. Bestehende Startwelt, Landschaft, Gebäude, Basisobjekte und Figuren wurden in DEV56 nicht umgestaltet.
- Alle Artikel bleiben begehbare Einzelkachelobjekte. Leuchten, Kopfhörer, MIDI-Controller, Studiomonitore und Plattenspieler sind Dekoration, nicht funktional. Kunstprints sind stilisierte freistehende Dekoration, keine echten Fotos oder Wandmontagen. Keine großen Möbel, neuen Sitzplätze, Stauraum, Raumbeleuchtung oder raumweiten Bodenbeläge. Bestehende Beschränkung von zwölf autonomen Käufen pro Raum und 128 Bestellungen weltweit unverändert. Simulierte Preise, keine realen Händler.
- Keine vollständige QUICK-/FULL-Suite, kein Langzeitlauf mit spontanen privaten Käufen, keine Live-Browser-/Mac-Abnahme. Die Filteränderung wurde statisch geprüft; HTTP und Canvas separat real ausgeführt. Keine neuen externen Provider-Aufrufe.
