> **RC3 Beobachtungsstudio:** [Oberflächenroadmap und Umsetzungsgrenzen](RC3_OBSERVATION_STUDIO.md). Keine Ausweitung des Alpha-0.1-Funktionsumfangs der Engine.

> **DEV70d17 (V2 Opt-in):** [Zuzugsbelege und V2-Abnahme](DEV70d17_NEWCOMER_ACCEPTANCE.md). Zwei tatsächlich zugezogene Bewohner im Haupthaus; neue read-only Journalanalyse und explizite V2-Zwei-Haushalte-Abnahme. Vollständiger zweiter Haushalt und Standardaktivierung bleiben offen.

> **DEV70d9 (Gründerprofil Opt-in):** [Vorausschauende Aufgabenkoordination](DEV70d9_TASK_COORDINATION.md). 46/46 gezielte Tests, vormals roter P07-Montagetest unverändert PASS; 3/3 Standardprofil-Seeds à 90 Minuten mit Kaltstart PASS. Kein vollständiger Langlauf, keine Standardaktivierung.

> **Aktualisierung 25.11.2026:** Der verbindliche nächste Umsetzungskorridor DEV70d–DEV73 steht im [Phase-6-Abschluss](DEV70c4_PHASE6_FINAL.md). Die nachfolgende Roadmap vom 20.11. bleibt historische Referenz.

# AI Living World – Roadmap vom Wohnhaus zur Siedlung

**Stand 20. November 2026.** Die Reihenfolge richtet sich nach überprüfbaren Ergebnissen. Markt und Benutzeroberfläche können im ersten Abschnitt parallel vorankommen.

## Ziel

Sechs Freunde beginnen in einem Wohnhaus. Ihre Bedürfnisse, Beziehungen, Arbeit und Entscheidungen können aus dem gemeinsamen Hof eine Nachbarschaft und später eine Stadt machen. Der Spieler beobachtet die Welt oder begleitet eine Figur. Wachstum bleibt eine mögliche Folge des Zusammenlebens. Spielstand, Kartenänderungen, Besitz und bestätigte Handlungen gehören in denselben WorldStore.

**Aktueller geprüfter Zwischenstand (20.11., P3-Besucher):** Ein separater Außenkontakt kann nun durch einen berechtigten Bewohner eingeladen werden, nachweislich in den Hof laufen und wieder abreisen; Kaltstart und Journal-Replay sind getestet. Ein vollständig selbstbestimmter Besuch mit bestätigtem Treffen sowie Einzug und zweiter Haushalt sind weiterhin offen. Die Kapazitätsanzeige führt Einladung und physische Ankunft getrennt, ohne Aufnahmebefugnis. [Aktueller Prüfbericht](ERSTER_EXTERNE_BESUCH_2026-11-20.md).

## Ausgangspunkt

Hoflager, Werkstatt und Marktstand nutzen denselben Bauablauf. Im P07-Prüflauf wurde der Marktstand fertiggestellt, mit vier Broten und vier Äpfeln beliefert und von Nora nach ihrer Ankunft geöffnet. Verkäufe und die Waren- und Geldbilanz sind im Kerntest geprüft. Der erste Kauf im laufenden Haushalt und dessen Replay sind offen. Das lokale Dashboard zeigt Karte, Baufortschritt, Bewohner, Handel und Chronik. [Übergabe zum Marktstand](UEBERGABE_MARKT_2026-11-20.md)

**Zwischenstand P0/P1 (20.11.):** Karte/Chronik sind nun selektierbar und filterbar, inklusive „Person folgen“, Gesamtkarte, frischem Journalfenster bei Neustart und Markt-Kaufdiagnose. Gezielt geprüft, aber noch nicht im Browser auf macOS abgenommen. Der lange Markt-Integrationstest erreichte in einem begrenzten Lauf Minute 2018 (Gebäude zuvor gebaut, noch keine belegte Verkaufsschicht oder ein Verkauf) und wurde aus Zeit-/Laufzeitgründen beendet. **Kein autonomer Verkauf / Replay nachgewiesen.** Kurze Tests jetzt `test:local-market`, voller P07-Test opt-in `test:local-market:integration`. [Prüfbericht](BEOBACHTER_MARKT_P0_P1_2026-11-20.md).

