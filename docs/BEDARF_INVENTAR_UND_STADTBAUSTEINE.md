# Von persönlichen Bedürfnissen zu Aufträgen in der Stadt

## Was heute läuft

P07 verbindet zunächst zwei Entscheidungen mit der bestehenden Welt. Beim Hunger prüft die Figur ihr mitgeführtes Essen, die erreichbare Küche ihres Haushalts und bezahlbare Ware an einer bedienten oder gerade öffnenden Theke. Bei einem unterstützten Zuzug prüft die Gemeinschaft belegte und reservierte Betten, verfügbare Baufläche, Baukosten und Rücklagen. Ein freies Zimmer kann angeboten werden. Für einen Neubau braucht es einen konkreten Interessenten, ein gültiges Angebot, eine berechtigte Entscheidung, geliefertes Material und bestätigte Arbeitszeit. Die Begründungen und betrachteten Optionen stehen in der Operator-Ansicht unter `/api/settlement/development`.

Das Inventar einer Figur führt getragene Portionen, persönliche Gegenstände am Lagerort, anvertraute Ladung, offene private Einrichtungsbestellungen und aufgestellte Ausstattung aus den vorhandenen Fachregistern zusammen. Gemeinschaftsaufträge erscheinen bei der Trägerin während des Transports. Der persönliche Controller und der Inventardialog lesen dieselbe Projektion. Dabei kann ein Gegenstand zugleich jemandem gehören und von einer anderen Person getragen werden.

---

## Was sich aus der Studie übertragen lässt

