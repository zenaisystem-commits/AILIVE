# DEV49 — Performance & Langzeitstabilität

Basis: ausgeliefertes DEV48 ZIP. Änderungen ausschließlich in Studio, Watchdog, Startbeschriftung und Dokumentation. Die Weltregeln, Mind, Memory und Renderer werden nicht geändert.

## Umsetzung
- Ressourcenmonitor im Studio, eine Stichprobe alle fünf Sekunden; konstante Speicherbelegung. Erfasst von Node gemeldeten verfügbaren Speicher, Studio-RSS, Studio-CPU-Verbrauch bezogen auf einen Kern und Verzögerung des Messintervalls. Keine systemweite CPU-Messung, keine cgroup-Garantie für die gesamte Prozessgruppe.
- Drei aufeinanderfolgende Stichproben mit weniger als 256 MiB verfügbarer Reserve oder mindestens 1500 ms Intervallverzögerung pausieren neue lokale Arbeitsschritte. Drei Entwarnungen (mindestens 384 MiB, Verzögerung unter 500 ms) setzen die Verarbeitung fort. Lange Unterbrechungen werden nicht als CPU-/Lag-Messung verwendet. Ungültige Messungen liefern unbekannt und heben eine bestehende Pause nicht auf. Grenzwerte sind konservative, nicht empirisch kalibrierte Defaults.
- Der Watchdog ergänzt vorhandene Heartbeats und Statusberichte um die gemeldete Welt-RSS und den höchsten bisherigen Stichprobenwert. Keine zusätzliche dauerhafte Messwertdatei, keine Löschung historischer Journale. Kein automatischer RAM-bedingter Weltstopp. Der bestehende Speicherplatz-Watchdog bleibt unverändert.
- Allgemeines Browser-Polling 1200 → 2500 ms; bei verborgenem Tab keine periodischen Status- und Live-Evidenz-Anfragen. Rückkehr zur Seite aktualisiert den Status. Serverbeobachtung bleibt aktiv.
- Verständlicher Hinweis im Agentenbereich; Details unter Hilfe & Sicherheit → Systembelastung. Keine zusätzlichen Hauptmenüpunkte.

## Verifikation
- Finale gezielte Node-Regression: 35/35 PASS, einschließlich tatsächlichem Studio-Start/Stopp, Labor, Sicherung/Wiederherstellung, Authentifizierung, Watchdog und lokalem Aufgabenworker. 6 neue Tests (5 Ressourcenmonitor inkl. echter Worker-Pause/Fortsetzung mit injizierten Messwerten; 1 RSS-Test mit Kindprozess).
- Offline Chromium DOM-Test mit simulierten API-Antworten: Desktop und Mobilansicht PASS, Ressourcenanzeige und bisherige Sicherheitsbedienung geprüft. Kein vollständiger HTTP-Browser-E2E.
- P07, Seed 17, 60 simulierte Minuten: 499 Ereignisse, 7.2 s interne Laufzeit, Abschluss-Replay PASS. 15-Minuten-Prüfabschnitte.
- P07, Seed 17, 180 simulierte Minuten: 1354 Ereignisse, 17.8 s interne Laufzeit (18.20 s real laut GNU time), maximale RSS des gemessenen Testprozesses 151540 KiB (~148 MiB). Geordneter Neustart nach Minute 120, erneute Prüfung am Ende PASS. 60-Minuten-Abschnitte: Journal-Audit 0.62, 1.30, 1.93 s; HTTP-Fortschritt 2.12, 1.85, 2.87 s. Zeiten sind Einzelmessungen in dieser Umgebung, keine allgemeine Performancegarantie. Diese Tests verwenden P07-Fixtures, nicht den regulären permanenten Alpha-Spielstand und nicht eine kombinierte mehrtägige Agenten-/Simulationssession.
- Endzustand nach 180 Minuten: sechs Bewohner, vier verzehrte Brote, Vorrat vier Äpfel/kein Brot, Wasser 60. Tim Hunger 79, unterwegs oder nicht platziert. Beobachtung, keine bestätigte Fehlfunktion.

## Grenzen und nächste Schritte
- Die Ressourcenmessung gilt für den lokalen Studio-Start. Automatischer Alpha-Coding-Agent im Watchdog und bereits gestartete manuelle/entfernte Untersuchungen werden nicht gedrosselt; lokale Arbeitsschritte werden nur vor Beginn verzögert. Ressourcenverlauf des Studios ist nicht dauerhaft gespeichert. CPU des Weltprozesses und Gesamtverbrauch sämtlicher Prozesse werden nicht gemessen. Keine echte OOM-/Stromausfallprüfung.
- Keine automatische Protokollbereinigung (Erhalt wissenschaftlicher Evidenz); bisherige Rotation/Platzschutz bleibt erhalten. Langfristige Aufbewahrung und wachsende Replay-Kosten sind weiterhin offene Punkte.
- Kein mehrtägiger Lauf, keine komplette Quick-Suite, keine echten Provider-Anfragen, keine Docker-/macOS-/Hosting-Abnahme. Die vorhandene Sicherheitsprüfung bleibt nutzbar. Keine Vorher-Nachher-Benchmark zur Beschleunigung des Weltkerns.
