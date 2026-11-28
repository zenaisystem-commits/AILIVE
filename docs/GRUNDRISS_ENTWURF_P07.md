# AI Living World — Grundriss-Entwurf P07 (Designvorschau)

## Warum diese Datei existiert
P06 hatte die Reihenstruktur kaum verändert, obwohl eine grundsätzliche Neugestaltung anhand der visuellen Referenz angefragt war. Zusätzlich waren die ZIP-Pfade fehlerhaft. Der neue Entwurf ist bewusst **eine separate, ausführbar validierte Layout-Proposal-Datei**, bis eine echte Migration mit vorhandenen Weltzuständen abgesichert ist.

## Was wirklich anders ist
- Die zentrale Gemeinschaftsküche ist eine breite, **26 × 19 Kacheln** große Hauptfläche und nicht mehr einer von mehreren gleich tiefen Räumen in einer langen Zimmerreihe.
- Die Küche hat einen **12 Kacheln breiten offenen Übergang** zum unteren zentralen Verteilerbereich. Der Übergang ist architektonisch offen und **keine künstlich offene Tür**.
- Zwischen Küche und Lounge liegt ein **4 Kacheln hoher offener Durchgang** durch zwei angrenzende Wandlagen.
- Werkstatt und Lounge liegen **untereinander** an der rechten Hausseite statt nebeneinander.
- Die sechs privaten Schlafzimmer liegen in drei voneinander getrennten Gruppen; das freie Zimmer ist nördlich der Vorratskammer platziert.
- Bad, WC, Eingang und Hauswirtschaft liegen im unteren Mittelbereich; die Haustür bleibt zum Hof gerichtet.

## Grenzen
Die Darstellung wurde direkt aus `HOUSE_LAYOUT` des Entwurfsmoduls über den vorhandenen `render/architecture.mjs` erzeugt. Sie ist **keine laufende Simulation**: Es werden absichtlich keine NPCs und keine simulierten Ereignisse als Designzustand ausgegeben. Die optische Qualität bleibt durch die existierende kleine Assetserie begrenzt und entspricht noch nicht der hochwertigen Stilreferenz.

## Sicherheit für die vorhandene Welt
`simulation/sandbox-web/house-layout.mjs` bleibt **unverändert**. Der Vorschlag liegt separat unter `simulation/sandbox-web/house-layout-proposal.mjs` und wird von der Laufzeit **nicht** eingebunden. Auch `world.sqlite` und alle Journal-Dateien bleiben unverändert.

Die Navigations- und Spawnpositionen werden beim Erzeugen einer Welt in die Startdaten aufgenommen. Ein Layoutwechsel innerhalb einer bestehenden Welt erfordert darum eine bewusst geplante, reproduzierbare und journalisierte Übergangslogik einschließlich NPC-Positionen, aktiven Wegen, Schrank- und Ressourcenpositionen sowie deren laufenden Aufgaben. P07 implementiert **keine Migration** und darf nicht als solcher ausgegeben werden.

## Technische Prüfung

```bash
node --test simulation/sandbox-web/layout-proposal.test.mjs
```

Der Test überprüft die unveränderte aktive Layoutquelle, die beibehaltenen Objekt- und Bewohner-IDs, die neue offene Architektur, die Möbel-Footprints sowie die vollständige Erreichbarkeit von Spawns, Türen, Ressourcen, Sanitärzielen und Landmarks. Ergebnis bei Erstellung: **5/5 bestanden**.

## Nachfolgearbeit
1. Das Layout visuell abnehmen und bei Bedarf die Raumgrößen im Proposal verfeinern.
2. Für die bestehende Welt einen **explizit freizugebenden** Übergangsplan mit Journal- und Neustartprüfung umsetzen, ohne Speicherstand-Reset.
3. Erst danach die neue Architektur in die tatsächlich laufende Welt übernehmen und echte 2D-Assets weiter ausbauen.
