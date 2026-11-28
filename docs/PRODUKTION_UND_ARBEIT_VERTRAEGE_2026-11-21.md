# AI Living World – P12: gemeinsame Produktions- und Arbeitsverträge

**Stand 21.11.2026 · Implementierter Shadow-/Vertrags-Schnitt**

## Architekturentscheidung

Eine Werkstatt darf künftig nicht ihre eigene Zeitrechnung, Bestandsbuchung,
Auftragsbestätigung oder Test-Engine benötigen. **Der WorldStore bleibt die einzige
Schreibautorität.** `work-capabilities.mjs` ist ein gemeinsamer, *nur lesender*
Adapter, der die vorhandenen **Garten-, bezahlten Arbeits- und Bauaufträge**
beschreibt. Er verwendet deren originale Zustände und historischen Ereignistypen.
Keine zweite Job-Warteschlange, kein zweites Produktionsinventar und kein neues
Berechtigungssystem wurden eingeführt.

Die Registry `architecture/contracts/work-capabilities.json` enthält Quellen,
Fachautoritäten, Prüfziele und Regeln. Sie ist eine **QA-/Capability-Registry**, keine
Policy, die ein Gebäude freischaltet oder einem Bewohner Geld, Eigentum oder
Produktionsrechte zuteilt.

## Gemeinsame Vertragsfunktionen

| Funktion | Zweck | Sicherheitsgrenze |
| --- | --- | --- |
| `builtInWorkRecipes()` | reale Fachzeiten aus `domain-garden` und `domain-livelihood` | nur lesbar; kein neuer Produktionsmechanismus |
| `verifyWorkRecipes(recipes)` | universelle Rezepte für Garten, Werkstatt, Dienstleistung und Transfer | prüft Form, IDs, Mengen, Zeit; keine Genehmigung |
| `projectWorkCapabilities(world)` | reale Arbeitsorte, Angebote, laufende Jobs und bestätigte Belege | ausschließlich kanonische Fachreadmodels; keine Kopie der Bestände |
| `verifyWorkProjection(view)` | gemeinsame Struktur- und Referenzprüfung beliebiger Orte/Jobs | bisherige Fachvalidierung bleibt erforderlich |
| `prepareWorkAction(world, request)` | bereitet bekannte Fachbefehle vor | `WORLDSTORE_REVALIDATION_REQUIRED` |
| `verifyWorkOutcome(world, receiptQuery)` | zeigt echten Beleg oder `NOT_IN_ACTIVE_HISTORY` | archivierte Details werden nicht erfunden |
| `verifyWorkReceipt(...)` | generischer Einzelbelegvertrag: Arbeit, Reifezeit, Inputs/Outputs, einmaliger Journalbeleg | nur für vollständige, isolierte Bilanzfenster; Fachreplay bleibt separat |

**Bedeutende Unterschiede werden nicht verwischt:** Eine Pflanze benötigt
Wachstumszeit und erhält später reale Ernte; die bezahlte Arbeit produziert
kein physisches Objekt, sondern bestätigtes Einkommen. Ein Bauprojekt belegt
Material, Bauzeit und später eine Struktur. `TRANSFER` erzeugt keine neue Ware.

## Neue Produktionsorte und Werkstätten

Ein neuer Werkstatt-Typ registriert künftig ein Produktionsrezept mit stabiler
Kennung, Quelle, Phase, Arbeits- und ggf. Reifezeit sowie Eingang/Ausgang.
Alle registrierten Rezepte bestehen dieselben parametrisierten Prüfungen:

1. Inputs dürfen nicht negativ sein und müssen wirklich vorhanden sein.
2. Ausgänge müssen durch exakt einen kanonischen Beleg bestätigt sein.
3. Arbeiten und Wartephasen dürfen nicht rückdatiert oder übersprungen werden.
4. Wiederholung eines Ergebnisses oder Ressourcenerzeugung ohne Quittung
   muss die Prüfung ablehnen.
5. Ein laufender Auftrag ist kein abgeschlossener Auftrag; Zustandswechsel
   müssen nach SQLite-Neustart identisch sein.
6. Ein Bauplan mit `PAID_WORK` erzeugt nach dem Bau einen Arbeitsplatz aus
   seinen *Services*, nicht aus einer hartcodierten Liste von Gebäudenamen.

Der Werkstattstuhl im Test ist ein **synthetischer Rezept-/Bilanztest**, keine
bereits spielbare neue Werkstattproduktion. Für die echte Herstellung fehlen
noch die an `WorldStore` angeschlossenen, versionierten Fachbefehle, Rechte,
Arbeitsort- und Ressourcenbuchungen samt End-to-End-Ausführung.

## Kompatibilität und offener Migrationspfad

- Die erste Welt, alle alten SQLite-Ereignisse, Fachautorisierungen und
  ursprünglichen Garden-/Livelihood-/Construction-Tests bleiben unverändert.
- Die neuen Angebote erzeugen **keine zusätzlichen Aufgaben im NPC-Mind**.
  Erst nach Shadow-Vergleich und eigener Abnahme wird über eine kontrollierte
  Verknüpfung mit dem Figurencontroller entschieden.
- Abgeschlossene Gartenhistorie kann archiviert sein: Die Projektion zeigt
  nur noch aktuell vorhandene Detailbelege. Fehlende Detailbelege gelten
  niemals als Erfolg.
- Ein zukünftiges gemeinsames Fach-Transaktionsmodell braucht gesonderte
  Migration, Versionierung, Kollisions-/Besitz-/Gemeinschaftsrecht sowie
  replay-kompatible Anpassung. Es darf kein verdeckter Ersatz der Domäne sein.

## Tests

```bash
npm --prefix simulation run test:work-contracts
npm --prefix simulation run test:world-contracts
npm --prefix simulation run test:construction
npm --prefix simulation run test:controller
npm --prefix simulation run test:world
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
```

`test:work-contracts` ist im regulären `test:world-contracts` enthalten und
damit in den Schnell- und Vollprüfläufen. Die echten Fachprüfungen bleiben
separat bestehen, weil ein allgemeiner Rezepttest beispielsweise keine
Wegfindung oder Baurechtszustimmung beweisen kann.
