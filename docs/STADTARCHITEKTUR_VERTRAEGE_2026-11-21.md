# AI Living World – Von der aktiven Welt zur skalierbaren Stadt

**Architekturentscheidung · 21. November 2026 · erster nicht-invasiver QA-Schnitt**

## Leitprinzip

**Keine Gebäude-spezifischen Testwelten und keine zusätzliche Simulations-Engine.**
Die eine kanonische Welt behält ihre Identities, Weltzeit, SQLite-Ereignishistorie und
WorldStore-Autorität. Räume, Gebäude, Geräte, Beete, Händler und Arbeitsplätze
werden über Kombinationen von Fähigkeiten und konfigurierbaren Instanzen beschrieben.
Ein Gebäudename darf niemals entscheiden, welche allgemeinen Regeln gelten.

Ein Gebäudetyp (Template) definiert Fähigkeiten, räumliche Anforderungen und
mögliche Angebote. Eine Instanz besitzt eindeutige ID, Ort, Eigentümer,
Zustand und erlaubte Aktionen. **Eine Deklaration ist keine Genehmigung.**

### 1. Die fünf Kategorien

| Kategorie | Invarianten | Beispiele |
| --- | --- | --- |
| PLACE | gültige Koordinaten, Zugang, Referenzen, Sichtbarkeit | Raum, Grundstück, öffentlicher Weg |
| OBJECT | eindeutige Identität, Besitz, Zustand, Nutzung | Bett, Werkzeug, Kühlschrank |
| BUILDING | footprint, Arbeitsplätze, Dienste, Bau- und Eigentumsrechte | Werkstatt, Wohnhaus, Marktstand |
| PRODUCTION_SITE | Rezepte, Input/Output-Bilanzen, Arbeits-/Reifezeit, Lagertransport | Garten, Werkbank, Küche |
| ACTOR | Fähigkeiten, Bedürfnisse, Beziehungen, Entscheidungsrechte | Bewohner, Besucher, Gruppen |

Querschnittliche **Capabilities** statt Gebäude-Sonderfälle: STORAGE, WORK,
PRODUCTION, DWELLING, TRADE, SOCIAL, CARE, ACCESS, TRANSPORT.
Das sind die *Zielnamen* für ein späteres kompatibles Register; aktuelle
fachliche Dienste heißen im vorhandenen Baukatalog `SHARED_STORAGE`,
`PAID_WORK`, `DWELLING`, `FOOD_RETAIL`. Wir ersetzen diese Namen nicht
unangekündigt in historischen Ereignissen.

### 2. Drei Verantwortungen – bewusst getrennt

1. **Register / Templates (Daten):** Was *könnte* ein Objekttyp anbieten?
   Versionierte Daten, stabile IDs, Größen, Dienste, Rezeptparameter. Neue
   Typen benötigen einen gültigen Vertrag, nicht neue Kontrollflusszweige.
2. **Fachmodule (Mechanik):** Wie funktioniert eine Fähigkeit? Ein generisches
   Produktionsmodul kennt Ressourcenverbrauch, Kapazität, Arbeitszeit und
   tatsächliche Buchungen. Ein Wohnmodul kennt Belegung, Privatsphäre und
   Zugang. Spezialregeln kommen als versionierte Fach-Erweiterung hinzu.
3. **Policies (Berechtigung):** Wer darf die Fähigkeit hier und jetzt nutzen?
   Harte Domäneninvarianten → gültige Welt-/Gemeinschaftsregeln →
   Grundstück-/Eigentumsrecht → Rolle/Zuständigkeit → persönliche Entscheidung.
   Der WorldStore prüft beim tatsächlichen Ausführen **erneut**, auch wenn
   vorher eine erlaubte Option angezeigt wurde.

Eine `json`-/`ini`-Datei darf nur Daten und geprüfte Regeln liefern. Weder
`policy.json` noch eine Modellantwort darf unmittelbar Geld, Ressourcen,
Eigentum, Zugänge oder Weltzustände ändern. Für verschachtelte,
versionierte Konfigurationen sind JSON + Schema/TypeScript geeigneter als
freie INI-Felder; INI bleibt für kleine Nutzereinstellungen denkbar.

### 3. Tests: Vertrag statt Einzelgebäude

Ein neuer Gebäudetyp wird aus dem echten Baukatalog in dieselben
**parametrisierten** Tests aufgenommen; kein neuer `test:haus-17` nötig.

* **Katalogvertrag:** IDs eindeutig, bekannte Dienste, erforderliche Felder,
  gültige Mengen und lokale Dienstpunkte.
* **Raum-/Objektvertrag:** referenzierte Räume existieren, Maße passen,
  Türen und Gegenstände liegen innerhalb des Layouts.
* **Bauflächenvertrag:** für *alle* registrierten Baupläne × *alle*
  Grundstücke × *alle* registrierten Layouts; gültige Wand-, Tür-,
  Lager- und Arbeitsanker. Dies bestätigt **keine** Bauberechtigung.