## Reihenfolge

| Priorität | Simulation | Interface und Design | Ergebnis |
| --- | --- | --- | --- |
| **P0 · Erster Handel** | Kaufentscheidung, Laufweg und Übergabe an der Theke prüfen | Marktstatus zeigt, worauf der Stand gerade wartet | Ein freiwilliger Kauf mit bestätigter Waren- und Geldbewegung bleibt nach Neustart und Replay erhalten |
| **P1 · Beobachter auf dem Mac** | Ansichten aus bestätigtem Weltzustand und vorhandenen Ereignissen speisen | Karte, Kontextleiste und Chronik verbinden | Bau, Arbeit und Handel lassen sich im laufenden Spiel verfolgen |
| **P2 · Gebäudenutzen und Rollen** | Bestehende Gebäudefähigkeiten um einen Dienst erweitern, der auf beobachteten Bedarf reagiert | Nutzbare Orte, Tätigkeiten und Erfahrung sichtbar machen | Ein neuer Dienst verändert Entscheidungen und erzeugt nachvollziehbare Rollenpraxis |
| **P3 · Erster Einzug** | Besuch, beidseitige Entscheidung, freier Wohnplatz und Versorgung zusammenspielen lassen | Wohnplätze, Reserven und offene Entscheidungen anzeigen | Eine siebte Person kann einziehen und mehrere Tage versorgt werden |
| **P4 · Nachbarschaft und Ausbau** | Ein zweites bewohnbares Grundstück erschließen und mit dem Hof verbinden | Kartenansicht vom Gebäude bis zum Viertel ausbauen | Zwei Haushalte teilen Wege und nutzen gemeinsame Dienste im selben Spielstand |

## P0 · Den Markt vollständig durchspielen

1. Den gesicherten P07-Prüfstand kopieren und mit den lokalen Bewohnerregeln fortsetzen. Falls der temporäre Stand fehlt, den Markttest in einer frischen P07-Welt starten. Pro relevantem Zustandswechsel erfassen, ob Ware, Guthaben, eine anwesende Verkaufskraft und ein erreichbarer Thekenplatz zusammenkommen. Bei abgebrochenen Wegen die letzte belegte Ursache erfassen.
2. Die Kaufentscheidung für konkrete Situationen prüfen. Bei gut erreichbarer Gemeinschaftsküche bleibt der kostenlose Weg attraktiv. Ein Bewohner mit Guthaben soll den Stand sinnvoll wählen können, etwa wenn er sich im Hof aufhält und der Weg deutlich kürzer ist. Die verbleibende Schichtzeit muss für den Weg reichen. Falls der Wegkonflikt reproduzierbar ist, zuerst Tür, Zielkachel und belegte Felder prüfen.
3. Einen kurzen, deterministischen Ablauftest mit einem bereits geöffneten Stand ergänzen und den vollständigen P07-Lauf beibehalten. Die kurze Prüfung deckt auch Schichtende unterwegs, einen belegten Thekenplatz, fehlendes Guthaben und einen Wiederholungsversuch derselben Kaufanfrage ab.
4. Die Marktkarte um einen belegten Status ergänzen, etwa „Wartet auf Verkaufskraft“, „Verkaufskraft unterwegs“ oder „Geöffnet bis 12:40“. Im aufklappbaren Prüfdetail stehen Bestand, Ankunft, Schichtende und letzte bestätigte Buchung. Die Anzeige bleibt bei fehlender Ursache neutral.

**Abnahme** · Im normalen Lauf entscheidet sich ein Bewohner freiwillig für den Stand, erreicht die Theke und erzeugt `MarketSaleCompletedV1`. Ein Stück wechselt aus dem Bestand ins Inventar. Kaufpreis und Verkaufsanteil stimmen. Bestand, Inventar, persönliche Guthaben und Gemeinschaftskasse stimmen nach SQLite-Kaltstart und Journal-Replay überein. [Marktregeln](../simulation/sandbox-web/local-market-policy.mjs) · [Markt-Kerntest](../simulation/sandbox-web/local-market.test.mjs) · [P07-Integration](../simulation/sandbox-web/local-market-integration.test.mjs)

