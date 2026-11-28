# P07 – persönliche Außenkontakte und nachvollziehbare Aufnahmeentscheidungen

**Stand: 21. November 2026.** Dieser Bericht ergänzt das unabhängige [Governance-Audit](P07_GOVERNANCE_FREERUN_AUDIT_2026-11-21.md). Die vorhandene P07-Welt bleibt die einzige Spielwelt; Änderungen betreffen das reguläre Domänenmodell, nicht eine neue Weltkopie. Spielstände werden nicht überschrieben.

## Problem / Ziel

Im früheren freien Seed-17-Lauf zog Emil ein; Tessas Aufnahme scheiterte nach mehreren Kandidaturen an Emils Nein. Bislang wertete die automatische Aufnahmeentscheidung eine globale Besuchszahl aus. Ob ein konkreter Wähler den Außenkontakt selbst getroffen hatte, war keine belegbare eigene Entscheidungsgrundlage. Zusätzliche Bewohner wurden auch nicht selbstständig zum Besucher geführt. **Ziel ist nicht, die Gegenstimme wegzuregulieren, sondern individuelle, überprüfbare Möglichkeiten für neue Erfahrungen zu schaffen.** Die Einstimmigkeitsregel und der freiwillige Einzug bleiben erhalten.

## Änderungen

1. **Persönliche, kanonische Begegnung.** Die Bewohneraktion `EXTERNAL_VISIT_MEET` akzeptiert nur einen bereits zugesagten Gast, der im Status `WAITING` oder `MET` tatsächlich auf einer Kachel steht, und einen anderen Bewohner als den Gastgeber in Manhattan-Abstand maximal 2. Doppelte oder aus der Ferne vorgetäuschte Begegnungen werden abgelehnt. Das öffentliche Event `ExternalVisitorPeerMetV1` aktualisiert das Besuchsregister `peerMeetings`, erzeugt eine persönliche Erinnerung und bleibt nach SQLite-Neustart und strengem Replay nachvollziehbar. Historische V1/V2-Besuche ohne `peerMeetings` bleiben lesbar.
2. **Freiwillige Kontakte als reguläre Aktion.** Bei zugesagtem Besuch können neugierige, tatsächlich verfügbare Bewohner den Gast aufsuchen; eine frühere Nein-Stimme kann die *Motivation zum Nachfragen* erhöhen. Sie verändert **nicht automatisch** eine Stimme. Alle Wege, Unterbrechungen und Gespräche laufen über vorhandene domänengeprüfte NPC-Aktionen. Um den Gastgeber nicht im Weg zu blockieren, beginnen solche zusätzlichen Anläufe erst, wenn der Gastgeber höchstens 12 Kachelschritte vom Treffen entfernt ist. Bestehende Bedürfnisse und Arbeitsverpflichtungen haben weiterhin Vorrang.
3. **Erklärbare, individuelle Abstimmung.** `assessResidencyVote` errechnet einen überprüfbaren, rein regelbasierten Entscheidungswert aus aktuellen öffentlich bestätigten Besuchen, nur selbst bestätigten Treffen, Persönlichkeit und Sponsorenrolle. Ein bloß versandtes Besuchsangebot zählt **nicht** als eigenes Treffen. Die Einstimmigkeitsregel, die zeitliche Bedenkfrist vor einer Nein-Stimme und die bestehenden Aufnahmeberechtigungen bleiben erhalten. `admissionVoteEvidence` ist eine **aktuelle, schreibgeschützte Einschätzung** offener Wahlen – kein behaupteter historischer Gedankenmitschnitt.
4. **Spielansicht / Chronik.** Weitere nachweisbare Begegnungen erscheinen im Besucherstatus und als eigene öffentliche Chronikmeldung. Bei einer laufenden Kandidatur zeigt die Zuzugsübersicht die aktuell noch skeptischen, nicht abgestimmten Bewohner und die Zahl ihrer eigenen Treffen an.
5. **Randfall korrigiert.** Der automatische Kandidaturprüfungsbefehl verwendet auch direkt nach dem Weltstart einen validen, ausreichend langen Idempotenzschlüssel.

## Geprüft

- `npm --prefix simulation run build` – TypeScript-Build.
- `npm --prefix simulation run test:social-growth` – gesonderte Entscheidung, freiwillige Begegnungsplanung, echte validierte Bewegung, negative Distanz-/Duplikatfälle, Erinnerung, SQLite-Neustart und vollständige Replayprüfung der kleinen Testwelt.
- `node --test dashboard/semantics.test.mjs` – richtige öffentliche Ereignisbeschreibung und Kategorie.
- Freier Seed-17-Regressionslauf bis Minute 960: Emil trifft Jonas wie in der vorherigen Referenz wieder bei **Minute 795**, nach der Korrektur der Gastgeber-/Peer-Routenreihenfolge. Der vorangegangene Versuch ohne diese Einschränkung hatte das Gastgebertreffen verpasst und wurde verworfen.

