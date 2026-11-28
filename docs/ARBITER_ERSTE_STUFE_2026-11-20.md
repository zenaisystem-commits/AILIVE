# Entwicklungsabschnitt: Gemeinsame Aufgaben-Priorität (20.11.2026)

## Warum

Der Host vergab bezahlte Arbeit bislang vor Gartenarbeit und hatte andere
Bedarfsschwellen als die Garten- und Mind-Policies. Ein Bewohner konnte eine
freiwillige Aufgabe annehmen, obwohl er kurz darauf dringend essen musste.
Das führte insbesondere bei längeren Wegen zu unnötig unterbrochenen Aufträgen.

## Umgesetzt

- `simulation/sandbox-web/resident-task-arbiter.mjs` ist eine **lesende,
  deterministische Zulassungs- und Prioritätsschicht** für NEUE bezahlte
  Arbeiten und Gartenaufträge. Kandidaten werden nach tatsächlicher
  Erreichbarkeit und Bedarf bewertet; der Host lässt höchstens **einen neuen
  optionalen Auftrag pro Simulationsminute** zu.
- Dringender Hunger ab 78 und dringender Toilettenbedarf ab 85 oder starke
  Hygienenot unter 44 sperren **neue** optionale Aufträge. Die Toilettenregel
  fordert bereits ab 73 proaktiv Unterstützung an; das wird nicht zu einem
  pauschalen Arbeitsverbot gemacht.
- Garten und bezahlte Arbeit konkurrieren nicht mehr nur nach ihrer Position
  in `server.mjs`: reife Ernte ist wichtiger als Aussaat, stark knappe
  Haushaltsmittel erhöhen den Wert bezahlter Arbeit. Persönlichkeit dient
  als begrenzter Gleichstands-/Gewichtungsfaktor.
- Die vorhandenen Domänen revalidieren jede Entscheidung bei ihrer kanonischen
  Ausführung. Bereits begonnene Aufgaben behalten die bisherigen
  Fortsetzungs-, Abbruch- und Ressourcenregeln. Der Arbiter erzeugt weder
  Ressourcen noch Journalerfolge und speichert keinen zweiten Planerzustand.
- Mind-Wünsche sind weiterhin nur Vorschläge; die gemeinsame
  Bedarfsschranke gilt auch für freiwillige Mind-Optionen.

## Gezielte Prüfungen

- 4/4 neue Arbiter-Tests bestanden (Bedarf, Mind-Veto, Haushaltsknappheit,
  reale Garten-Zuweisung per HTTP).
- `livelihood.test.mjs`: 3/3 bestanden. Der bestehende Integrationstest
  musste ein **längeres, aber begrenztes Wiederaufnahmefenster** erhalten:
  Ein Bewohner darf zuerst Nahrung und dringende Bedürfnisse erledigen, bevor
  er einen weiteren optionalen Auftrag annimmt. Die Bezahlung ist weiterhin
  an 25 wirklich bestätigte Arbeitsminuten gebunden.
- `garden.test.mjs` und `intent-ledger.test.mjs`: zusammen 7/7 bestanden.
- `cognition.test.mjs` und `garden-need-priority.test.mjs`: 6/6 bestanden,
  darunter Seed 73 mit tatsächlicher Mahlzeit.
- **Keine komplette Testsuite und kein 72h-Langlauf** in diesem Abschnitt.

## Offene Punkte

Dies ist bewusst **kein vollständiger globaler Arbiter**: Wasser, Bad,
Haushalt, Ruhe und soziale Anliegen führen ihre bestehenden Policies fort.
Die Entscheidung selbst hat noch kein eigenes journalisiertes
`DecisionArbitrated`-Ereignis; der Nachweis bleibt derzeit die validierte
Zuweisung. Vor einer kompletten Umstellung sind ein kanonischer Entschei-
dungseintrag, Hysterese und das Zusammenführen bestehender Kandidatengeneratoren
zu prüfen. Eine semantische Version des Host-Verhaltens fehlt noch;
bestehende Journale werden nicht migriert, ihre zukünftigen Entscheidungen
können nach einem Runtime-Wechsel jedoch anders ausfallen.

Die externe KI und eine mehrtägige Versorgung wurden hier **nicht** getestet.
