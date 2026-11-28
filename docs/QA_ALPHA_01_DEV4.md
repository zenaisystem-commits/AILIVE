# Alpha 0.1 DEV.4 – Unabhängiger Beobachtungswächter (25.11.2026)

Basis DEV.3; formale Freigabe PARTIAL. Der normale Alpha-Starter und ALPHA_HOME_V1 bleiben unverändert. Keine neuen kanonischen Regeln, keine TypeScript- oder Runtime-Änderung.

## Umsetzung
- `Alpha_Beobachten.command` startet über `Alpha_Starten.command --observe` den externen Wächter. IPC enthält nur Phase, beobachtete Minute/Version und beim Start den Beobachtungsordner. Lebenszeichen folgen auf synchronisierte Stichproben. Wächterprotokoll separat, keine Welt-Schreibschnittstelle, kein automatischer Neustart.
- Getrennte Start-, Herzschlag-, Fortschritts- und Abschlussfristen. Bei echtem Timeout SIGTERM, falls nötig SIGKILL; Bedienerstop erhält längere Abschlussfrist. Pause des Wächters selbst wird gesondert behandelt. Fristen sind heuristisch; keine Garantie bei Rechnerfreeze, Stromausfall, disk failure oder Kill des Wächterprozesses.
- Offline-Report: minimale/maximale Kühlschrank-Gesamtbestände, leere Stichproben, einzelne Lebensmittel, Wasser. `PANTRY_EMPTY` prüft im aktiven Server `life.fridge.stock[food]`, nicht die Summe. Stichproben sind keine lückenlose Versorgungsbilanz.

## Tests
- 10/10 gezielte Tests PASS (3 reale Launcher-Integrationstests, 2 Beobachtungs-/Reporttests, 5 Wächtertests), Node 22.16.0 Linux. Rohbericht `QA_ALPHA_DEV4_TESTS.txt`.
- Echter Alpha-Prozess im Test mittels SIGSTOP eingefroren, verkürzte Testfristen (7,5 s Herzschlag / 250 ms Eskalation). Wächter beendet mit SIGKILL, Exit 1 und HEARTBEAT_TIMEOUT. Neustart erhält mindestens den vor dem Freeze bestätigten Weltstand und strikte Verifikation erfolgreich. Kein Nachweis, dass noch nicht bestätigte Transaktionen erhalten bleiben.
- Normaler überwachte Lauf: Start, abgewiesene HTTP-Schreibzugriffe, geordneter Stop, Wiederherstellung und A/B-Referenz mit identischem Proof PASS. Manipulations-/Backup- und Restore-Tests ebenfalls PASS.
- 9/9 Architektur-/Vertragsgates PASS, Runtime-Fingerprint 127 Module unverändert. Rohbericht `QA_ALPHA_DEV4_GATES.txt`.

## Offen
QUICK/FULL auf DEV.4, tatsächlicher Browser/Mac-Dauerbetrieb, 24/72h-Mehrseed, Erholungsursache, Lockfile-Compiler, Disk-I/O-Fehlerinjektion und Langzeitvalidierung der Wächterfristen. Keine automatische Reparatur, kein Ersatz für Backups. Der Wächter kann einen vollständig eingefrorenen Rechner nicht überwachen.

## Zusätzlicher freier realer Beobachtungslauf
- Originalstarter `bash Alpha_Beobachten.command`, frischer Spielstand, 100 ms Takt, 65 reale Sekunden nach Bereitschaft bis zum bewusst ausgelösten Stopp. Minute 480→1111 (631 Minuten), Version 10→4419 (4409 neue Ereignisse); geordneter Exit 0, Wächter END clean. 14 Stichproben, keine ungültigen Zeilen/Sequenzlücken. Der letzte Wächter-Heartbeat lag erwartungsgemäß vor der finalen Stichprobe.
- Kühlschrank insgesamt 2–8 Stück, 0 leere Stichproben, Brot 0–4 (5 von 14 Stichproben leer), Äpfel 2–4; Wasserbestand 104–140. Zwei beobachtete PANTRY_EMPTY-Absichten (beide Brot, Lea und Tim), kein Beweis lückenloser Verfügbarkeit zwischen Stichproben. Keine fachliche Änderung. 21 bestätigte Absichten am Ende, 27 registrierte, 2 invalidierte; initialer Ledger noch nicht vorhanden. Peak RSS Stichprobe 129277952 Byte.
- Offline-Backup mit vollständiger strikter Verifikation auf unabhängiger Kopie PASS; 4419 Ereignisse und Version 4419, Proof in `QA_ALPHA_DEV4_FREILAUF_PROOF.json`. Bericht `QA_ALPHA_DEV4_FREILAUF.json`. Abschließende Ergänzung der Lebensmittelart im Report separat 2/2 erneut PASS (nicht zusätzlich zu 10 zählen). Kein echter mehrtägiger Dauertest und keine Testdatenbank, Schlüssel oder Laufzeitlogs im Paket.