## P1 · Karte, Bewohner und Chronik verbinden

1. **Kopfzeile.** Simulationszeit, Pause, Schritt und Geschwindigkeit sichtbar halten. Weltversion, Taktfehler und Zugriffsstatus unter „Diagnose“ bündeln.
2. **Karte.** Eine Auswahl für Bewohner, Gebäude und Baustellen einführen. Ein Klick in der Karte, in einer Liste oder auf einen Chronikeintrag markiert dasselbe Objekt. „Person folgen“ und „Gesamtkarte“ machen Kamerawechsel umkehrbar. Arbeits-, Liefer- und Kundenwege nur bei Auswahl einblenden.
3. **Kontextleiste.** Für einen Bewohner zuerst Tätigkeit, dringendstes Bedürfnis, Ort und Guthaben zeigen. Darunter folgen Rolle, Erfahrung und letzte belegte Handlung. Für ein Gebäude zuerst Funktion, Verfügbarkeit und beteiligte Bewohner zeigen. Bei Baustellen gehören Material, geleistete Minuten und Pausengrund zusammen.
4. **Chronik.** Auf „Bau“, „Versorgung“, „Handel“ und „Begegnungen“ filtern. Routinewege bleiben aufklappbar. Entscheidungen stehen mit dem vorhandenen Nachweis im richtigen Zustand, etwa „vorgeschlagen“, „unterwegs“, „abgebrochen“ oder „bestätigt“. Persönliche Erinnerungen bleiben an die jeweilige Figur gebunden.
5. **Gestaltung.** Die warme dunkle Oberfläche des lokalen Dashboards weiterführen. Bernstein markiert Auswahl und laufende Vorhaben, gedämpftes Grün nutzbare Orte oder bestätigte Ergebnisse. Symbol und Kurztext tragen die Bedeutung auch ohne Farbe. Lager, Werkstatt und Marktstand erhalten unterscheidbare Grundrisse, Materialien oder Innenausstattung. Einheitliche Ziffernbreiten für Zeit, Preise und Mengen verbessern das Scannen.
6. **Bedienung.** Mit Tastatur und Trackpad prüfen. Auf schmalen Fenstern bleibt die Karte oben und die Kontextleiste klappt darunter auf. Eine Auswahl muss auch über die Liste ohne Canvas-Bedienung erreichbar sein.

**Abnahme** · In Chrome und Safari auf dem Mac bei 1280 Pixeln Breite sowie in einer schmalen Ansicht bei 390 Pixeln kann jemand eine Baustelle finden, den Fortschritt lesen, Nora am Stand auswählen und zur Gesamtkarte zurückkehren. Karte, Status und Chronik stimmen nach Aktualisieren und Neustart überein. [Aktives Dashboard](../dashboard/index.html) · [Vorhandene Design-Referenz](../design_guidelines.md)

## P2 · Einen weiteren Dienst und die dazugehörige Rolle erproben

1. An Hoflager, Werkstatt und Markt festhalten, welche Voraussetzungen, Standflächen und Interaktionen zu einem nutzbaren Gebäudedienst gehören. Diese Informationen für Vorschläge, Wegprüfung und Anzeigen wiederverwenden.
2. Einen konkreten Bedarf beobachten und **einen** passenden Dienst auswählen. Bei belegtem Werkzeugverschleiß bietet sich ein Reparaturplatz an. Bewohner bringen ein vorhandenes Werkzeug hin, arbeiten eine bestätigte Zeit und erhalten es mit geändertem Zustand zurück. Bei beobachtetem Bedarf nach Erholung oder Treffen bietet sich ein Hofplatz an. Aufenthalt und Begegnung müssen eigene bestätigte Auswirkungen haben.
3. Erfahrung aus abgeschlossenen Tätigkeiten in spätere Entscheidungen einbeziehen. Eine Figur kann bauen und handeln, zeitweise pausieren oder ihr Interesse verlagern. Der Bewohner-Inspector verlinkt die passenden Praxisbelege.
4. Die Grundversorgung und den Markt über mehrere Tage auf P07 messen. Mahlzeiten, Wasser, Aufträge, Lieferungen, Abbrüche und wiederkehrende Wegkonflikte je Seed vergleichen. Für einen Ausbau die 72-Stunden-Suite und den Kaltstart wiederholen. Ein 14-Tage-Lauf dient später als Belastungsprobe.

