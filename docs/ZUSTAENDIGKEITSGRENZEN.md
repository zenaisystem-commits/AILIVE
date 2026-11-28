# Zuständigkeitsbaum: begrenzte Befugnisse und überprüfbare Datenflüsse

**Aktive Implementierung – keine neue Spielwelt.** Ausgangspunkt ist das konsolidierte Projekt mit dem vorhandenen Weltjournal und den Eko-A0–A8-Verträgen.

## Die Idee (Polizeibezirk / Fachhändler)

Die Analogie beschreibt **Modulrechte**, nicht ein neues Polizeisystem oder ein vorgeschriebenes Wirtschaftsgesetz.

- **Jurisdiktion:** Zugriff gilt nur für einen eindeutig bestimmten Bereich (beispielsweise ein Stadtviertel oder aktuell eine Gemeinschaftswahl).
- **Kategorie:** Ein Dienst darf nur seine ausdrücklich registrierten Ressourcen verarbeiten (beispielsweise Reifen statt Feinkost).
- **Operation:** Eine Leseerlaubnis ist keine Verkaufserlaubnis; eine Stimmabgabe ist keine Baugenehmigung.
- **Akteur:** Die Handlung erfolgt nur für den berechtigten Bewohner. Eine andere Identität darf nicht eingeschmuggelt werden.
- **Herkunft und Ergebnis:** Jede akzeptierte Weltänderung läuft weiter durch den bestehenden autoritativen WorldStore und dessen Journal. Kein zweites Ledger, keine doppelte Simulation.

### Durchgesetzter Durchstich: Gemeinschaftswahl

```text
SERVER / ORCHESTRATOR
  │ besitzt das WorldStore-Objekt
  ▼
SCOPED-WORLD-PORT  ← architecture/policies/scoped-authority.json
  │ exakt 4 lesende Projektionen, actor-scoped personality,
  │ Wahlstimme und Öffnen/Schließen der Wahl
  ▼
GOVERNANCE-POLICY (Blatt)
  │ kann NUR erlaubte Methoden sehen und Aktionen vorschlagen
  ▼
WORLDSTORE (einzige Schreibautorität)
  │ prüft Wahltermin, Stimmen, Version und Bewohnerrechte erneut
  ▼
KANONISCHES JOURNAL → persistenter Weltzustand / Replay
```

**Warum nicht einfach ein `if`?** In `server.mjs` wird `dispatchGovernance(createGovernancePort(world))` nicht mehr mit dem gesamten Weltobjekt aufgerufen. Die Policy bekommt nur die im Port veröffentlichten Methoden. Die Projektionen werden kopiert: Änderungen durch ein Blatt ändern keinen Weltzustand. Ein Stimmenport prüft bei *jeder* Ausführung die aktuelle Wahl und den zulässigen Wähler. Er darf `GOVERNANCE_VOTE` einreichen, aber keine `CONSTRUCTION_*`-Aktionen. Nur der Host darf den Port importieren (`architecture/blocks.json`), und `tools/check-scoped-authority.mjs` verhindert neue rohe Weltmethoden im Governance-Zweig.

**Zwei Sicherheitsschichten:** Scope-Prüfung = *darf dieser Zweig die Operation überhaupt versuchen?* Domainprüfung = *ist sie gerade tatsächlich gültig?* Die erste ersetzt niemals die zweite. Dieser Port ist kein Betriebssystem-Sandboxing gegen absichtlich bösartigen JavaScript-Code innerhalb des Prozesses. Für feindlichen Drittanbieter-Code wären Prozess-/Capability-Isolation und ein getrenntes Protokoll erforderlich.

### Abgrenzung der Händler- und Bezirks-Beispiele

`assertScopedOperation` prüft `jurisdictionId`, `category`, `operation` strikt. Negative Tests belegen: Ein Reifen-Verkaufsrecht gilt weder in einem fremden Bezirk noch für Feinkost. **Diese Beispiele sind Tests des wiederverwendbaren Vertrags, kein neuer Laden- oder Polizeispielmechanismus.** Der vorhandene `domain-local-market.ts` prüft heute Verkaufsbestand und `FoodKind` bereits kanonisch. Das wurde nicht dupliziert oder unter einer neuen Registry umgangen. Stadtgrundstücke werden weiterhin durch `cityBuildLots/findCityBuildLot`, Grundstückstyp, Bezirk und WorldStore geprüft.

