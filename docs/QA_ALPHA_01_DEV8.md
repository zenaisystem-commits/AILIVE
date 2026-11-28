# Alpha 0.1 DEV.8 – Abnahme und Lebensansicht (25.11.2026)

Basis DEV.7. Formale Freigabe PARTIAL. Keine Änderung an Host-Entscheidungsregeln, Weltprofil, TypeScript, Runtime oder SQLite. Die Standard-Alpha-Ansicht blendet Stadtatelier, Bauverwaltung, Einrichtungs- und Zuzugsverwaltung sowie ausgewählte manuelle Aktionen aus. Der Schalter „Entwickleransicht“ stellt diese Elemente wieder dar. Beobachtungsmodus zeigt die serverseitige Schreibsperre ausdrücklich an. Keine neuen Rechte durch Sichtbarkeit. Legacy bleibt unverändert. Das ist eine gezielte UI-Reduktion, keine visuelle Neugestaltung.

## Aktuelle Tests
- QUICK 49/49 Schritte, 493/493 gemeldete Tests, 275,845 s, PASS (`docs/verification/alpha-dev8/quick.json`). Start-/Crash-/Backup-/Watchdog-Integration 3/3 darin enthalten. QUICK startete vor den UI-Änderungen; Engine, Testplan und Runtime sind byteidentisch mit DEV.7. Die UI separat getestet.
- UI-nahe Semantik-, Uhr- und Sprite-Tests 14/14; Lebensmittelpriorität 5/5; ausgewählte FULL-Teilprüfungen (Runtime, initiale Welt, Aufgabenunterbrechung) 46/46. Teilweise Überschneidungen mit QUICK, nicht addieren. Keine vollständige FULL-Ausführung.
- Startdiagnose Linux x64 Node 22.16.0 SQLite 3.49.1 PASS. Keine macOS-Abnahme.
- Wiederverwendbarer optionaler Browser-Test `tools/alpha-browser-smoke.py` startet eine isolierte Alpha-Kopie; er wurde ausgeführt, Chromium blockiert lokale URL (`BROWSER_LOCAL_ACCESS_BLOCKED`). Keine E2E-Freigabe. Kein Browser-Zugriff auf echte Spielstände. Optionale Python-Playwright-Umgebung nur für Entwickler.
- Praktische Zielhardware-Abnahme: `docs/ALPHA_MAC_ABNAHME.md`. Reproduzierbarer Build mit 5.9.3 nicht erneut ausgeführt; bestehende Runtime unverändert.

## Freier Tageslauf Seed 41
Vier getrennte 360-Minuten-Abschnitte im gemeinsamen Testprofil open-interests; insgesamt 1440 Minuten (480–1920). Keine manuelle Figursteuerung, kein injizierter Zustand. Seed 41 ist eine freie Testvariation der gemeinsamen Regeln; der tatsächliche Alpha-Starter verwendet Seed 17. Vollständiger Tageslauf simuliert und separat streng verifiziert, zweiter Replay nach Kaltstart identisch. Die Berichte im Unterordner dokumentieren jeden Abschnitt. Kein Nachweis eines Mehrtage- oder unendlichen Dauerlaufs.

- 8.759 Journalereignisse insgesamt, Proof: `cb308b69c993866ded4103f601e11d5658e4a67c33c7f52798cebda1d9349c70`. Zwei bestätigte Ruhephasen (Sarah 65→69, Tim 55→59), drei bestätigte soziale Kontakte; eine weitere Absicht beim Ende aktiv. 3 bestätigte STUDY-Ergebnisse; Nora: je +2 bei Vorrat, Lesen, Umgebung. Keine Werkstattproduktion in diesem Seed.
- Gemeinsamer Vorrat bei Minute 960 (Tag 1 16:00) in einer Stundenstichprobe 0 Brot/0 Äpfel; zum Ende 6 Brot/4 Äpfel. Kein Beweis für lückenlose Versorgung. Maximaler stichprobenbasierter Hunger 85 (Nora).
- 8640 Personenminuten: TRAVEL 4696 (54,35 %), WAIT_UNKNOWN 1291 (14,94 %), REST_WINDOW + DAY_RECOVERY 1803 (20,87 %), SOCIAL_COMMITMENT 210 (2,43 %). Klassifikation je Minutenende; kein Beweis für unnötige Wege.
- Beleg `docs/verification/alpha-dev8/seed41-24h-verified.json`. Kein technischer Stillstand; Lauf wurde an der vorgesehenen Grenze beendet.

Offen: vollständige FULL-Regression, aktueller 24h-Abgleich Seeds 17/73, 72h × 3, echte Browser- und Mac-Abnahme, Dauerlauf und reproduzierbarer Locked-Compiler-Build. Keine Freigabe als finale Alpha.