**Abnahme** · Der gewählte Dienst führt zu einer tatsächlich ausgeführten Handlung mit belegter Wirkung. Mindestens eine Figur nutzt ihn erneut aufgrund tatsächlichen Bedarfs oder Erfahrung. Ein abgesagter oder unterbrochener Versuch erhält seinen korrekten Zustand, und der Spielstand lässt sich wieder öffnen. [Gebäudekatalog](../simulation/src/core/construction-catalog.ts) · [Langlaufskript](../simulation/scripts/verify-long-run.mjs)

## P3 · Besuch und Einzug ermöglichen

1. Einladungen, frühere Begegnungen und ein freies Zimmer als Grundlagen für einen echten Besuch verwenden. Die Person und die Gemeinschaft entscheiden über einen Einzug. Die Oberfläche zeigt, welche Voraussetzung gerade erfüllt ist.
2. Die vorhandene Kapazitätsprüfung mit einem mehrtägigen P07-Lauf unter aktuellen Regeln abgleichen. Vor dem ersten Einzug zählt eine belastbare Reserve für Nahrung und Wasser neben einem tatsächlich verfügbaren Zimmer.
3. Eine angenommene Aufnahme mit Bewohner-ID, Wohnrecht, eigenem Besitz und Bedürfnisverlauf journalisieren. Ablehnung, Abreise und ein zeitweise belegtes Zimmer mitprüfen.

**Abnahme** · In einem Szenario entscheidet sich eine siebte Person für den Einzug, nutzt ihr zugewiesenes Zimmer, nimmt am Alltag teil und bleibt nach Neustart erhalten. Ein zweites Szenario deckt einen abgelehnten Einzug bei fehlender Kapazität ab. [Kapazitätsprüfung](../simulation/sandbox-web/settlement-capacity.mjs)

## P4 · Aus dem Hof eine Nachbarschaft machen

1. Ein zusätzliches Grundstück mit begehbarem Anschluss erschließen. Baurechte, Materialweg und gemeinsame Flächen sollen im Bauvorschlag und auf der Karte erkennbar sein.
2. Einen zweiten Haushalt mit eigener Versorgung und eigenen Entscheidungen ermöglichen. Bewohner können dieselbe Werkstatt, denselben Markt oder denselben Treffpunkt nutzen, wenn sie Zugang haben und den Weg tatsächlich zurücklegen.
3. Spätere Dienste am beobachteten Bedarf ausrichten. Wiederkehrende Treffen können einen Versammlungsort begründen. Eine Verwaltung wird interessant, wenn gemeinsame Entscheidungen regelmäßig Zuständigkeiten brauchen. Finanzdienste sind eine mögliche Reaktion auf wiederholten Bedarf an Verwahrung, Finanzierung oder Kredit.
4. Kartenübersicht, Wegeverbindungen und Ereignisfilter für mehrere Orte erweitern. Bevölkerung, Wegekonflikte und Simulationslaufzeit vor weiteren Ausbauschritten messen.

**Abnahme** · Zwei Haushalte bewohnen zwei verbundene Grundstücke in derselben SQLite-Welt. Ein Bewohner nutzt einen Dienst auf dem anderen Grundstück. Zugang, Weg, Nutzung und wirtschaftliche Folgen sind im Journal nachweisbar. Das schafft einen überprüfbaren Übergang vom Haus zur Nachbarschaft.

## Prüfbefehle