### Neu geschützte Dateien

| Zweck | Autoritative Datei |
|---|---|
| Block-Importverträge | `architecture/blocks.json` |
| Besitzer von Autonomie-Dispatchern | `architecture/contracts/dispatcher-ownership.json` |
| Aktivierungsbedingungen | `architecture/policies/activation.json` |
| **Neue** explizite Befugnisse | `architecture/policies/scoped-authority.json` |
| **Neue** Runtime-Befugnisabschirmung | `simulation/sandbox-web/scoped-world-port.mjs` |
| **Neue** statische Prüfung | `tools/check-scoped-authority.mjs` |
| **Neue** Negativtests | `simulation/sandbox-web/scoped-world-port.test.mjs` + `tools/check-scoped-authority.test.mjs` |
| Domänen-Schreibautorität | vorhandener `WorldStore` / `simulation/src/core` |

## Abnahme und verbliebene Grenzen

- ✅ Die Gemeinschaftsführung besitzt im laufenden Host nur den begrenzten Port statt des rohen Weltobjekts.
- ✅ Andere Weltmethoden, fremde Stimmen, falsche Kandidaten, alte Wahlperioden, Fremdbefehle, verdeckte Befehlsfelder und überbreite Policies werden in negativen Tests zurückgewiesen.
- ✅ Statische Prüfung erkennt eine neue unzulässige Weltmethoden-Abhängigkeit des Governance-Blatts und einen direkten Host-Bypass.
- ✅ Die bisherigen Spielstände und Journaleinträge benötigen keine Migration; kein neues Ereignisformat.
- ⚠️ Andere Dispatcher in `server.mjs` besitzen **weiterhin** das rohe `world`-Objekt. Hier soll dasselbe Verfahren nur nach einer Bestands- und Regressionprüfung angewendet werden; der erste portierte Zweig ist **nicht** die gesamte Architektur.
- ⚠️ Das Vorhandensein einer Policy erzeugt keine neuen Bewohnerrollen, Gebietsbehörden, Marktartikel oder Städtebau-Rechte.
- ⚠️ Ein vollständiger mehrtägiger Freilauf und der ununterbrochene Gesamttest bleiben gesonderte Freigaben.

## Richtlinie für neue Zweige

1. **Weltweite Autorität:** Nur der existierende WorldStore schreibt, versioniert und validiert Ereignisse.
2. **Ein Besitzer:** Jede neue produktive Aktion hat einen registrierten verantwortlichen Dispatcher.
3. **Kleinstmöglicher Port:** Das Blatt erhält genau die Daten und Operationen, die es benötigt, niemals ein rohes Weltobjekt.
4. **Keine Rechte über Konfiguration:** Die Policy ist nur eine deklarative, streng validierte Obergrenze. Weder ein LLM noch eine Config darf sich damit selbst Befugnisse geben.
5. **Berechtigung ≠ Pflicht:** Ein Bewohner darf eine Idee haben, ohne ein Amt zu bekleiden; das Ausführen einer gemeinschaftlichen Änderung braucht die gültige Befugnis.
6. **Ablehnung prüfen:** Jede neue Schnittstelle bekommt Negativtests für falschen Akteur, fremde Jurisdiktion, falsche Kategorie, unerlaubte Operation, veraltete Version und manipulierte Eingabe.
7. **Journal statt Zauberei:** Nach erfolgreicher Handlung prüfen wir die tatsächliche Änderung einschließlich Ressourcenbilanz, Replay und Neustart.

**Keine künstliche Verästelung:** Ein neuer Block ist nur sinnvoll, wenn er eine überprüfbare unabhängige Verantwortung schafft. Mehr Dateien oder Diagramme allein sind kein Architekturgewinn.

## Erweiterung: Zwei weitere produktive Zweige (22. November 2026)

Die bestehende Governance-Grenze bleibt unverändert. Hinzugekommen sind zwei **getrennte Host-Ports** im Modul `simulation/sandbox-web/decision-world-ports.mjs`, nicht zwei neue WorldStores oder neue Wirtschaftssysteme:

