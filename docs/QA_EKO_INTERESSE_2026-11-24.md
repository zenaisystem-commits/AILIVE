# QA – Persönliches Interesse, 24.11.2026

## Änderung und begrenzter Geltungsbereich
Der vorhandene opt-in OPEN-Zielpilot bietet STUDY als freiwillige Beobachtung der Werkbank an. Voraussetzung: eigene belegte aktuelle Werkstattentdeckung, ausreichende Neugier, erreichbarer Standort, keine dringenden konkurrierenden Bedürfnisse oder Aufgaben. Die Welt bestätigt Aufenthalt und Sichtlinie sowie drei aufeinanderfolgende Simulationsminuten. Ein bestätigter Abschluss erzeugt eine private episodische Erinnerung im vorhandenen Eko-Gedächtnis. Keine Kompetenzpunkte, Produkte, Entlohnung oder neue Lernengine. Kein neuer Startschalter; Standardstart unverändert.

Bei der Abnahme wurden zwei reale Konflikte entdeckt: vorsorgliche Vorratstransporte und die allgemeine lokale Bewegungsroutine konnten die freiwillige Beschäftigung verdrängen. Kurze aktive Beobachtungen werden bei vorhandener Nahrung gegenüber vorsorglichem Transport und gegenüber gewöhnlicher Bewegung geschützt. Notversorgung, dringende Bedürfnisse und bereits laufende Arbeit behalten ihre Regeln. Ein neuer negativer Prioritätstest prüft insbesondere die Notversorgung.

## Gezielte Abnahme – PASS, 16/16 (42,6 s)
- `node --test simulation/sandbox-web/food-supply-priority.test.mjs simulation/sandbox-web/resident-exploration.test.mjs simulation/sandbox-web/resident-exploration.integration.test.mjs`
- Seed 17, zwei SQLite-Zweige aus identischem kontrolliertem Werkstattbesuch. Bezahlter Zweig: Nora nimmt bei Minute 638 einen Auftrag an, Abschluss Minute 665, 25 Arbeitsminuten, 2400 Cent. Kaltstart PASS.
- Unbezahlter Zweig: ein anderer Bewohner übernimmt den verfügbaren Auftrag als kontrollierte Testvoraussetzung. Nora wählt danach automatisch STUDY; Objektbeobachtung Minute 638–641, drei bestätigte Minuten, keine zusätzlichen bezahlten Arbeitsbelege für Nora. Kaltstart während und nach der Beschäftigung PASS. Private, aus dem Ereignis abgeleitete Erinnerung `ai-living-world-main:1112`, keine automatischen Erinnerungen bei anderen, kein sofortiger Wiederholungsauftrag. Fremde Erinnerung, vorzeitiger Abschluss und Fortschritt im selben Simulationsminute abgewiesen.
- Vorherige freie Erkundung: Nora startet Minute 549, Ankunft 553, SQLite-Kaltstart PASS.
- Die Testhandlungen zur Vorbereitung der Entdeckung und zur Belegung des Auftrags sind kontrolliert; die anschließende Beobachtung läuft automatisch ohne API.

## Grenzen
Keine frei entstandene vollständige Entdeckungs-/Experimentierkette, kein handwerkliches Üben, kein belegter Kompetenz- oder Interessenwertzuwachs. Keine neue UI, kein realer Mac-Test. FULL, Mehrseed, langfristige soziale Weitergabe, offene Governance und tatsächlich autonome Grünpflege bleiben offen. Die Architektur bleibt bei einem kanonischen WorldStore, bestehendem Zielpilot und Memory.

Der erste QUICK-Lauf erkannte einen veralteten Katalogtest (STUDY war bisher ein Beispiel für einen unbekannten Typ). Der Negativtest verwendet nun einen weiterhin unbekannten Typ; ein eigener Test stellt sicher, dass STUDY zwar LEARNING ist, aber keine Autorisierung erzeugt. Katalogtests 6/6 PASS; der vollständige QUICK-Lauf wurde erneut gestartet.

## Gesamtabnahme
QUICK 388/388 gemeldete Tests, 36/36 Schritte, Status PASS. Keine FULL- oder Langlauf-Abnahme. Maschinenlesbarer Report: `QA_EKO_INTERESSE_QUICK.json`.
