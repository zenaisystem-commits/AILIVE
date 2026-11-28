# AI Living World – Gemeinsame Lager- und Transportschnittstelle P11

**Stand: 21. November 2026. Eine persistente Welt, keine neuen Sonderwelten.**

## Weshalb kein neues globales Warenkonto?

Die aktive Simulation hat bereits drei **kanonische** Buchungssysteme:

| Fachsystem | Echte Quelle | Was die gemeinsame Schnittstelle daraus liest |
| --- | --- | --- |
| Gegenstände/Eigentum | `domain-property.ts` | Registrierte Lagerorte, physische Gegenstände, Menge, Träger, Eigentümer und Zugangsform |
| Lebensmittelversorgung | `domain-life.ts` | Hofdepot, Kühlschrank, persönliche Vorräte und eine laufende Lieferaufgabe |
| Garten | `domain-garden.ts` | Eingelagerte Gemüseportionen und die noch getragene Ernte |

**Wichtig:** Brot, Äpfel, Gartengemüse und körperliche Gegenstände gehören derzeit
zu verschiedenen fachlichen Ledgers. Ein gemeinsames `inventory`-Objekt zusätzlich
zum WorldStore würde durch gleichzeitige Buchungen falsche Mengen erzeugen. P11
führt deshalb keine neue Produktions- oder Lagerzustandsdatenbank ein.

## Schnittstelle

- `simulation/sandbox-web/logistics-capabilities.mjs` ist eine **rein lesende**
  Host-Schnittstelle. `projectLogistics(world)` liefert `sites`, `stocks` und
  `transfers` mit `source`, stabiler ID, Weltversion und tatsächlichem Fachzustand.
- `prepareLogisticsAction(...)` erzeugt bei bekanntem Auftrag lediglich den
  **Vorschlag für das vorhandene Fachkommando**. Entnahme, Ablage, Anwesenheit,
  Besitzerrechte, freie Hände, Taskzustand, Idempotenz und Weltversion prüft
  weiterhin die echte Fachdomäne / der WorldStore **bei der Ausführung erneut**.
- `verifyLogisticsOutcome(...)` erkennt tatsächliche, aktive Fachbelege.
  `NOT_IN_ACTIVE_HISTORY` bedeutet **unbekannt/ggf. archiviert**, niemals
  `CONFIRMED`. Ein angenommenes Kommando oder die Ankunft am Lager ist kein Beleg.
- `verifyLogisticsProjection(...)` prüft die **allgemeine Form**: eindeutige
  IDs, echte Lagerreferenzen, nichtnegative Ganzzahlmengen und gültige Träger.
- `verifyConservedTransfer(before, after, {source,resource})` testet
  reine Materialbewegungen, sofern es **keinen** Verbrauch, keine Produktion
  und keinen Transfer in eine noch nicht eingebundene Fachquelle gab.

`architecture/contracts/logistics-capabilities.json` dokumentiert die drei
registrierten Fachquellen und ihre alten, weiterhin gültigen Befehlstypen.
Das ist **kein zweites Autorisierungs- oder Gesetzessystem**.

## Warum das später für andere Gebäude funktioniert

Die Projektion verwendet **Instanz-IDs und Fähigkeiten**, keine hartcodierten
Namen für Werkstätten, Häuser oder einzelne Beete. Ein zusätzliches Lager mit
ID, Koordinaten, Kontext und eigenem Güterbestand wird nach demselben Vertrag
geprüft. Im generischen Test wird ein neuer Lagerort im Industrieviertel mit
Stahlplatten als *Testdaten* in die Fachprojektion eingesetzt – ohne neue
Gebäudelogik oder produktives Spawnen der Werkstatt zu behaupten.

**Neue Orte in der echten Welt müssen weiterhin durch die kanonischen
Bau-/Eigentumsdomänen angelegt werden.** Die Projektion allein tut das nicht.

## Prüfungen

```sh
npm --prefix simulation run test:logistics-contracts
npm --prefix simulation run test:world-contracts
npm --prefix simulation run test:quick
```

Der allgemeine Test umfasst beide realen Karten, synthetische zusätzliche
Lager-/Materialtypen, Lebensmittelabholung, Gartenernte mit Trägerwechsel,
Mengenbilanz, verdorbene Referenzen, private Gegenstände und Fehlerfälle.
Ein **echter P07-End-to-End-Test** lässt Lea zum Schrank laufen, ihren eigenen
Gegenstand entnehmen, wieder einlagern, kontrolliert die fachlichen
Quittungen und überprüft die Welt nach einem SQLite-Neustart. Alte Fachtests
bleiben weiterhin bestehen.

## Grenzen und nächste sinnvolle Schritte

1. **Noch keine Umschaltung des täglichen Lieferdispatchers.** Die bisherige
   Logik bleibt aktiv; wir vergleichen zuerst Fachausführung und neue Projektion.
2. Warenlieferungen an Marktstände haben ein **separates Markt-Ledger**.
   `prepareLogisticsAction` erstellt dafür aktuell bewusst keinen allgemeinen
   Ablagebefehl. Sonst könnten Waren im Logistik-Nachweis verschwinden. Die
   Integration mit realen Markt-Lagerständen ist ein eigenständiger Testschritt.
3. Die Gartenreifezeit, Eigentumsrechte, Grundstückszuständigkeit und
   Arbeitsverträge werden nicht durch ein generisches Warenkonto ersetzt.
4. Als nächstes ein **Produktions-Rezeptvertrag** für Input, Arbeits-/Reifezeit,
   Output und zugehörigen Journalbeleg. Fachspezifische Garten-, Küchen- und
   Werkstattregeln bleiben separate Mechaniken innerhalb dieses Vertrags.
5. Später: Regeln/Gesetze als **versionierte, journalisierte Weltentscheidungen**
   mit Geltungsbereich, Berechtigten und Rechten. Eine Konfigurationsdatei darf
   niemals selbst eine Weltmutation auslösen.