| Entscheidungszweig | Lesender Zugriff | Schreibversuch nur über | Nicht verfügbar |
|---|---|---|---|
| `settlement` | Benötigte Bau-, Eigentums-, Bedarfs-, Markt-/Lieferanten- und Gemeinschaftsprojektionen, Wohnangebote sowie einzelne reine Prüfabfragen | Gebundener NPC-Port mit `COMMUNITY_POSITION`, `COMMUNITY_VOTE`, `COMMUNITY_PROPOSE`, `COMMUNITY_SEARCH_SUPPLIER`, `CONSTRUCTION_VOLUNTEER` | `householdControl`, `constructionControl`, fremde Händlerkategorien, alle nicht registrierten Weltmethoden |
| `procurement` | Frame, Haushalt, Lebensbedarf, Markt, Wasser, Pflege und Governance für die vorhandene Lebensmittelbestelllogik | Gebundener NPC-Port mit `HOUSEHOLD_ORDER` (nur `bread` oder `apple`, maximal 12 je Antrag); vier exakt geformte Haushalts-Liefer-/Archivkontrollen | Bau- und Wahlbefehle, fremde Warenkategorien, beliebige WorldStore-Befehle |

```text
                       VERTRAUENSWÜRDIGER SERVER
                      besitzt EINEN WorldStore
                                 │
                    ┌────────────┼─────────────────┐
                    │            │                 │
          Governance-Port  Settlement-Port  Procurement-Port
                    │            │                 │
             Wahlentscheid    Bau-/Zustimmung  Lebensmittelbedarf
                    │            │                 │
                    └────────────┼─────────────────┘
                                 ▼
              KANONISCHE DOMÄNENVALIDIERUNG → JOURNAL
```

Die Port-Konfiguration steht in `architecture/policies/decision-port-scopes.json`. Sie ist **keine Berechtigungsquelle**: `validateDecisionPortPolicy` vergleicht jede angegebene Methode, Operation, Kategorie und Jurisdiktion gegen den unveränderlichen Laufzeitvertrag. Eine Erweiterung allein über JSON wird zur Laufzeit abgelehnt. `tools/check-decision-ports.mjs` prüft zusätzlich den aktuell autorisierten Aufrufer, unzulässige Weltmethoden im Entscheidungsblatt und die aktive Server-Verdrahtung; `architecture/blocks.json` erlaubt die Port-Factory nur im Server. Beide Prüfungen gehören zum Schnelltest und zum ZIP-Packer.

Ein NPC-Port wird an eine konkrete Bewohnerkennung gebunden. Jede Aktion muss exakt geformt sein und diese Kennung tragen. Bei Siedlungsabstimmungen wird zusätzlich kontrolliert, dass sie tatsächlich einen Bau-, Lieferanten- oder Wohnvorgang betreffen; der zweckfremde Gemeinschaftsbeschluss ist kein Bau-Beschluss. Anschließend prüft **immer** der kanonische WorldStore: Geld, Materialien, tatsächliche Berechtigung, gültige Version, Bauplatz, Warenbestand und Zustellregeln.

### Grenzen – ausdrücklich keine Übertreibung

- **Nur drei Zweige sind über eigene Ports verdrahtet:** Governance, autonome Siedlungsentscheidung und *externe Haushalts-Lebensmittelbeschaffung*. Das komplette lokale Handelssystem (`dispatchLocalMarket`), Bauausführung, Lieferantenantworten und andere Dispatcher erhalten vom Server weiterhin das breitere Weltobjekt und müssen später nach demselben Muster geprüft werden.
- Der `settlement`-Port erlaubt zur Kompatibilität mit bereits vorhandenen read-only Hilfsprojektionen noch relativ viele **gekapselte Lese-Methoden**. Nächster sinnvoller Refactor ist die Zerlegung in kleine DTOs, ohne parallel eine zweite Entscheidungslogik einzuführen.
- Die Kapselung gilt für **vertrauenswürdige eigene Module im selben Node-Prozess**. Sie ist weder Sicherheit gegen absichtlich injizierte JS-Module noch eine vollständige Mandatsverwaltung für reale Stadtbezirke oder Händlerlizenzen.
- Keine Änderung des normalen Startverhaltens, der auto-Development-Flags oder des Weltjournals. Bestehende Speicherstände, Quests und Händler-Inventare wurden nicht migriert.
- Vollständige Langzeit-, Mehrseed- und native Mac-UI-Abnahme ist unabhängig von diesen Tests weiterhin offen.

