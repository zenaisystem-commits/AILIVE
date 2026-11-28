# P12 – Selbstversorgung → Handelskontakte → erste Bauprojekte

## Ausgangspunkt (direkt aus dem P11/12-WorldStore)

Diese Erweiterung ersetzt **keine** bestehenden Module. Die eine fortlaufende SQLite-Welt, ihr Journal, der vorhandene P07-Grundriss und alle bisherigen Navigations- und Ressourcenregeln bleiben unverändert. P11-Marktplatzentwürfe werden weiterhin nur geplant, nicht heimlich errichtet.

Bereits real nutzbar (kanonische Aktionen im WorldStore):
- Selbstversorgung und Haushalt: vorhandene Nahrungsbestände, Verteilung, Mahlzeiten und bestehende Lebensmittelbestellungen
- Gärtnern: vorhandene Beete, Saatgut, Pflege, Ernte
- Wasserbeschaffung: vorhandener Brunnen, Tank und Transportvorgang
- Gemeinschaftslager: vorhandene Gegenstände mit Eigentümer-/Zugriffsregeln
- Bezahlte Arbeit zur Finanzierung von Anschaffungen
- Nachbarschaftliche Vorschläge und Abstimmungen, mit festgehaltenem Ergebnis im Weltjournal

**Noch nicht** real implementiert: Baufähigkeiten, Baumaterialbestände, Reparaturrezepte, Bauarbeiter-/Transportaufträge, externe Händler-NPCs, Warenbestellungen für Baustoffe, Grundbuch, neue Bauflächen und das tatsächliche Erstellen von Bauobjekten. Diese Punkte erscheinen im neuen Datenmodell ausschließlich als `DESIGN_ONLY` oder als fehlende Voraussetzungen. Keine Entwurfszeichnung wird in die Welt übernommen.

## Warum kein klassischer Tech-Tree?

Der Zustand `TECH_UNLOCKED` wäre irreführend. Ein Händler ist **kein Freischaltknopf**, sondern eine mögliche Quelle für Gegenstände und Know-how. Ein Bewohner mit genügend Holz, Werkzeug, Fähigkeiten und Erlaubnis kann einen einfachen Gegenstand auch selbst bauen. Händler verändern Angebot, Lieferzeit, Preis und erreichbare Ausrüstung; sie setzen die Weltregeln nicht außer Kraft.

Der Vorschlag eines Händlers wird nicht vorgeschrieben oder automatisch allen Bewohnern unterstellt. Die Kategorien dienen als künftig auswählbare Optionen. Welche Figur welche Alternative bevorzugt, muss später aus ihren tatsächlichen Bedürfnissen, Beziehungen, Kenntnissen und individuellen Motiven hervorgehen.

## Lieferanten- und Handelsarten

| Kategorie | Beispielsortiment | Mögliche reale Wirkung (erst nach Vertrag + Lieferung) |
|---|---|---|
| `general` | Alltagsbedarf, kleine Ersatzteile | Stabilere Grundversorgung, Zugang zu weiteren Kontakten |
| `food` | Lebensmittel, Saatgut | Zusätzliche Versorgung und Pflanzmöglichkeiten |
| `tools` | Werkzeuge, Reparaturbedarf, Transporthilfen | Mehr Arbeitsmöglichkeiten, schnellere Bauabläufe |
| `building` | Bretter, Steine, Dächer | Materialbezogene Voraussetzungen für konkrete Bauvorhaben |
| `furnishings` | Möbel, Textilien, Deko | Mehr Gestaltung und Wohnkomfort |

Die bestehende **abstrakte** Versorgung mit Brot/Äpfeln ist dabei noch **kein** Dorfhändler. Sie wird nicht stillschweigend in eine persönliche Händlerfigur umbenannt.

## Erste mögliche Vorhaben (Entwicklungsrichtung)

1. Garten weiterführen, Vorräte und Gemeinschaftslager verbessern – soweit die vorhandenen Weltaktionen dies tragen.
2. Über die Bewohner neue Kontakte anfragen, etwa einen Lebensmittel-/Alltagswaren- oder Werkzeughändler.
3. Einen Handelskontakt bestätigen, anschließend **einen tatsächlichen Kontakt- und Lieferweg** schaffen. Die Zustimmung allein erzeugt keine Ware.
4. Kleine Reparatur, einfache Lagerkiste oder Sitzbank: Rezept, tatsächliche Materialien, geeignete Werkzeuge, Eigentums-/Zugriffsrechte, Dauer und überprüfte Aktion.
5. Gemeinsamer Marktstand: genehmigte Fläche, Beteiligtenzustimmung, Bauzeichnung, Materialreservierung, Transport, Arbeit, kollisionsgeprüfte Errichtung und Journalnachweis.
6. Größere Entwicklung nur, falls die Bewohner das in ihrer Gesellschaft selbst vorantreiben.

