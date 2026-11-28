# Verifikation des ersten echten Spielstarts

**Datum:** 20. November 2026 · **Umgebung:** Linux x86_64 mit Node.js 22.16, nicht macOS.

## Tatsächlich geprüft

- `node tools/check-runtime-build.mjs` → OK, 110 kompilierte Kernmodule und passender Fingerabdruck.
- `npm --prefix simulation run test:local-market:smoke` → 3/3 PASS (Kaufgelegenheit und tatsächliche Thekennavigation).
- `node --test dashboard/semantics.test.mjs simulation/sandbox-web/p07-firststart.test.mjs tools/mac-live-start.test.mjs` → 8/8 PASS.
- Der Mac-Ein-Klick-Starter wurde in einer isolierten vollständigen Distributionskopie gestartet (Linux/Bash). Die Standarddatenbank war zunächst nicht vorhanden. Der Starter erzeugte die P07-Welt; `/api/state`, das HTML und das Dashboard-JavaScript wurden vom **laufenden Server** geliefert. Die Simulationsminute stieg durch den **automatischen Takt**.
- Nach `SIGINT` enthielt die Datei `logs/session-*.jsonl` die Start-, Zustands- und Shutdown-Einträge, nicht aber den Test-Operator-Token. Nach erneutem Ein-Klick-Start wurde **dieselbe** SQLite-Welt mit fortgeschrittener Minute und gleicher Welt-ID wieder geöffnet; das zweite Log wurde getrennt angelegt.
- Der bestehende P07-Starttest weist zusätzlich nach, dass ein `--create-p07` an einer existierenden Datenbank bytegleich abgewiesen wird, und dass die Schreibsperre nach beendetem Prozess freikommt.

## Codeänderungen

- `Starten.command`: Erststart oder Resume automatisch (aber nur am Standardpfad ohne vorhandene Welt). Version/Fingerprint vor Start geprüft. Vorhandene Daten werden niemals durch die Starterentscheidung gelöscht.
- `launcher.mjs`: Live-Diagnose starten, zyklisch lesen, vor Datenbank-Schließung abschließende Zustandsprobe und kontrolliert beenden.
- `simulation/sandbox-web/server.mjs`: lesender Clock-Status für Diagnose; keine Änderung am Takt oder den Entscheidungen.
- `tools/live-diagnostics.mjs`: JSONL, sparsame öffentliche Eventauswahl, Fehler/Warnungen, Token-Redaktion, 3MB-Limit, Stallhinweis.
- `Diagnose_Anzeigen.command`: jüngstes Protokoll lesbar machen.
- `tools/mac-live-start.test.mjs`: isolierter tatsächlich laufender Ein-Klick-Start mit HTTP-, Persistenz- und Log-Prüfung.

## Bewusst nicht behauptet

- Kein getesteter Finder-Doppelklick und kein Grafikrundgang in macOS Chrome oder Safari.
- Kein bestätigter normaler Haushaltskauf samt SQLite-Kaltstart und vollständigem Journal-Replay; unverändert P0 offen.
- Kein bestätigter externer Gemini-Providerzugriff; alle dynamischen Linux-Starttests liefen ohne Zugangsschlüssel.
- Kein vollständiger mehrtägiger Live-Lauf oder Last-/Leistungsnachweis auf dem tatsächlichen Mac.
