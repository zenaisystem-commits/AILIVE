# Alpha 0.1 DEV.10 – Start- und Beobachtungsabnahme (25.11.2026)

**Status: lauffähige Entwickler-Alpha auf Linux nachgewiesen; formale Freigabe PARTIAL.** Keine Änderung der Simulationsregeln, UI, SQLite, TypeScript-Runtime oder des normalen Starts. Basis DEV.9. Die vorherigen Tages- und FULL-Belege gelten als historische Nachweise derselben Engine, nicht als neue vollständige Freigabe.

## Änderungen
- Offline-Bericht stuft falsche Start-/Endreihenfolge, doppelte Start-/Endereignisse, Daten nach dem Ende, unbekannte Ereignisarten, fehlende Teilnummern, rückläufige Weltversion und nicht zum letzten Sample passenden Abschluss als PARTIAL_OR_ERROR ein. Kein kryptographischer Beweis für den Journalinhalt.
- `Alpha_Auswerten.command` erzeugt nach dem Beenden private JSON-Berichte aller vorhandenen Beobachtungssitzungen in einem neuen Ordner unter `logs/alpha-reports/export-*`. Pro Sitzung ein Bericht, zusätzlich `index.json`. Kein Überschreiben, keine Weltzugriffe. Teilberichte bleiben sichtbar; Exit 2 bei mindestens einem nicht sauber geschlossenen Lauf. Exit 1 ohne Beobachtung oder bei Exportfehler. Historische fehlerhafte Aufzeichnungen werden nicht nachträglich repariert.
- Diagnose zeigt DEV.10. Keine neue Engine oder automatische Eingriffe in den freien Lauf.

## Neu ausgeführte Prüfungen
| Prüfung | Ergebnis |
|---|---|
| Startdiagnose auf Linux x86_64 / Node 22.16.0 / SQLite 3.49.1 | PASS, 302 Produktionsdateien, 29 erlaubte Kanten, 127 Runtime-Module |
| Start-/Beobachtungs-/Wächtertests vor Offline-Änderung | 11/11 PASS, inkl. echtem SIGKILL, Neustart, Backup/Restore und SIGSTOP-Wächtertest |
| Aktualisierte Offline-Auswertung inkl. Export | 5/5 PASS (enthält drei erneut ausgeführte Basistests) |
| Echte .command-Kette in isolierter Kopie nach Änderungen | PASS: autonom 480→533, drei Samples, CLOSED, geprüfte Sicherung |
| Browser-Smoke mit installiertem Chromium | NOT_PASSED: BROWSER_LOCAL_ACCESS_BLOCKED |

Rohberichte: `docs/verification/alpha-dev10/`. Nicht additiv als 16 unabhängige Tests zählen. Kein neuer FULL- oder QUICK-Gesamtlauf. Node/SQLite-Start auf Mac und Browserbedienung nicht bestätigt. Locked TypeScript 5.9.3 nicht verfügbar; mitgelieferte unveränderte Runtime besteht Fingerabdruck, kein neuer Build in diesem Durchgang.

## Neuer Langzeitcheckpoint
Der DEV.9-Bericht nennt einen separaten 1800-Minuten-Checkpoint. Dieses Archiv war nicht Bestandteil der Eingabe. Daher neuer Seed 17 von null, unverändertes `open-interests`-Profil, Ziel 4320 Minuten. Zwei Abschnitte à 360 Minuten abgeschlossen; zweiter Abschnitt hat beim Öffnen die bestehende Datenbank, Frame und Activity-Audit geprüft. Stand: 720/4320 Minuten, Weltminute 1200, Weltversion 5060. Datenbankdigest `a2650fb821d661a6aff11a32e2f8e96f25e758b28fe9f10db70c756234747e6a` bestätigt. Der getrennte Export `AI_Living_World_DEV10_Seed17_12h_Checkpoint.zip` enthält ausschließlich geschlossene Datenbank und Marker, keine Lock-/WAL-Dateien. ZIP-Integrität PASS; Export nicht erneut geöffnet. Keine vollständige strikte Replay-Abnahme dieses neuen Laufs. Vorherige 30h nicht überschrieben und nicht als eigener neuer Beleg beansprucht.

Fortsetzung wie DEV.9: in ein leeres Verzeichnis direkt unter Node `os.tmpdir()` entpacken, Basisname `alw-free-practice-...`, unveränderte Runtime und Node 22.16.0 verwenden. `node simulation/scripts/verify-free-practice.mjs --resume-dir <vollständiger Pfad> --segment-minutes 360`. Nach 4320 Minuten separat mit `--audit-dir` prüfen. Niemals als Live-Spielstand verwenden.

## Offen
Mac-Dauerbetrieb, Browser-E2E, FULL-Rest, reproduzierbarer Locked-Compiler-Build, 72h × drei Seeds und freie praktische Lern-/Kompetenzkette. Die ältere DEV.9-FULL-Teilabnahme (54/72 Schritte, 670 gemeldete bestandene Tests) ist unverändert historisch. Kein Nachweis dauerhafter Versorgung oder selbständigen Stadtwachstums. Für den ersten praktischen Lauf siehe `README_ALPHA.md` und `docs/ALPHA_MAC_ABNAHME.md`.