## Jetzt implementiert (P12, erster kleiner Vertikalschnitt)

- `simulation/sandbox-web/settlement-development.mjs`: serverseitige deterministische Projektion der echten Startmöglichkeiten, spezialisierter Händlerkatalog, nachvollziehbare Einladungs-ID, strenge Eingabeprüfungen.
- `GET /api/settlement/development`: lesende Zustandsansicht (Operator-Token nötig). Kennzeichnet echte Startfunktionen, unverbindliche Bauideen, alle Händlerarten, Abstimmungsstand und ausdrücklich ausstehende Liefer-/Baukompetenzen.
- `POST /api/settlement/traders/propose`: eine Figur schlägt einen Handelskontakt vor. Strikt validiertes `{actorId,expectedVersion,idempotencyKey,category,attempt}`. Ergebnis wird über `COMMUNITY_PROPOSE` im einzigen WorldStore journalisiert.
- `POST /api/settlement/traders/vote`: eine Figur stimmt mit `YES` oder `NO`. Strikt validiertes `{actorId,expectedVersion,idempotencyKey,proposalId,vote}`; `COMMUNITY_VOTE` im vorhandenen Journal. Anfangs müssen alle sechs zustimmen, und eine Ablehnung beendet den Vorschlag. Bei Ablehnung kann ein weiterer Versuch mit der nächsten `attempt`-Nummer vorgeschlagen werden.
- Keine neue SQLite-Tabelle, keine zusätzliche Welt und kein automatisch rechnender Händler-Bestand.
- Enthält noch **keine autonome Auswahl** der Händler durch die Mind-Provider. Die Endpunkte sind ein protokollierter Vertrag für später authentisch ausgelöste Entscheidungen.

## Notwendige nächste Stufen (jeweils testbar, keine Scheinbestätigung)

A. **Kontaktanbahnung:** Händler als tatsächliche Person/externen Kontakt modellieren, Aufenthaltsort, Erreichbarkeit und begrenzte Verfügbarkeit. Der Kontakt muss reagieren können; er kann ablehnen oder nicht verfügbar sein.

B. **Richtige Beschaffung:** Preis-/Sortimentsangebote, Reservierung, Geldtransfer, transportierte Gegenstände und Liefernachweis aus Weltaktionen. Vertrags- und Bestandsverwaltung ausschließlich im WorldStore. Kein Kauf, wenn Kontakt, Zeit, Budget oder Bestand fehlen.

C. **Ein erstes handwerkliches Bauprojekt:** z. B. eine Lagerkiste oder Sitzbank, bevor größere Marktplätze möglich sind. Wirkliche Rezepte, Werkzeuge, verfügbare Fläche, Zuständigkeit, echte Arbeitszeit, journalisierte Materialbewegung.

D. **Nachvollziehbare eigene Entscheidungen:** Situationen als Optionen in die vorhandene Mind-Perzeption/Intentions-Bridge aufnehmen. Motive und Zustimmung aus vorhandenem Charakterzustand und Erlebnissen ableiten, niemals per Platzhalter ein spontanes `YES` erzeugen. Abbruch, Meinungsänderung und Scheitern müssen erlaubt bleiben.

E. **Raum und Wachstum:** valide bebaubare Flächen für größere Bauvorhaben mit Zustimmung/Besitz/Nachbarschaft. Der Hof ist nicht automatisch frei verfügbares Bauland für einen großen Markt. Die offene Stadtentwicklung bleibt möglich, ohne dass die erste Welt durch eine zweite ersetzt wird.

## Grenzen / Warnhinweise

- Das `COMMUNITY_PROPOSE`-System hat aktuell ein Maximum von 32 Vorschlägen insgesamt; vor Langzeitnutzung ist eine echte Aufbewahrungs-/Archivierungsregel nötig.
- Für jedes Händlerangebot wird zunächst nur um Zustimmung zur **Kontaktaufnahme** gebeten. `APPROVED` bedeutet niemals `TRADER_PRESENT`, `STOCK_DELIVERED`, `TRADER_CONTRACT_SIGNED` oder `CONSTRUCTION_READY`.
- Die bestehende Lebenssimulation bleibt wichtiger als ein Wirtschaftsspiel. Bedürfnisse und Beziehungen entscheiden über die Relevanz von Handel und Bau.
- Bestehende P06/P07-Spielstände werden nicht migriert, verändert, überschrieben oder gelöscht.
