# DEV44 – Betriebs- und Datensicherheit
Stand: 25.11.2026. Basis: DEV43 Consolidation, aus dem ausgelieferten ZIP extrahiert.

## Änderungen
- Sicherung und Restore in temporären, privaten Verzeichnissen innerhalb desselben Dateisystems vorbereiten. Endgültiger Name erst nach vollständiger Prüfung; kein Überschreiben eines vorhandenen aktiven Spielstands über die unterstützten Startwege. Format 2 enthält SHA-256 für Datenbank, Schlüssel und Profil; Format 1 bleibt kompatibel. Hashing blockweise (1 MiB), zusätzlicher Kopienvergleich. Der alte Shell-Sicherungsbefehl verwendet die zentrale Betriebssperre über Starten.command.
- Betriebssperre: Verzeichnis- und Dateiidentität, individueller Besitzernachweis; keine rekursive Entfernung, bei Abweichung Warnung und manuelle Prüfung. Keine automatische Auflösung verwaister Sperren.
- Lokale Zugangsdaten: temporäre Datei vor Rename flushen, nichtblockierendes Öffnen mit NOFOLLOW. Keine Verschlüsselung hinzugefügt.
- Studio: unerwartete HTTP-Handler-Fehler werden als generische 500-Antwort abgefangen; keine internen Fehlerdetails an Browser. Fehlende statische Dateien vor dem Senden von HTTP 200 erkennen.
- Release-Packer: temporäre ZIP-Datei am Zielort, Integritätsprüfung, fsync, atomarer Austausch. Hardlinks im regulären Paketinhalt werden abgelehnt. Private Einstellungen und Weltstände bleiben ausgeschlossen.
- Versionsanzeige und Einstiegshilfe aktualisiert; keine Änderung der Bewohnerlogik.

## Ausgeführte Prüfungen
- `node --test --test-concurrency=2 tools/alpha-release-manager.test.mjs tools/alpha-local-settings.test.mjs`: 11/11 PASS.
- `node --test --test-concurrency=2 tools/alpha-launch.test.mjs tools/studio/menu-server.test.mjs tools/studio/project-management.test.mjs`: 11/11 PASS. Echter Start, Crash, Wiederanlauf, Sicherung, manipuliertes DB-Manifest und Schlüssel, Restore ohne Überschreiben, Studio-Betrieb, Labor und Sandbox.
- Nach Ergänzung zweier Gegenproben: `node --test --test-concurrency=2 --test-name-pattern='real alpha launch|real starter' tools/alpha-launch.test.mjs tools/studio/menu-server.test.mjs`: 2/2 PASS (Wiederholungen der vorherigen Tests, jetzt inkl. Format-1-Restore und fehlender CSS-Datei/HTTP 500).
- `python -m unittest tools.test_package_release`: 3/3 PASS (simulierter Integritätsfehler lässt vorheriges Release unverändert, Hardlink auf ausgeschlossene Datei wird abgelehnt, private Dateien fehlen im erzeugten Test-ZIP).
- Architektur: 336 Produktionsdateien, keine Grenzverletzung; Runtime-Fingerprint 127 Module; Projektvertrag PASS; gezielter Python-AST-Scan ohne Befund, keine CVE-Prüfung.
- Vergleich mit DEV43 Release-Manifest: 979 Dateien aus simulation/src, dist, adapters, sandbox-web, mind, memory, render, dashboard und web-preview unverändert; keine frühere Release-Datei entfernt.

## Grenzen und Betrieb
25 unterschiedliche gezielt ausgeführte Tests, zwei davon zusätzlich erneut ausgeführt. Kein neuer kompletter QUICK/FULL-Lauf. Keine externe CVE-Prüfung, echte Anbieter, Docker, visuelle Browser-Abnahme, mehrtägiger Test oder macOS-Abnahme. Keine echte Stromausfallprüfung; atomare Namenswechsel schützen gegen typische Prozessunterbrechungen, garantieren aber keine Datenträger-Dauerhaftigkeit. Harte Abbrüche können private `.pending-*`/`.restore-pending-*`-Verzeichnisse hinterlassen. Nicht automatisch entfernen. Die Betriebssperre ist eine kooperative Anwendungssperre, kein Schutz gegen manuelles Umbenennen durch andere Prozesse mit demselben Benutzer oder direkte interne Skriptaufrufe. Unterstützte Startwege verwenden; bei Sperrkonflikten erst Prozesse prüfen. Keine Backup-Zeitplanung, keine externe Kopie. Die Sicherung enthält private Welt-Daten und den Integritätsschlüssel, nicht die Studio-Forschungsakte oder API-Schlüssel. Diese getrennt privat sichern. Der Release-Packer schützt nicht gegen beliebige manuell umbenannte Kopien von Geheimnissen. Es wurde kein realer Nutzer-Spielstand gesichert oder verändert. Testwelten wurden separat erzeugt.
