# Alpha 0.1 DEV.11 – unbegrenzter Forschungsdurchlauf (25.11.2026)

**Status: lauffähige Linux-geprüfte Beobachtungs-Alpha; formale Freigabe PARTIAL.** Basis DEV.10, keine Änderungen an Weltregeln, Browseroberfläche, TypeScript-Runtime, SQLite-Implementierung oder regulärem Spielstart. Das Ziel ist ein unassistierter Lauf ohne Zeitlimit, nicht die Garantie einer funktionierenden Gesellschaft.

## Änderungen
- `Alpha_Beobachten.command` nutzt weiterhin dieselbe persistente Welt, feste lokale Alpha-Konfiguration und unabhängigen Wächter. Keine Eingriffe, keine automatische Korrektur/Neustarts.
- Wächter prüft freien Speicherplatz auf Log-/Datenpartition vor Start und alle 30s. Warnung bei 1 GiB, Schutzstopp bei 256 MiB; kein Löschen. Bei nicht vorhandener Datenpartition wird der Projektpfad geprüft. Keine Garantie bei abruptem Speicherverlust; die Schwellen sind konservative Betriebsentscheidungen.
- Atomar ersetzter privater `status.json` im individuellen Wächterordner, mit letztem Lebenszeichen, Weltminute, Version, freiem Speicher und Endgrund. Er ist nicht kanonisch; nach abruptem Prozessabbruch kann er veralten.
- `abschluss.json` fasst nach Prozessende getrennt Wächterbefund und Stichprobenbericht zusammen. Der Wächter muss noch schreiben können. Fehlende Bereitschaft bzw. Shutdown-Handschlag trotz Exit 0 ist ein Fehler; unvollständige Beobachtungsdaten werden nicht als Erfolg gewertet. Kein neuer Versuch, keine automatische Wiederherstellung. `Alpha_Auswerten.command` bleibt Offline-Fallback.
- Energie/Hunger/Ruhe/Tempo-Warnungen werden zusätzlich im Terminal angezeigt. Neue Warnungen für leeren Lebensmittel- und Wasservorrat (je beobachtetem Wechsel, kein fachlicher Schutzstopp). Keine Intervention. Die bestehende SQLite-Ereignishistorie ist kanonisch; Stichproben können Ereignisse übersehen.
- `START_HIER_ALPHA.txt` mit einem eindeutigen Einstieg. Paketwerkzeug behandelt nun auch Alpha_Auswerten.command als ausführbar.

## Neu ausgeführte Prüfungen
| Prüfung | Ergebnis |
|---|---|
| Startdiagnose | PASS: Node 22.16.0, SQLite 3.49.1, 302 Produktionsdateien, 127 Runtime-Module, Strategie- und Projektvertrag |
| Beobachtung, Offline-Berichte, Wächter | 14/14 PASS, inkl. kritischer Speicherplatz vor und während Lauf (injizierte Messwerte), Hänger, Zeitstillstand, unerwartetem Exit 0 |
| Integration (endgültige Änderungen) | 3/3 PASS: tatsächlicher Start, sechs Bewohner, HTTP-Schreibsperre, autonome Zeitfortschreibung, deterministischer Kurzlauf-Replay, SIGKILL, Wiederanlauf, Sicherung/Wiederherstellung; SIGSTOP, automatischer Fehlerbericht und erneutes Öffnen mit Integritätsprüfung |
| Praktischer .command-Lauf (Zwischenstand DEV.11 vor letzter Shutdown-Härtung) | PASS: Weltminute 480→628, 148 Minuten, 5 Stichproben, 0 Warnungen, automatischer Bericht CLOSED, bewusst beendet. Kein natürlicher Endpunkt nachgewiesen. |

Rohbelege: `docs/verification/alpha-dev11/`. Browser-E2E aus DEV.10 war durch lokalen Administratorzugriff blockiert und wurde hier nicht wiederholt; macOS-Dauerbetrieb nicht geprüft. Kein neuer vollständiger Regressionstest oder TypeScript-Neubau. Die live injizierten Wächtertests verwenden verkürzte Fristen; reale Mac-Schwellen nicht validiert.

## Separater Langzeittest

Der separate Seed-17-Lauf aus DEV.10 wurde zweimal je 360 Minuten fortgesetzt. 1440/4320 Minuten (24/72h), Weltminute 1920, Weltversion 8982. Geschlossener Checkpoint und Datenbankdigest geprüft, ZIP-Integrität PASS. Kein abschließender strikter Replay dieses 72h-Laufs, keine Freigabe. Der Checkpoint ist separat; er ist nicht der Spielstand der ausgelieferten Alpha. Fortsetzung wie DEV.10.
