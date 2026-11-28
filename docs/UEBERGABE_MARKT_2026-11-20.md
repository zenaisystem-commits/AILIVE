# Übergabe · Marktstand und lokale Rollen

## Stand der Simulation

Der Marktstand ist der dritte Bauplan neben Hoflager und Werkstatt. Das konkrete Grundstück und das Lieferantenangebot gehen in dieselbe Abstimmung, Materialbestellung und Bauarbeit wie bei den anderen Gebäuden. Der Marktstand benötigt zehn Bretter, 120 € und 150 bestätigte Arbeitsminuten. Nach Fertigstellung werden Lager, Warenannahme, Verkaufsplatz und Kundentheke im Hof nutzbar.

Das Hofdepot beliefert den Stand mit Brot und Äpfeln. Nachschub für die Küche hat Vorrang. Bewohner können freiwillig eine Verkaufsschicht übernehmen, wenn Waren und mögliche Käufer vorhanden sind. Der Markt öffnet nach der Ankunft der Verkaufskraft. Für den Kauf muss auch der Kunde physisch an der Theke stehen. Bedürfnisse können die Schicht beenden.

Vom nächsten bestätigten 24-€-Auftrag gehen 8 € an den Bewohner und 16 € an die Gemeinschaft, sobald der erste Marktstand gebaut ist. Ein Brot kostet 2,25 €, ein Apfel 1,20 €. Die Verkaufskraft erhält pro Kauf 0,25 €, der Rest fließt in die Gemeinschaftskasse. Drei bestätigte Verkäufe ergeben die Rolle „Handel“. Eigene Verkaufserinnerungen können spätere Entscheidungen beeinflussen.

Gemessene Lieferwege vom Depot zur Küche begründen einen möglichen Marktbau. Die Bewohner vergleichen diesen Bedarf mit Lager- und Arbeitsbedarf. Bei der Standortwahl zählen die Wege zur Warenannahme und zum Hauseingang.

## Nachweis

- Im frischen P07-Prüflauf wurde der Marktstand in der Hofmitte zur Simulationsminute 933 nach 150 Arbeitsminuten fertig. Nora erhielt durch einen bestätigten Auftrag 8 € persönliches Guthaben.
- Jonas lieferte vier Äpfel zum Marktstand, Lea später vier Brote. Nora meldete sich freiwillig und öffnete den Marktstand nach ihrer Ankunft. Im fortgesetzten Lauf ist die erste Öffnung zur Simulationsminute 2143 belegt.
- Der gezielte Kerntest bestätigt Verkäufe an der Theke, Waren- und Geldbilanz, das Schließen bei Hunger oder abgelaufener Schicht und die Ableitung der Rolle ab drei Buchungen. Fernkauf, fehlendes Guthaben und Lieferung am falschen Ort werden abgewiesen.
- `npm --prefix simulation run check`, die Bau- und Siedlungswachstumstests, die gezielten Marktprüfungen und die Tests zur Priorisierung im Mind-Dienst sind bestanden. Der TypeScript-Build und sein Fingerabdruck stimmen überein.
- Chrome auf dem Mac zeigte den fertiggestellten Stand im Dashboard unter „Handel im Hof“ mit Stückpreisen und dem Status „Wartet auf Waren“.

## Offene Prüfung

Die P07-Läufe wurden nach bestätigten Öffnungen beendet. Beide Stände hatten zum Schluss je vier Brote und vier Äpfel im Bestand. Offen sind der erste Kauf im laufenden Haushalt und sein identischer Zustand nach SQLite-Neustart und vollständigem Replay. Die offene Stelle ist die Begegnung eines Käufers mit der Verkaufskraft an der Theke. Die bisherigen Bewohnerregeln bevorzugen die kostenlose Küche, wenn sie ähnlich schnell erreichbar ist. Die Schichtentscheidung berücksichtigt inzwischen auch die Zahl möglicher Kunden.

Auf diesem Mac liegt der fortgesetzte Prüfstand zur Simulationsminute 2344 im temporären Verzeichnis `/var/folders/mr/_j1v7_2j0891b8ttl9xfh5gw0000gn/T/alw-market-complete-nymsGe/world.sqlite`. Die SQLite-Strukturprüfung des gespeicherten Prüfstands war erfolgreich.

## Einstieg

- `./Bau_Prueflauf.command` startet den isolierten Mac-Prüflauf. Unter „Bauvorhaben“ ist der Baufortschritt sichtbar. Nach Fertigstellung zeigt „Handel im Hof“ den Bestand, die Besetzung und die jüngsten Verkäufe. Über die Gebäudeliste lässt sich der Stand auf der Karte fokussieren.
- `npm --prefix simulation run test:local-market` baut den Marktstand als erstes Gebäude in einer frischen P07-Welt. Der Lauf beginnt mit Lieferantensuche und Abstimmung.
- `simulation/src/core/construction-catalog.ts` definiert den Bauplan und die Fähigkeiten von Gebäuden. `simulation/src/core/domain-local-market.ts` prüft Schicht, Ankunft, Einkauf und Buchung. `simulation/sandbox-web/local-market-policy.mjs` entscheidet über Schichten und Einkäufe. `simulation/sandbox-web/local-market.test.mjs` enthält die gezielten Prüfungen.

Der bestätigte Ausbau reicht bis zum lokalen Markt im P07-Hof. Der Bauplan und die Gebäudefähigkeiten bilden die Grundlage für weitere Angebote der Siedlung.