- Bau und Markt gezielt prüfen mit `npm --prefix simulation run test:construction` und `npm --prefix simulation run test:local-market`. Voller Markt-P07-Lauf getrennt über `npm --prefix simulation run test:local-market:integration`.
- Den Bau auf einem weiteren Grundstück prüfen mit `npm --prefix simulation run test:settlement-growth`.
- Kern und Build prüfen mit `npm --prefix simulation run check` und `node tools/check-runtime-build.mjs`.
- Für die mehrtägige Abnahme `npm --prefix simulation run test:longrun:72h` verwenden und die Befunde je Seed festhalten.
- Den beobachtbaren P07-Ablauf auf dem Mac über den [Bau-Prüflauf](../Bau_Prueflauf.command) starten.

<details>
<summary>Frühere Roadmap vom 17. November mit den damaligen Prüfergebnissen</summary>

**Stand:** 17. November 2026 · **Eine einzige fortlaufende Welt:** stabile interne Welt-ID `ai-living-world-main`; sichtbarer Name: AI Living World

Die technische Bestandsaufnahme vom 20. November vergleicht beide Hausgrundrisse, prüft die Versorgungsgrenzen und priorisiert die nächsten Entwicklungsschritte. [Strategie für die autonome Welt](STRATEGIE_AUTONOME_WELT_2026-11-20.md)

## Ziel
Sechs Freunde beginnen gemeinsam auf einem Grundstück und müssen zunächst zurechtkommen. Später können sich aus individuellen Interessen, Kontakten, Entscheidungen, Arbeit und tatsächlichen Veränderungen weitere Wohnungen, Betriebe, Wege und schließlich eine Stadt entwickeln. Es gibt weder fest geskriptete Einzüge/Bauten noch einen Technologiebaum, der automatisch freischaltet. Die Welt kann auch stagnieren.

**Unverhandelbar:** Weltfakten gehören in den kanonischen WorldStore; Positionen, Eigentum, Vorräte und Bauwerke werden nie durch reine UI-Effekte behauptet. Der Spieler kann beobachten oder einen einzelnen Charakter begleiten; alle anderen bleiben autonom. Es existiert nur ein Spielstand/Weltjournal, keine entwicklungsabhängigen Parallelwelten.

## Bereits vorhanden (teilweise)

- Ein aktiver Grundriss mit sechs Privatzimmern, freiem Gästezimmer, Gemeinschaftsflächen, Werkstatt, Bad, WC und Hof.
- Navigation und nachvollziehbare Bewegungsereignisse mit erster Entschärfung von Personenkonflikten.
- Endliche Wasserverwaltung mit physischer Brunnen-/Kanisterarbeit.
- Nahrung im Kühlschrank, belegter Verbrauch und Transport aus einem begrenzten Hoflager.
- Erste read-only Hinweise auf mögliche Tätigkeiten aus vorhandenen Objekten und Nachbarn.
- SQLite-Journal in der **einen** Welt, persistenter Start und serverseitig gesperrte Welt-Zurücksetzung.

Diese Bausteine sind nicht gleichbedeutend mit einem verifizierten langfristigen Überleben.

## Jetzt: Geschlossener Überlebensalltag

### A – Reproduzierbare Qualität
- 72 simulierte Stunden mit mehreren Seeds, Engstellen- und UI-Browsertest.
- Bewegungs-Failures, Hunger-/Wasser-Engpässe und Entscheidungsgründe messen.
- 14-Tage-Headless-Test mit Zustands- und Journal-Hash sowie Neustart.
- Keine neuen Welt-IDs oder Versionsweichen für neue Funktionen.

### B – Externe Nahrungsnachversorgung (erster Vertikalschnitt implementiert)
- Außenwelt als **begrenzter, nachweisbarer Vertrag**: verfügbares Angebot, Kosten/Voraussetzungen, Lieferfrist, mögliche Nichtlieferung.
- Bestellung ist nicht Lieferung. Bei Ankunft: eigener Zustand, bestätigte Übergabe am Hof, dann realer Trageweg zum Kühlschrank.
- Einkauf und Verbrauch über eine einzige Bilanz; kein `stock++` außerhalb erlaubter, protokollierter Aktionen.
- Fehlende Mittel/ausgefallene Lieferung führen zu nachvollziehbaren Einschränkungen, nicht zur automatischen Rettung.