In *Is this machine playing?* untersuchen Cloos und Kollegen anhand von gezielt entfernten Erinnerungen, welche Erfahrungen eine spätere Aufgabe verändern. Das Entfernen einer falschen Annahme verbesserte in einem Versuch die Leistung. Die Begleitdaten verbinden Sitzungen mit zeitlich zuordenbaren Weltaufzeichnungen. Für die Stadt übernehmen wir die prüfbare Verbindung von Beobachtung, späterer Wahl und tatsächlichem Ergebnis. Die Stadtjournal-Ereignisse liefern dafür bereits die gemeinsame Zeitachse. [Veröffentlichung, Abschnitte 5.2 bis 5.4](https://arxiv.org/html/2610.07130v1) · [Begleitdaten und Aufzeichnungsformat](https://huggingface.co/datasets/nacloos/machine-playing-paper)

- **Einkaufen & Falsifikation:** Für einen vorsorglichen Einkauf kann eine Figur eine günstigere, vorrätige Alternative wählen, wenn zwei eigene Mahlzeiten an verschiedenen Simulationsminuten zuletzt unter der akuten Hungerschwelle endeten. Die jüngste gegenteilige Beobachtung (z. B. unbefriedigende Mahlzeit oder Mangel) unterbricht diese Folgerung sofort und stellt die konservative Wahl wieder her. Für diese Regel gilt ein Erfahrungshorizont von zwei Simulationstagen. Der Vergleichstest hält Ort, Angebote, Hunger und Geldbeutel konstant und variiert die persönlichen Belege. Aufnehmen, Bezahlen und Essen bleiben getrennte Ereignisse.
- **Wege und Begegnungen:** Der letzte Versuch zählt für das konkrete Ziel oder Gegenüber. Ein unterbrochener Besuch bei Mia lässt die Gelegenheit für ein Treffen mit Tim offen. Eine spätere bestätigte Ankunft hebt den früheren Misserfolg für dieselbe Gelegenheit auf. Der Controller gewichtet dadurch verfügbare Optionen. Befugnisse bleiben Sache der Fachmodule.
- **Erweiterung auf Handwerk und Lieferanten:** Dasselbe Falsifikations- und Bestätigungsprinzip gilt künftig für Lieferantenbewertungen (Zuverlässigkeit von externen Händlern) und Werkzeuge (z. B. "Werkzeugkiste war beim letzten Versuch leer -> Cooldown vor erneutem Gang").

---

## Systematischer Fähigkeiten- und Gegenstands-Baukasten

Um zu verhindern, dass für 50 oder 100 verschiedene Items (Brot, Apfel, Suppe, Hammer, Axt, Schaufel, Nägel, Kleidung, Kisten) jeweils eigene Einzeltests und Ad-hoc-Logik geschrieben werden müssen, wird die Spielwelt über **orthogonale Fähigkeitenverträge (Traits)** und **Lagerort-Semantiken** strukturiert:

```
┌─────────────────────────────────────────────────────────────────┐
│                      GEGENSTAND / RESOURCE                      │
│  (Typ-ID, Titel, Basiseinheit: STÜCK | PORTION | LITER | GRAMM) │
└───────────────────────────────┬─────────────────────────────────┘
                                │ deklariert Traits
       ┌────────────────────────┼────────────────────────┐
       ▼                        ▼                        ▼
┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│  CONSUMABLE  │         │     TOOL     │         │  CONTAINER   │
│ - hungerRelief│         │ - wearPerUse │         │ - maxVolume  │
│ - perishMin  │         │ - requiredJob│         │ - acceptedTag│
│ - storageTag │         │ - returnTo   │         │ - accessRule │
└──────────────┘         └──────────────┘         └──────────────┘
```

### 1. Die universellen Item-Kategorien (Traits)

| Kategorie / Trait | Kernattribute | Verhalten & Lebenszyklus | Typische Beispiele |
|---|---|---|---|
| **`CONSUMABLE`** | Nährwert/Durstwert, Verzehrdauer, Verderblichkeit | Wird durch Verzehr restlos (oder mit Abfallprodukt) in Körpereffekt umgewandelt. | Brot, Apfel, Suppe, Wasser, Heiltee |
| **`TOOL`** | Erforderliche Fähigkeit, Arbeitsdauer-Multiplikator, Verschleißrate, Pflegebedarf | Bleibt bei der Arbeit erhalten; wird reserviert, entnommen, benutzt, nutzt sich ab und wird an den Heimatort zurückgebracht. | Hammer, Axt, Hacke, Nadel, Schere |
| **`RESOURCE`** | Gewicht, Stapelbarkeit, Verarbeitbarkeit | Geht als Rohstoff in ein Rezept ein; Mengenbilanz muss vor und nach Fertigung exakt aufgehen. | Holz, Stein, Wachs, Mehl, Garn |
| **`CONTAINER`** | Kapazität, Eigengewicht, erlaubte Güterklassen | Nimmt andere Gegenstände auf; bewegt sich als Einheit mit dem Träger oder Raum. | Kiste, Korb, Flasche, Rucksack, Fass |
| **`FURNISHING`** | Aufstellplatz, Komfortwert, Platzbedarf | Wird geliefert, aufgebaut, dient als Funktionsplatz (Schlafen, Sitzen, Ablage). | Bett, Stuhl, Tisch, Schrank, Bank |
| **`WEARABLE`** | Kälteschutz, Schutzwert, Zustand | Wird angelegt; belegt Ausrüstungsslot, schützt vor Umweltbedingungen. | Mantel, Arbeitsstiefel, Schürze |
| **`HYGIENE`** | Reinigungsfaktor, Verbrauchsmenge | Wird an Nassstationen verbraucht, reduziert Schmutz und Krankheitsrisiko. | Seife, Wasserzuteilung, Tuch |

### 2. Lagerort-Semantik (Storage & Affinity Matrix)

Gegenstände suchen und belegen Plätze nach deklarierter Kompatibilität:

| Lagerort-Typ | Geeignet für Güter | Zugriffsrecht | Kapazität | Besonderheit |
|---|---|---|---|---|
| **`FRIDGE` (Kühlplatz)** | `CONSUMABLE` (verderblich) | Haushalt / Gemeinschaft | Begrenzt (z. B. 20 Portionen) | Stoppt oder verlangsamt Verderb |
| **`PANTRY` (Speisekammer)** | `CONSUMABLE` (haltbar) | Haushalt / Gemeinschaft | Hoch | Für Getreide, Trockenfrüchte |
| **`TOOLBOX` / `SHED`** | `TOOL` | Werkstatt / Berechtigte | Modulabhängig | Werkzeuge müssen nach Gebrauch zurück |
| **`WARDROBE` (Schrank)** | `WEARABLE`, persönliche Habe | Nur Eigentümer (Zimmer) | Personenbezogen | Privatsphäre geschützt |
| **`CONTAINER` (Kiste/Fass)** | `RESOURCE`, Zwischenprodukte | Nach Aufstellort | Nach Volumen | Puffer an Arbeitsplätzen |
| **`GATE` (Hoftor / Rampe)** | Anlieferungen, Baustoffe | Lieferanten & Logistiker | Groß | Übergabepunkt für Außenhandel |
| **`TRANSIT` (Träger/Karren)** | Beliebige bewegliche Güter | Träger (Obhut / CUSTODY) | Tragkraft (z. B. 2 Hände) | Keine Eigentumsänderung durch Tragen |

---

## Das Invarianten-Prinzip: Warum keine 100.000 Tests nötig sind

Die Skalierbarkeit der Simulation basiert auf der Trennung von **Katalog-Metadaten** und **Ausführungsregeln**:

1. **Ein Testvertrag pro Kategorie:**
   - Ein Test prüft die Mechanik `CONSUMABLE`: Ist Hunger vorhanden? Wird Weg berechnet? Wird Vorrat geprüft? Wird bei Verzehr der Hunger exakt um den deklarierten Nährwert gesenkt? Wird der Bestand exakt um 1 vermindert?
   - Ob das Item "Brot", "Apfel", "Käse" oder "Birne" heißt, ändert an dieser Invariante nichts.
2. **Katalog-Validierung beim Start (Schema Gate):**
   - Beim Einlesen neuer Items prüft das Typsystem lediglich: Hat der Eintrag eine gültige ID, eine bekannte Einheit, konsistente Traits und einen registrierten Lagerort?
   - Unvollständige oder widersprüchliche Einträge schlagen sofort fehl (`fail closed`).
3. **Universeller Inventar- und Arbeits-Arbiter:**
   - Der Figurencontroller fragt: *"Gibt es ein erreichbares Item mit Trait `CONSUMABLE`?"* statt *"Gibt es Brot?"*.
   - Die Werkstatt fragt: *"Gibt es ein erreichbares Item mit Trait `TOOL` und Spezifikation `HAMMER`?"* statt eine feste Gebäude-Werkzeug-Verdrahtung vorauszusetzen.

---

## Welche Verträge die Stadt braucht

| Bereich | Beispiele und gemeinsame Prüfung |
| --- | --- |
| Güter und Ausstattung | Verbrauchsgüter, Werkzeuge, Werkstoffe, Saatgut, Behälter, Möbel und Oberflächen. Stück, Portion und Liter haben eigene Einheiten. Ein Werkzeug bleibt nach der Arbeit vorhanden. Ein verbrauchtes Material erscheint im Ergebnis oder als belegter Verlust. |
| Lager, Lieferungen und Verkehr | Privatfach, gemeinsames Lager, Kühlplatz, Marktstand, Fahrzeug und Übergabepunkt. Zulässige Ware, freie Kapazität, Weg, Zugriffsrecht und Übergabebeleg bestimmen, ob eine Lieferung gelingt. |
| Grundstücke, Gebäude und Dienste | Bett, Bad, Werkbank und Verkaufsstelle bieten räumlich nutzbare Dienste. Ein freies Bett braucht einen erreichbaren Zugang und ein gültiges Angebot. Wasserverbrauch braucht eine Quelle mit Bestand oder Zufluss. |
| Arbeit, Herstellung und Instandhaltung | Ein Auftrag verweist auf Können, Werkzeug, Einsatzstoffe, Arbeitsplatz, Dauer und Ergebnis. Reservierung, Pause, Übergabe, Abbruch und Fertigstellung müssen die gleichen Mengen und Zeiten erklären. |
| Handel und Finanzierung | Eigenes Guthaben, Haushaltskasse, Angebot, Rücklage, Anzahlung, Fälligkeit und Lieferung. Das Budget wird genau einmal belastet. Zwei Interessenten können die letzte verfügbare Einheit zusammen höchstens einmal erwerben. |
| Personen, Haushalte und Institutionen | Mitgliedschaft, Eigentum, Leihe, Besuch und Mandat erhalten getrennte Identitäten und Gültigkeiten. Ein Gast kann ein Gerät benutzen dürfen, während die Weitergabe dem Eigentümer vorbehalten bleibt. |
| Zusammenleben, Wissen und Entscheidungen | Hunger, Pflege, Ruhe, Begegnung, Lernen und Wohnraum konkurrieren um Zeit und Mittel. Eigene Beobachtungen, Mitteilungen, Vermutungen und bestätigte Ergebnisse bleiben unterscheidbar. Unterstützung, Widerspruch, Rücknahme und eine erneute Prüfung brauchen nachvollziehbare Gründe. |

---

## Wie neue Inhalte aufgenommen werden sollten

1. **Den Bestand erfassen:** Das bestehende Orts-, Logistik- und Arbeitsregister um eine Abdeckungsliste ergänzen. Jeder veröffentlichte Typ verweist auf Einheit, Fähigkeiten, zulässige Lagerorte, zuständige Fachhandlung, Beleg und Vertragsprüfung. Offene Mechaniken erhalten einen expliziten Status.
2. **Rechte vor dem Ausbau der Haushaltszahl präzisieren:** Das allgemeine Eigentumsmodell unterscheidet Personen, Haushalt und Gemeinschaft. Bei einer Aufnahme, Leihe, Trennung oder einem Auszug müssen Haushalt, Gegenstand und Person eindeutig zugeordnet werden können. Alte Ereignisse behalten ihre ursprüngliche Bedeutung.
3. **Jeden Katalogeintrag automatisch gegen seine Fähigkeiten prüfen:** Unbekannte Referenzen, unpassende Einheiten und fehlende Ausführungsregeln müssen die Aktivierung verhindern. Die gleiche parametrisierte Prüfung gilt für alle Produkte einer Fähigkeit.
4. **Abläufe pro Mechanik und Übergang prüfen:** Repräsentative Szenarien decken Einkauf bis Verzehr, Ausleihe bis Rückgabe, Produktion mit Unterbrechung, zwei konkurrierende Käufer, getrennte Haushaltsrechte und Neustart mitten im Auftrag ab.
5. **Stadtentwicklung mit Gegenproben messen:** Vergleichbare Startwelten erhalten ein freies Zimmer, einen belegten Haushalt oder eine knappe Kasse. Verglichen werden bestätigte Angebote, Bestellungen, Arbeitsminuten, Einzüge und ungedeckte Bedürfnisse.

Die vorhandenen Verträge für [Orte und Dienste](../architecture/contracts/world-capabilities.json), [Transport und Bestände](../architecture/contracts/logistics-capabilities.json) und [Arbeit und Produktion](../architecture/contracts/work-capabilities.json) sind die Anschlusspunkte für diesen Ausbau.