## Produktive Folgeabschirmung: Lokaler Markt, Bau und Lieferanten (22. November 2026)

Drei weitere **Dispatcher** erhalten im vertrauenswürdigen Host statt `world` je einen eigenen, vom Host gebundenen Port. Dies betrifft ausdrücklich ihre *autonomen Dispatch-Schritte*, nicht alle anderen read-only Projektionen oder menschlich autorisierten API-Endpunkte.

| Port | Zuständigkeit und Daten | Durchgelassene Aktionsfamilie | Verweigerte fremde Operation |
|---|---|---|---|
| `marketPort` | Vorhandene lokale Lebensmittelstände; lesende Markt-, Lebens- und Belegungsprojektionen | `MARKET_VOLUNTEER`, `MARKET_START_SHIFT`, `MARKET_END_SHIFT`, `MARKET_BUY` (nur Brot/Apfel), zweckgebundene Wege/Türen | Bauen, allgemeine Einkäufe, freie Produkte, beliebige Weltkontrollen |
| `constructionPort` | Das kanonisch genehmigte und laufende Bauprojekt, bestätigter Arbeitsort und Status | `CONSTRUCTION_REGISTER/ORDER/DELIVER/START/PAUSE/WORK_MINUTE/COMPLETE/CANCEL`; Wegbewegung nur für zugewiesene Bauperson | Handelsbefehle, fremdes Projekt, frei gewählte Arbeitseinheiten, direkte Ressourcenänderung |
| `supplierPort` | Ausstehende, journalisierte externe Lieferantensuchen | Eine `respondSupplier`-Antwort auf eine registrierte `trade-*`-Anfrage mit exakt passendem Idempotenzschlüssel | Frei erfundene Lieferantenantworten, mehrfacher Antwortversuch, Bau-/Markt-/Haushaltsaktionen |

**Verträge / Code:**

- `architecture/policies/operational-port-scopes.json`: dokumentierte Obergrenze, **keine** neue Berechtigungsquelle
- `simulation/sandbox-web/operational-world-ports.mjs`: zur Laufzeit fest definierte Allowlists; geklonte Projektionen; actor-gebundene, strikt geformte Befehle
- `tools/check-operational-ports.mjs`: prüft Port-Aufrufer, erlaubte Methoden und konkrete Serververdrahtung (hash-gebundene deklarative Policy)
- `simulation/sandbox-web/operational-world-ports.test.mjs`, `tools/check-operational-ports.test.mjs`: positive und negative Vertragsprüfungen
- `tools/test-runner.mjs`, `simulation/package.json`, `tools/package_release.py`: neue Grenzen sind Teil der fortlaufenden Tests und der Release-Freigabe

Unverändert bleiben Geld-, Waren-, Inventar-, Weg-, Bau- und Zustimmungsgesetze im autoritativen WorldStore. **Die Ports ersetzen niemals die Domänenprüfung.** Änderungen an der aktiven Welt laufen weiterhin ausschließlich über das kanonische Weltjournal; es entsteht keine neue Datenbank und keine zusätzliche Welt.

**Grenzen:** Ein Marktport ist noch nicht auf individuelle Händlerlizenzen oder Stadtteil-Bezirke aufgeteilt; seine Befugnisse gelten für die aktuell kanonisch registrierten lokalen Lebensmittelstände. Der externe Supplier-Port simuliert weiterhin die vorhandenen deterministischen Anbieterantworten, keine unbeschränkte Internet-/API-Recherche. Die neuen Ports sind Schnittstellenschutz innerhalb des vertrauenswürdigen Node-Prozesses, kein Schutz gegen bösartige Plugins im selben Prozess. Weitere breite Dispatcher und menschliche Endpunkte benötigen eigene Audits.
