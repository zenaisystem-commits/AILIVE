# Alpha 0.1 DEV.2 – Beobachtung und weitere Tagesabnahme (Teilstand)

Basis: Alpha 0.1 DEV. Keine Änderung an kanonischen Weltregeln, TypeScript oder kompilierten Modulen. Startprofil ALPHA_HOME_V1 unverändert.

## Umsetzung
- Authentisierter, personenbezogener `/api/alpha/resident` um Aktivitätsprojektion, laufenden Intent, letzte 12 eigene Intent-Ausgänge, letzte 12 eigene Kontakte und gerichtete Beziehungen erweitert. Kein neuer Schreibport. Keine fremden privaten Erinnerungen. Kontaktstatus und persönliche Beziehungsperspektive sind getrennt; keine Aussagen über tatsächliche Gefühle oder Dialoginhalte.
- Dashboard unterscheidet aktuellen Zustand (einschließlich unklaren Wartens), Absicht und bestätigte Abschlüsse. Bestehende manuelle Aktualisierung und Schutz vor veralteten Antworten bleiben unverändert. Technische Begründungscodes können weiterhin angezeigt werden.
- Kein neues Renderverfahren und keine neue Gameplay-Regel.

## Prüfungen
- 13/13 Clock-, Semantik- und Sprite-Tests PASS (`verification/alpha-01-dev2/ui-tests.txt`).
- 1/1 realer Launcher-Integrationstest PASS: zwei personenbezogene Inspector-Abfragen, Authentisierung, 6 Bewohner, Pause/Vorschub, exklusiver Writer, SIGKILL nach bestätigten Transaktionen, Neustart, Legacy-Ablehnung, Backup und Restore. (`verification/alpha-01-dev2/launcher-tests.txt`).
- 9 Gates PASS (Architektur, Runtime, Projektvertrag, Dispatcher, Scoped Authority, Decision Ports, Operational Ports, Learning, Strategy). 127 Runtime-Module unverändert.
- Zwei direkte 24h-Läufe (41,73) wurden von der Ausführungsumgebung abgebrochen. Seed 41 anschließend im aktualisierten Stand in zwei Abschnitten à 360 Minuten bis 720 Minuten gesichert. Dritter Abschnitt am Zeitlimit abgebrochen. SHA-256 des letzten gültigen Datenbankabbilds entspricht dem gespeicherten Digest. Kein vollständiger Tages-Replay-/Kaltstartnachweis; Status PARTIAL. Die isolierte Testdatenbank ist nicht Teil des Release-Pakets.

## Offen
Historisches QUICK 478/478 aus DEV, nicht auf DEV.2 erneut vollständig ausgeführt. FULL, 24h-Läufe 41/73, 72h×3, tatsächliches Browser-E2E und Mac-Abnahme offen. Die frühere Chromium-Blockade bleibt unaufgelöst; kein neuer Browsertest. Die kanonische Ruhelogik wurde nicht verändert: die früheren Fälle sind bestätigt, der Zusammenhang mit diskreten Energie-Aktualisierungen aber nicht kausal nachgewiesen. Ein Test des Abbruchs mitten in einer SQLite-Transaktion und ein robuster Wiederanlauf nach abruptem Abschnittsabbruch (verbliebene Sperre) bleiben offen. Lockfile-Compiler 5.9.3 weiterhin nicht reproduziert. DEV.2 ist keine Alpha-Freigabe.
