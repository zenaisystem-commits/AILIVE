<!-- coderabbit-ai-generated:v1 -->

# Einrichtung und Stadtarchitektur in P07

Im Dashboard unter **Einrichtung & Gestaltung** liefert Lindenwerk Bodenkissen und kleine Pflanztöpfe. Farbe & Faden bietet Teppiche und zwei Bodenbeläge. Das Sortiment zeigt Preis, Tagesbestand und Lieferdauer in Simulationsminuten. Die Fachhändler sind externe Lieferanten. Die Ware wird am Hofdepot bereitgestellt; die Händler selbst betreten die Karte noch nicht.

## Räume gestalten

- **Eigenes Zimmer oder Wohnhaus:** Eine Figur bestellt aus ihrem persönlichen Verdienst oder, beim zweiten Wohnhaus, aus der eigenen Haushaltskasse mit Rücklage für Lebensmittel. Persönliche Geldbeutel entstehen mit dem ersten Marktstand und füllen sich durch bezahlte Aufträge oder Marktverkauf.
- **Gemeinschaftsräume:** Eine Figur schlägt einen Artikel für einen konkreten Platz vor. Alle aktuellen Bewohner müssen zustimmen. Erst danach kann die Figur die genehmigte Bestellung aus der Gemeinschaftskasse auslösen. Die Lebensmittelreserve bleibt geschützt.
- **Liefern und aufstellen:** Die Figur holt den Artikel am Hof ab und führt die Gestaltung am bestätigten Platz aus, sofern sie für die Aufgabe frei ist. Die Karte zeigt den Gegenstand oder Bodenbelag nach seiner Platzierung. Private Gegenstände und Textilien können auf einen freien Nachbarplatz umgestellt werden.
- **Eigene Vorlieben:** Figuren wählen in der laufenden Entwicklung auch selbst privat aus dem Sortiment. Ihre Eigenschaften, ihr Guthaben, freie Plätze und ihre bisherigen Käufe beeinflussen die Auswahl. Gemeinsame Abstimmungen sind im Dashboard einzeln möglich.
- **Stadtarchitektur:** Ab drei ausgeführten Gestaltungen in mindestens zwei Sortimentsbereichen kann die erfahrenste geeignete Figur kandidieren. Das Amt braucht die Zustimmung aller Bewohner. Es erlaubt der Figur, Entwürfe für den Gemeinschaftshof vorzulegen. Jeder konkrete Entwurf bleibt zustimmungspflichtig.

Die Möbel sind Kleinmöbel und Textilien, die Wege frei lassen. Renovieren umfasst in dieser Version einzelne Bodenflächen. Wände, Grundrisse und tragende Bauteile werden über dieses System nicht verändert.

## Prüfen

- [ ] Zwei Fachhändler zeigen Preise, Tagesbestand und Laufzeit. Weder Bestellung noch Ankunft allein erzeugen sichtbare Einrichtung.
- [ ] Fremde und nicht zugewiesene private Räume bleiben geschützt. Die Zahlung kommt aus der zuständigen Kasse.
- [ ] Bei einer fehlenden Stimme, einem Nein oder einem anderen Artikel oder Standort scheitert die Gemeinschaftsbestellung.
- [ ] Abholung und Platzierung sind vor Ort erforderlich. Umstellen im eigenen Raum zählt nicht als weiteres Projekt.
- [ ] Belegte Erfahrung eröffnet die Kandidatur. Die Stadtarchitektur braucht Zustimmung und kann Entscheidungen über den Hof nicht allein treffen.
- [ ] Kauf und Lieferung bleiben nach SQLite-Neustart und Journal-Replay erhalten.

Gezielt ausführen: `npm --prefix simulation run test:furnishing`.