**Aktuell umgesetzt:** gemeinsame endliche Startkasse, begrenztes Marktangebot, belegte Bestellung/Reservierung, endliche Lieferfrist, gesonderter Eingang am Hof, Storno und Ressourcenbilanz in derselben Welt.

**Als Nächstes:** Fehlversuch/Verspätung nach echten Weltregeln, alternative Beschaffungswege, Haushaltsabsprachen über Ausgaben, Einkauf als Zeit beanspruchende Aktivität. Keine automatisch erzeugte Rettung.

### B2 – Wiederkehrendes Einkommen
- Sechs Startaufträge mit jeweils 25 geprüften Arbeitsminuten am Gemeinschaftsschreibtisch. Danach steht pro Simulationstag höchstens ein Folgeauftrag bereit. Er verfällt am Tagesende und verpasste Angebote sammeln sich nicht an.
- 24 € Auszahlung nur nach bestätigtem Abschluss; die Einnahme fließt in dieselbe Haushaltskasse.
- Eine simulierte Pause zwischen Aufträgen und Unterbrechung bei akuten Bedürfnissen; keine verpflichtenden oder permanenten Berufsrollen.
- Der günstigste rechnerische Nahrungskorb für sechs Bewohner kostet bei den gegebenen Preisen und Tagesmengen 16,50 € pro Tag. Der tatsächliche Bedarf aus dem Markt hängt von Essenswahl, Garten und Lagerbeständen ab.
- Offen ist der mehrtägige Nachweis mit tatsächlich verdienten Löhnen, erneutem Einkauf nach knappen Vorräten und ausreichenden Mahlzeiten pro Bewohner.

### KI-Anbindung – wieder verbundener Router (lokal mit Mock geprüft)
- Multi-Account-Router mit getrennten Umgebungsvariablen für drei Gemini-Projekte ist vorhanden; **ein Key reicht**.
- Vorhandene stateless-Interactions-Adapterlogik und strukturierte Antworten; tatsächliche Anbieter-Verfügbarkeit ist nicht live bestätigt.
- Externe KI wählt derzeit **freiwillige Garten-/Arbeits-/Erkundungs- und essensbezogene Absichten** für geeignete Bewohner. Freie Erkundungsziele werden durch die Navigation geprüft.
- Keine KI darf Menschen teleportieren, Geld buchen, Saatgut verbrauchen oder per Text ein Bauwerk erschaffen.
- **Bereits verbessert:** separate Mind-Schicht, Cognition-Journaleinträge mit Hashes, validierte Absichten, begrenzte KI-Entscheidungsrunden, bewohnerweise Entscheidungskontexte und der vollständig getestete Mahlzeit-Vertikalschnitt mit Rückmeldung aus dem Weltjournal.
- **Als Nächstes:** echte Provider-End-to-End-Prüfung, bewohnerweise längerfristige Ziele und Begründungen, differenzierte subjektive Erinnerungen, echte soziale Gespräche sowie verlässliche Token-/Kostenmessung.

### C – Gemeinsamer Entscheidungsplaner
- Echte Fakten/Wahrnehmung → individuelle Priorisierung von Hunger, Müdigkeit, Hygiene, Hilfe, Verpflichtung und Interesse.
- Replan bei blockierten Wegen, gescheiterten Aufträgen oder unvorhergesehenen Konflikten.
- Persönliches Wissen getrennt von der vollständigen Weltansicht; erklärbarer „Warum?“-Trace.

## Danach: Interessen und Gesellschaft

### Garten – erste reale Arbeitszeit implementiert
- Zwei echte Beetflächen; begrenztes Saatgut; 10 bestätigte Pflanzminuten, 5 Pflegeminuten, 12 Ernteminuten.
- Saatgutabbuchung erst nach fertiger Pflanzung, Ertrag erst nach Wachstum und verifizierter Ernte.
- Offline-Regeln und Mind nutzen dieselben Gartenoptionen mit real erreichbaren Standflächen neben den Beeten. Auch Saatgutgewinnung aus eingelagertem Ertrag steht zur Wahl.
- Normaler Alltag darf Arbeit unterbrechen; eine Pause gilt nicht als erfolgreiche Arbeit.
- Volle Wiederaufnahme mit konkurrierenden Bedürfnissen und mehrtägige Autonomie muss noch weiter validiert werden.