* **Produktionsvertrag (nächste Migration):** Eingabe + Bestand vor/nach
  Verarbeitung; keine kostenlosen Erzeugnisse; Zeitverlauf; Reservierung;
  Unterbrechung; Abbruch; Replay. Derselbe Vertrag muss später sowohl
  Gemüseanbau als auch Werkstattrezepte abdecken.
* **Transaktionsvertrag:** Weltversion, Identität, idempotente Befehle,
  Autorisierung, Besitzwechsel, Journal-Replay, Neustart.
* **Verhaltenstest:** Bewohner erkennt Möglichkeit, entscheidet, handelt,
  erfährt Konsequenzen. Ein vorhandener Fachtest bleibt als Spezialtest
  bestehen, wenn er einzigartige Semantik abdeckt.

**Anmerkung:** Property-/modellbasiertes Testen kann später automatisch
viele deterministische Sequenzen durchspielen. Zunächst verwenden wir
unser vorhandenes `node:test` mit parametrisierten Katalogdaten, ohne
zusätzliche Paketabhängigkeit.

### 4. Tatsächlicher P9-Befund und Migrationsrisiken

* `simulation/src/core/construction-catalog.ts` hat bereits Baupläne mit
  `services`; `venue-capabilities.ts` hat einen versionierten Ortsvertrag.
* `simulation/sandbox-web/layout-registry.mjs` kennt P06/P07.
* `domain-garden.ts` erzwingt beim Öffnen momentan **exakt zwei** Beete,
  spezifische `y-garden-[12]`-IDs und den `park`-Kontext. Das muss für
  frei wachsende Orte entkoppelt werden, aber mit neuer Regelversion und
  Replay-Tests, nicht durch stilles Umschreiben historischer Ereignisse.
* `construction-catalog.ts` erzeugt seine Plätze bisher in `courtyard-commons`.
  Künftig müssen `areaId`, Fläche und Dienstanker an einer beliebigen
  geeigneten Weltfläche funktionieren; Geometrie, Nachbarschaftsrecht und
  Bezahlbarkeit bleiben separate Prüfungen.
* P07 verwendet eine begrenzte 80×45-Rasterfläche. Eine wachsende Stadt
  benötigt langfristig mehrteilige Raum-/Kartenindizes, ohne die eine
  persistente Welt in mehrere austauschbare Spielwelten zu zerschneiden.
* Der vorhandene Controller bietet nur belegte Fachaktionen an;
  er darf keine aus dem Baukatalog erfundenen Produktionsresultate buchen.

### 5. Sicherer Migrationspfad

**Schnitt A – umgesetzt:** `architecture/contracts/world-capabilities.json`
als *QA-Register*; `world-contracts.mjs` als wiederverwendbare Prüffunktionen;
parametrisierte Tests über die realen Kataloge und zwei Layouts. Kein
produktives Weltverhalten, keine Seed-Datei, keine SQLite-Struktur geändert.

**Schnitt B – noch offen:** Fachliche Capability-Ports vereinheitlichen:
`listOpportunities(actor, place)`, `prepareAction(request)`,
`verifyOutcome(receipt)` und `describeRequirements()`; Authentifizierung,
Idempotenz und Journal bleiben in den bestehenden Autoritätsgrenzen.
Zuerst eine bestehende Funktion (Lagerung/Transport) parallel spiegeln,
auf gleiche Ergebnisse prüfen und erst dann umschalten.

**Schnitt C – noch offen:** Produktionsrezepte für Garten und Werkstatt
normalisieren, ohne die Erntebiologie zu simulieren, indem man sie
lediglich als Fabrikauftrag umbenennt. Eingänge/Ausgänge sind gemeinsam,
wachstumsspezifische Regeln eigenständig.

**Schnitt D – noch offen:** Versionierte Orts-/Objektinstanzen, Regeln
und demokratisch beschlossene Zuständigkeiten; Tests auf verschiedenen
Flächen und bei konkurrierendem Zugriff. Gesetze sind journalisierte,
regelversionierte Weltentscheidungen, keine unkontrollierte Dateiänderung.

**Schnitt E – noch offen:** skalierbare offene Welt mit räumlichem Index,
mehreren Haushalten und unterschiedlicher Aktivitätsauflösung. Erst nach
belastbaren 24h/72h/14-Tage-Messungen erweitern.

## Testbefehle

```bash
npm --prefix simulation run test:world-contracts
npm --prefix simulation run test:quick
```

`test:world-contracts` testet registrierte Kategorien, synthetische neue
Objekte, falsche Referenzen und Geometrie. Alte Einzelfachtests **nicht
löschen**: spezifische Sicherheits-/Geschäftsregeln werden ergänzt, nicht
mit einem unverbindlichen Alles-ist-valide-Test ersetzt.