**Gemessener freier Seed-17-Lauf (neue isolierte Datenbank, bis Minute 3.840):**

- Jonas bleibt bis zu diesem Zeitpunkt Gründungsleitung; die nächste Wahl findet erst ab Minute 4.800 statt.
- Emil trifft Jonas weiterhin erstmals bei Minute **795** und zieht später freiwillig ein; bei Minute 3.840 wohnen **sieben** Bewohner in der Startgemeinschaft.
- Der Geräteschuppen ist bei Minute **2.068**, der Marktstand bei Minute **3.637** fertiggestellt. Die Welt hat bis Minute 3.840 **23.073** kanonische Journalereignisse. Der **SQLite-Kaltstart** bestätigte anschließend den gespeicherten Weltstand bis Version **23.073** (56,12 Sekunden auf dieser Prüfmaschine); ein gesondertes strenges Replay aller 23.073 Ereignisse wurde in diesem Lauf nicht ausgeführt.
- Tessa hat nach ihrem bestätigten Treffen mit Lea eine Kandidatur begonnen. Bei Minute 3.840 liegen **sechs Ja-Stimmen** vor; Emils Stimme ist noch offen. Die Kandidatur wurde nicht künstlich verändert.
- **In diesem freien Lauf gab es null `ExternalVisitorPeerMetV1`-Ereignisse.** Die technische Möglichkeit besteht, aber Besucherinnen verlassen nach dem Gastgebertreffen bisher bereits nach 15 Simulationsminuten den Hof. Bei langen Wegen reicht diese Zeit oft nicht für weitere echte Gespräche. Daher ist eine funktionierende autonome Gegenstimmenänderung und das zweite Wohnhaus **nicht nachgewiesen**. Für die nächste Runde muss ein freiwilliges, angemessen langes Besuchs-/Gesprächsfenster geprüft werden, ohne bestehende Gastgebertermine und historisches Replay zu beschädigen.

Die gezielte Testwelt beweist das technische Fundament und den Kaltstart. Der aktuelle Langlauf ist kein Beleg für ein bereits erfolgtes freies zweites Wohnhaus. Ein persönliches Gespräch *kann* einen schwachen Vertrauenswert verändern; das Modell ist weiterhin eine deterministische Regelentscheidung und kein spontanes LLM-Gespräch.

## Offen / nächste fachliche Abnahme

1. In einem freien P07-Lauf bestätigen, **wer wen tatsächlich trifft**, und bei jeder neuen Tessakandidatur die individuellen `directVisitIds` und zu diesem Zeitpunkt aktuelle `vote/threshold`-Werte beobachten. Fehlende Kontakte dürfen nicht per künstlichem Stimmeintrag ersetzt werden.
2. Nach Emil und Tessa weitere Begegnungen nur dann ermöglichen, wenn Wege, Termine und Bedürfnisse das erlauben. Bei ausbleibender Kandidatur unterscheiden: keine Einladung, Besuch ohne Treffen, Persönlichkeit der Beteiligten, beabsichtigte Ablehnung oder baulicher Bedarf.
3. Erst nach freiwillig begründetem Wohnbedarf das Wohnhaus mit regulären Bau- und Materialaktionen entstehen lassen; anschließend eigenständige Versorgung über mindestens einen Tag und Kontakte/Handel zwischen Haushalten belegen.
4. Danach SQLite-Kaltstart und getrennte strenge Journal-Replayprüfung im vollständigen freien Szenario. **50-%-Abnahme bleibt bis dahin offen.**

### Reproduktion (aus dem Projektverzeichnis)

```bash
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
npm --prefix simulation run test:social-growth
node --test dashboard/semantics.test.mjs
# Langer, isolierter Freilauf; keine normale Welt betroffen:
node simulation/scripts/verify-governance-freerun.mjs --minutes 3840 --chunk 240
# Zweiter Haushalt im unbeeinflussten P07-Wachstum:
npm --prefix simulation run test:cottage:p07
```

Tests niemals direkt gegen den persönlichen `simulation/data/world.sqlite`-Spielstand ausführen. Eine neu entstandene, isolierte Prüfdatenbank nach einem fachlichen Fehlschlag zur Analyse erhalten.