### D – Tätigkeiten und Lernen
- Lesen, Üben, Hobby, Reparatur, gemeinsames Kochen, Gartenarbeit, Gespräch als **bestätigte Handlungen** mit Zeitbedarf.
- Fähigkeiten steigen nur durch tatsächlich absolvierte Praxis, Unterricht oder Wissenserwerb; Interessen beeinflussen die Wahl.
- Kein Job-Titel als magischer Baufreischalter; Werkzeuge, Zeit, Standort und Qualifikation bleiben erforderlich.

### E – Besuch und Einzug
- Neue Menschen als vorhandene Akteure/Kontakte der Außenwelt; keine geskriptete „Maurer erscheint“-Sequenz.
- Besuche/Beziehungen, Aufnahmeentscheid, freies Bett, Versorgungskapazität, Recht und Wohnsituation prüfen.
- Ein möglicher siebter Bewohner kann einziehen; ebenso möglich: niemand zieht ein oder jemand zieht aus.

### F – Weltveränderung und Stadtwachstum
- **Erster Versorgungsausbau.** Der Regenwasserzulauf am vorhandenen Brunnen setzt Zustimmung aller beim Vorschlag stimmberechtigten Bewohner voraus. Das Bauteil kostet 90 €, nach dem Kauf bleiben mindestens 90 € in der Kasse. Die Lieferung braucht 90 Simulationsminuten. Zwölf bestätigte Arbeitsminuten am Brunnen schalten die zusätzliche Kapazität frei. In P07 steigen täglicher Zufluss und Entnahmegrenze dann auf jeweils 60 Einheiten. Kanister, Trageweg und Tank bestimmen weiterhin, was im Haus ankommt.
- **Versorgung messen.** Für sechs Bewohner sind rund 42 Brauchwassereinheiten pro Tag ein Planwert. Vor dem ersten Einzug sind mehrere Tage mit erreichten Mahlzeiten, WC und Dusche, genutzter Nachversorgung und stabilen Reserven nachzuweisen. Das freie Zimmer ist ein möglicher Wohnplatz, sobald dieser Nachweis und die Zustimmung der Bewohner vorliegen.
- **P07-Versuch mit Seed 17.** In 50 Simulationsstunden füllte der ausgebaute Brunnen zweimal je 60 Einheiten nach. Alle sechs Bewohner aßen, duschten und nutzten an beiden Prüftagen das WC. Die stündlichen Stichproben zeigten im zweiten Prüftag mindestens 38 Einheiten im Tank. Am Ende waren es 47 Einheiten. Für sieben sieht die Einzugsperspektive 48 Einheiten Tagesreserve vor. Der bezahlte Folgeauftrag brachte 24 €, gegenüber 37,20 € für den rechnerischen Ersatz der verzehrten Marktnahrung und eine zusätzliche Person im letzten 48-Stunden-Fenster. Die Haushaltskasse lag bei 444 €. Beim Kaltstart stimmte der Zustand nach 21.244 Journalereignissen überein. Der Langlauf lief vor den Korrekturen an Seifenrückgabe und Kanisterübergabe. Beide Korrekturen wurden gezielt geprüft.
- **Werkstatt und Hoflager.** Als nächster räumlicher Schritt eignen sich ein Lagerausbau oder ein Wetterschutz an einem nachweislich ausgelasteten Standort. Dafür brauchen wir belegte Materialien, ein geprüftes Baufeld, Arbeitszeit, einen Abbruchpfad und eine journalisierte Änderung des bestehenden Grundrisses.
- **Nachbarschaft.** Einzug und Auszug, weitere Grundstücke und Wege folgen aus verfügbaren Wohnplätzen, Personen und Bedarf. Ein lokaler Markt kommt infrage, sobald wiederkehrende Überschüsse und Handel nachweisbar sind. Betriebe und Verwaltung können aus wiederholter Kooperation und Zuständigkeiten entstehen.

