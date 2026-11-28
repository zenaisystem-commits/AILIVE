# AP03 – Objektgebundene Beobachtung (Teilabnahme)

## Umsetzung
- `core/study-capabilities.ts`: unveränderlicher V1-Katalog vorhandener Landmark-IDs, Kontext, Bezeichnung, fachliche Kategorie und Memory-Topic. Vier Einträge: Werkbank, Kühlschrank, Leseplatz und Hof. Kein Produktionsrecht, keine Kompetenz, kein Lohn. Unbekannte Objekte sind nicht zugelassen.
- `core/landmark-evidence.ts`: gemeinsame strukturierte Evidenzfunktionen; alte Exporte bleiben verfügbar. Kein Prosa-Fallback für strukturierte Entdeckungen.
- `cognition-bridge.mjs`: auswählbare, erreichbare, eigene, aktuelle und noch nicht erneut studierte strukturierte Entdeckungen; gemeinsamer Katalog, vorhandener Zielpilot, eine STUDY-Option je Person. Sichtweite aus kanonischer Weltkonfiguration. Ablehnung der Domäne führt zu sauberer Verweigerung statt Ausnahme im Dispatch.
- `domain-cognition.ts`: optionales `studyObjectId` im existierenden Intent-Vertrag, ausschließlich STUDY. Die Objektidentität darf zwischen REGISTERED und Abschluss nicht wechseln. Neue explizite Registrierung verlangt V4, eigene bestätigte Wahrnehmung, passenden Kontext, Objekt im Weltzustand, Sichtlinie und keine fremden Privaträume. Fortlaufend gelten Anwesenheit, Sichtlinie, Zeit, Arbeits-/Bedürfnisprioritäten und bestehende Domänenkontrollen. Alte Einträge ohne ID behalten den bisherigen Werkbankpfad. Keine Änderung des Seeds oder Layouts, keine automatische Migration.
- `house-experience.ts`: tatsächliches Ziel in der privaten Abschluss-Episode; Werkbank-Topic und historischer Text unverändert. Kein Abschluss ohne autorisierten Weltbeleg.

## Prüfungen (Node 22.16.0, globales TypeScript 5.8.3 statt Lockfile 5.9.3)
- 18/18 gezielte Module (Erkundung, Zielpilot; gemeinsame Katalogschleife über vier Objekte, fremde/fehlende/veraltete Belege, Wiederholung und entferntes Objekt).
- 19/19 zusätzliche Regressionen (Domänengedächtnis, Weltidentität, Intent-Ledger).
- 2/2 kontrollierte Werkbank-Integrationstests V3/V4: bezahlte Arbeit und autonom ausgewählte unbezahlte Beobachtung inkl. SQLite-Kaltstart; keine zusätzliche Vergütung.
- 1/1 kontrollierte Küchenintegration V4: tatsächliche Ankunft/Entdeckung, Angebot, manuell registriertes STUDY, drei bestätigte Minuten, Objektwechsel abgewiesen, privater Abschlussbeleg mit Kühlschrank-ID, keine Wiederholung ohne neue Entdeckung, Kaltstart während und nach Beobachtung.
- Architektur, Build-Fingerprint, Dispatcher-Besitz, Decision-/Operational-Ports, Scoped Authority und Projektvertrag bestanden. TypeScript kompiliert.
- Erstversuche: zu kleiner Kandidatenradius (2 statt kanonisch 7) und ungültiger Test-Receipt ohne `food-`-Präfix; korrigiert, erneute gezielte Läufe bestanden.

## Grenzen
- V4 weiterhin opt-in; V3 Standard. Kein Wechsel bestehender Save-Regeln. Die getesteten V3/V4-Welten wurden in dieser Version erzeugt und kalt neu geöffnet; kein separater importierter historischer SQLite-Save geprüft.
- Gartenbeete sind echte Plot-Objekte und keine vorhandenen beobachtbaren Landmarken. Hof ist ausdrücklich nur Hof, nicht Gartenkompetenz. Plot-Anbindung benötigt eine eigene kompatible Erweiterung der Wahrnehmungsbelege. Leseplatz und Hof bisher nur im Modultest.
- Katalog V1 ist bewusst klein und statisch. Keine automatische Erkennung beliebiger neuer Objekte. Keine allgemeine Objekt-/Produktions-Registry ersetzt.
- Kein völlig freier Entdeckungs-/Lernlauf, kein praktisches Experiment/Kompetenzwachstum, keine erneute QUICK/FULL- oder Mehrseed-Langzeitabnahme, kein Mac-Browser- oder externer LLM-Test. AP01 weiterhin teilweise offen.
- Reproduzieren: `node --test simulation/sandbox-web/resident-exploration.test.mjs simulation/sandbox-web/resident-goal-pilot.test.mjs`; `node --test --test-name-pattern='memory V4' simulation/sandbox-web/resident-exploration.integration.test.mjs`. Der neue Küchenfall ist durch das bestehende V4-Testprofil erfasst.
