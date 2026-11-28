# Alpha 0.1 DEV — A01, A03, A04, A07 (Teilabnahme)

Basis: AP06.9e Checkpoint-Replay, 25.11.2026. Keine TypeScript- oder Gameplay-Regeländerung; mitgelieferte Runtime unverändert. Linux x64, Node.js 22.16.0, SQLite 3.49.1. Das Release ist eine Entwicklervorschau, nicht die freigegebene Alpha.

## Umgesetzt

- `simulation/sandbox-web/alpha-home-profile.mjs`: gemeinsame fachliche Optionen für den regulären Alpha-Starter und `open-interests` im Prüfläufer. Separater Seed-17-Spielstand im Alpha-Verzeichnis. Lokales Profilmanifest wird streng verglichen; dies ist ein Startvertrag, kein kryptografischer Beweis sämtlicher Host-Optionen. Kanonischer Seed und signierte SQLite-Checkpoints werden weiterhin separat geprüft.
- `Alpha_Starten.command` prüft Architektur, Runtime und Strategie; keine .env.local wird geladen, kein externer Mind-Dienst gestartet. Legacy-Einstieg unverändert. Alpha kann nicht mit `--radium` kombiniert werden. Ein fremdes DB-Ziel ist nicht erlaubt. Kein automatisches Löschen oder Ersetzen unvollständiger Welten.
- `Alpha_Sichern.command` und `simulation/scripts/alpha-save-admin.mjs`: Offline-Host mit vorhandener exklusiver Writer-Sperre, SQLite-Backup, gesicherter privater Schlüssel, Digest und strikter Replay-Proof einer separaten Kopie; Wiederherstellung nur auf einen noch nicht existierenden Alpha-Ordner. Kein HTTP-Schreibzugriff auf Backups. Der Schlüssel muss zusammen mit dem Spielstand privat bleiben.
- Authentisierter Einzelbewohner-Inspektor `/api/alpha/resident`: Energie, bestätigte Erinnerungen, vier Interessenprojektionen und eigene Praxisbelege; keine neue globale private Projektion. UI-Abruf bewusst auf Klick; Zeitstand sichtbar, Auswahlwechsel invalidiert alte Antwort. Lokaler Mac-Start über Tokenfragment mit Entfernung aus der Adresszeile; tatsächlicher Browserpfad noch nicht abgenommen.
- `Alpha_Diagnose.command`: Startvoraussetzungen, Architektur/Fingerprint/Strategie ohne Öffnen eines Spielstands. README_ALPHA.md mit Start, Fortsetzen und Sicherung.
- Historischer Sprite-Test erwartete 96 statt der katalogisierten 128 Pixel/Kachel (Generator und Dokumentation bestätigen 128); Test prüft jetzt den tatsächlichen Katalogparameter, keine Grafikdatei geändert. Vorher 11/12, nach Korrektur 12/12 (Clock, Semantik, Sprites).

## Geprüft

- 3/3 neue Tests, darunter echter Launcher-Subprozess, sechs Bewohner, deaktivierte externe Mind-KI trotz Test-Umgebungsvariable, geschützter Inspektor, Pause und Vorschub per HTTP, exklusiver Writer, SIGKILL nach bestätigten Transaktionen, erneute vollständige Verifikation, Legacy-Start abgewiesen, konsistentes Backup und Restore, bestehendes Ziel abgewiesen, beschädigtes Manifest abgewiesen. Kein Test eines Abbruchs mitten in einer aktiven SQLite-Transaktion.
- 9 Architektur-, Zuständigkeits-, Strategie-, Lern- und Build-Gates bestanden; 127 unveränderte Runtime-Module.
- 12/12 UI-nahe HTTP-, Semantik- und Sprite-Vertragstests. Kein Browser-E2E-PASS: installierter Chromium blockiert den lokalen Seitenaufruf mit `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Keine Umgehung vorgenommen.
- Drei freie Sechs-Stunden-Läufe mit dem gemeinsamen Profil, Seeds 17/41/73: 8.052 Journalereignisse, alle strikt verifiziert und nach Kaltstart reproduziert. 0 Praxisabschlüsse in diesen Zeitfenstern, 1 bestätigte freiwillige Begegnung (Jonas/Lea, Seed 17). Freie Interessen: Seed 17 Jonas Lebensmittellagerung +4, Nora +2; Seed 41 Nora Handwerk +2; Seed 73 Jonas Hof +2, Nora Handwerk +2. Eine Ruheabsicht in Seed 73 war bei Messende noch offen.

## Freigabeblocker

- Sarahs historische Ruhefehler noch nicht behoben. Ein möglicher Untersuchungsansatz ist die Differenz zwischen minutenweise beobachteter Erholungsdauer und bedarfsgesteuertem Energie-Aktualisierungstakt; ohne kausalen Nachweis keine Regeländerung. Weitere 24/72-Stunden-Läufe pro Seed und Nachweis des freien vollständigen Lernkreislaufs im endgültigen Profil.
- A04/A05: tatsächliche Browser-Interaktion, Inspektor/Beziehungen/Chronik, schlanke Spielansicht und Grafikfluss noch praktisch prüfen. A06: Mac-Kompatibilität, 60 Minuten Dauerbetrieb und Performanceziele offen. A07: FULL und 72h-Multiseed offen. A08: Release-Freigabe nicht erfolgt.
- Der TypeScript-Lockfile-Build 5.9.3 ist offen (vorherige Runtime mit 5.8.3 erstellt). Keine TS-Änderung in dieser Lieferung.

## QUICK-Abnahme

Vollständiges QUICK-Profil: PASS, 47/47 Prüfschritte, 478/478 gemeldete Tests, 214,798 Sekunden. Rohbericht: `docs/verification/alpha-01-dev/quick.json`. FULL und zusammenhängende 72h-Läufe sind weiterhin offen.

Nach QUICK wurde die Node-Anforderung der Alpha auf 22.16 angehoben, da SQLite-Backup erst dort verfügbar ist. Der normale Writer importiert das Backup-Feature optional, damit ältere unterstützte Legacy-Versionen nicht schon am Import scheitern. Die drei neuen Profil-/Launcher-/Backup-Tests wurden auf dem finalen Stand erneut bestanden; Architektur und Startdiagnose ebenfalls. QUICK wurde nach dieser kleinen Kompatibilitätskorrektur nicht nochmals komplett ausgeführt.

## Vollständiger Tageslauf

Seed 17, gemeinsames Alpha-Profil: 1.440 Minuten abgeschlossen, getrennte strikte Prüfung und Kaltstart bestanden (`OBSERVED`, 8.508 Journalereignisse). Keine Praxisproduktion in diesem Lauf; keine erzwungene Entwicklung. Jonas und Nora zeigen jeweils einen Interessen-Einfluss von +3 auf Lebensmittellagerung. Bericht: `docs/verification/alpha-01-dev/seed-17-1440min.json`. Simulationslauf und Audit wurden mit dem Stand vor der finalen Backup-Import-Kompatibilitätskorrektur gestartet. Die anderen beiden Tagesläufe und 72h-Läufe bleiben offen.