## Release-Gates
Jede weiterführende Funktion erfordert stabile Persistenz und Replay, konsistente Bilanz, negative Szenarien (Ablehnung, Knappheit, Abbruch), visuelle Parität zur Welt und messbare Laufzeiten. **Keine Feature-Stufe erzeugt eine neue Welt.**

</details>


### DEV69a2c — Local voluntary aid
COOPERATIONREQUEST inherits COOPERATIONTIMED. Ordinary local requests, voluntary responses and withdrawal use the canonical food ledger. See [gate](DEV69a2c_LOCAL_AID_GATE.md). Next: DEV69a3 — recurring voluntary cooperation, context-specific reliability, safe renegotiation, no mandatory roles or scripted governance.


### DEV70a — Prioritätswechsel, 25.11.2026
DEV70/71 werden vorgezogen; DEV69a3–d bleiben bewusst zurückgestellt, außer für zwingend erforderliche Zuständigkeiten. Neuer Lebensmittelladen und gemeinsame Betriebs-/Arbeitsübersicht. Als Nächstes DEV70b (echte finanzierte Arbeitsverträge, Schichten und Lohnbelege), DEV70c (tragfähige Betriebe), DEV71a (Institutionen), DEV71b (Stadt und Zuzug). [Plan und Grenzen](DEV70a_SETTLEMENT_OPERATIONS_GATE.md).

### DEV70b — Arbeitsvertrag und Lohnfundament
Kanonische Lohnreserve und freiwillige Verkaufsschichten implementiert. Betrieblicher End-to-End-Nachweis offen: 800 Minuten ohne Ladenbelieferung. DEV70c verbindet Beschaffung, Umsatz und finanzierte Beschäftigung; danach DEV71a/b. [Gate](DEV70b_EMPLOYMENT_GATE.md).

### DEV70c — Organische Stadtentwicklung
Das Gründungshaus bleibt Ursprung. Gründer sind nicht für Verwaltung reserviert; Gartenarbeit, Handwerk, Handel, Planung und später andere Berufe entwickeln sich aus Interessen und tatsächlicher Tätigkeit. Neuankömmlinge können Arbeitnehmer, Unternehmer oder später Amtsträger werden, sofern Wohnraum, Versorgung, Finanzierung und Zustimmung stimmen. Betrieb, Privathaushalt und Kommune benötigen getrennte kanonische Konten; Steuern erst nach legitimer Entscheidung und realen Buchungen. [Technische Grundlage und Gates](DEV70c_URBAN_FOUNDATION_GATE.md).


### DEV70c2 — Gründungsmandat und Außenweltgrenze (Plan)
Die sechs ursprünglichen Bewohner bleiben der einzige Personenkreis für geschützte Außenwelt- und Stadtentwicklungsmandate; keine automatische Ernennung oder Vollmacht. Neuankömmlinge leben und wirtschaften frei innerhalb der Stadt, können Bedarf melden und lokal mitarbeiten, erhalten aber keine geschützte Freigabebefugnis. DEV70d beginnt mit kanonischer Identität und Mandatsgrenze, dann Beschaffung und reale Betriebskreisläufe. [Verbindlicher Zielentwurf, offene Entscheidungen und Tests](DEV70c2_FOUNDING_MANDATE_PLAN.md). Nur Planänderung; bestehende Regeln und Journale unverändert.

### DEV70c3 — Systeminvarianten (Planergänzung)
Vor DEV70d Außenbilanz, begrenzte externe Einnahmen, freiwilliger Wegzug, nicht-zirkuläre Aufnahmebedingungen, Verwaltungswarteschlange und Ausfallsicherheit präzisiert. [Systemvertrag](DEV70c3_CITY_SYSTEM_CONTRACT.md) und [vorläufiges Aktionsinventar](DEV70c3_AUTHORITY_PATH_AUDIT.md). Keine Laufzeitänderung. Nächster Schritt bleibt DEV70d, keine weitere Plan-Unterstufe erforderlich.
