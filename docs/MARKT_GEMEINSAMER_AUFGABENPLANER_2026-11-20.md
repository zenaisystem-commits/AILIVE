# P0 · Handel im gemeinsamen Aufgabenplaner

**Stand: 20. November 2026.** Fortsetzung des gelieferten Mac-P0-Pakets, keine zweite Spielwelt und keine Neufassung des Marktes. Für die Abnahme gilt weiterhin: ein selbstgewählter Kauf im normalen P07-Haushalt mit belegtem Weg, Geld-/Warenbewegung und anschließend identischem SQLite-Neustart sowie Journal-Replay.

## Beobachteter Engpass

Im isolierten P07-Lauf war der Marktstand fertig, wurde mit vier Äpfeln und später vier Broten beliefert und es gab zahlungsfähige Bewohner. Die Käufer waren häufig auf Wegen oder in Aufgaben gebunden. Die Marktregel vergab Schichten erst, nachdem der eigene Garten-/Arbeitsplaner bereits einen freien Bewohner auswählen konnte. Dadurch konkurrierten mindestens zwei unkoordinierte freiwillige Vergabestellen um dieselben Personen. Die früher dokumentierten Langläufe bis Minute 3200 erbrachten keinen Verkauf.

Der neue isolierte Vergleichslauf mit gemeinsamer Auswahl erreichte die Simulationsminute 2200 und zeigte dort weiterhin **keinen Verkauf**. Er wurde auf einer temporären, vom Nutzerstand getrennten SQLite-Welt ausgeführt. Der Lauf verwendet ausdrücklich autorisierte Test-Abstimmungen für die Marktbaustelle, aber keine künstliche Ware, kein Geld und keinen künstlichen Verkauf. Er beweist daher nur die geprüften Zwischenzustände, nicht die vollständige Abnahme. Nach der Diagnose wurde die Ausführungsreihenfolge im Minuten-Dispatcher noch fokussiert angepasst; dieser letzte Stand ist mit den Kurztests, nicht mit einem neuen 2200-Minuten-Langlauf geprüft.

## Änderungen

1. `resident-task-arbiter.mjs` berücksichtigt als dritte **freiwillige** Tätigkeit `MARKET`, neben Garten und bezahlter Arbeit. Die bereits existierenden Regeln für Pflichten, Körperpflege, Hunger und belegte Wege gelten unverändert. Es gibt keinen weiteren persistenten Aufgabenplaner.
2. `local-market-policy.mjs` bietet mit `rankMarketVolunteers` eine einzige, lesende Priorisierung an. Berücksichtigt werden eine realistische Kundenchance, tatsächliche Wege, persönliches Guthaben und die Persönlichkeit des Bewohners. Die bereits erforderlichen Bereitschafts- und Bedürfnisprüfungen bleiben bestehen.
3. Der Minuten-Dispatcher führt die gewählte freiwillige Marktaktion zeitnah nach der gemeinsamen Wahl aus. Alle kanonischen WorldStore-Prüfungen für Schichtbeginn, physische Ankunft und Kauf bleiben aktiv. Ein Verkäufer oder Kunde kann nicht durch den Planer herbeiteleportiert werden.
4. Das vorhandene `PERFORMANCE`-Sitzungslog enthält zusätzlich `optionalTaskSelections` (gezählte Entscheidungen: `MARKET`, `GARDEN`, `WORK`, `NONE`). Es werden dadurch weder zusätzliche Journaleinträge noch personenbezogene Inhalte erzeugt.

## Prüfung

- `node --test simulation/sandbox-web/local-market-policy.test.mjs simulation/sandbox-web/resident-task-arbiter.test.mjs simulation/sandbox-web/local-market.test.mjs tools/mac-live-start.test.mjs`: **20/20 bestanden**.
- Der erste Mac-Start erzeugte in einer isolierten Testkopie genau einen SQLite-Spielstand, der Browser-Webserver lieferte das Dashboard aus; der zweite Start setzte dieselbe Welt fort. Live-Diagnose und Geheimnis-Redaktion wurden geprüft.
- `npm --prefix simulation run build`: erfolgreich (kein TypeScript-Domainmodell geändert).
- `node tools/check-runtime-build.mjs`: Build-Fingerabdruck korrekt.
- Kein realer Nutzer-Spielstand verändert, kein bestehendes Journal migriert und keine KI-Credentials verwendet.

## Nicht als bestanden bewerten

- Kein durchgängiger autonomen Kauf im normalen Haushalt bestätigt, daher auch **kein** abschließender Kauf-Neustart-Replay.
- Kein vollständiger neuer 72h-Mehrseed-Test. Ein solcher wäre für diese kleine Änderung teuer und wäre nicht gleichbedeutend mit einem gelungenen Kauf.
- Die Zeitkosten großer SQLite-Journale beim vollständigen Kaltstart bleiben offen.

## Mac und nächster Fokus

`Starten.command` bleibt der Standardstart. Es erstellt nur beim ersten Start einen Spielstand; spätere Starts öffnen `simulation/data/world.sqlite` wieder. In `logs/session-….jsonl` lassen sich `PERFORMANCE.optionalTaskSelections`, `MARKET_CHANGED`, `SAMPLE` und `MARKET_SALES_CHANGED` vergleichen. Die Testdatenbanken und Logs sind **nicht** Teil des ZIP.

Der nächste sinnvolle Eingriff liegt bei **unterwegs befindlichen, aber nicht an einen Auftrag gebundenen Kaufinteressenten**. Die aktuelle Marktregel berücksichtigt nur gerade frei stehende Käufer. Eine mögliche Unterbrechung freiwilliger Erkundung müsste zuerst als echte, autorisierte Weltaktion mit begrenzten Voraussetzungen modelliert werden; Hunger-/Küchen-, Arbeits- und Pflegewege dürfen nicht unterbrochen werden. Nicht einfach die Hungergrenzen absenken oder einen Kauf künstlich auslösen.
