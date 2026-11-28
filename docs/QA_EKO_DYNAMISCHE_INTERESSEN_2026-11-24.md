# AP06.8 – Dynamische Interessen, Teilabnahme (24.11.2026)

Basis: AP06.7 Selbstbestimmte Freizeit. Standardstart und kanonische Regeln unverändert. Neuer optionaler Modus `open-interests`, aufbauend auf `open-leisure` und OPEN_CURIOUS, Memory V4 und Autonomie V3. Host-only; keine neuen persistenten Felder oder Ereignistypen, kein TypeScript-/dist-Umbau.

## Implementierung
- `resident-interests.mjs`: liest ausschließlich bestätigte, eigene, quellen- und wahrnehmungsgebundene EXPERIENCE-Episoden aus der vorhandenen Recall-Schnittstelle. Fachkategorien stammen aus dem STUDY-Katalog; PRACTICE-Themen aus bekannten Assembly-Rezepten. Discovery allein ist neutral. Beobachtung und Praxis bleiben getrennte Erfahrungen, nicht Kompetenzbelege.
- Pro Kategorie höchstens acht deduplizierte Quellen innerhalb von 10080 Simulationsminuten; abnehmende Gewichte und zeitlicher Verfall. Valenz / 6 gerundet, pro Signal auf ±4 begrenzt, abgebrochene Praxis -1; aggregierter Einfluss ±12. Konservative technische Pilotparameter, keine empirisch validierte Psychologie. Recall ist pro Anfrage begrenzt; keine lückenlose Erlebnisbilanz.
- STUDY: bereits real erreichbare Kandidaten nach Wegschritten minus Interessen-Einfluss bewerten; bestehende Entscheidung kann zusätzlich bis ±12 Priorität erhalten. Neugier unter 6: nur bereits positiv belegtes Interesse am konkreten Objekt kann eine Beobachtung ermöglichen. Kein Umgehen der kanonischen Sperren, Sicht-, Quellen-, Wiederholungs-, Bedürfnis- und Erreichbarkeitsregeln. Derselbe Optionsmodus bei Registrierung und Planung. Kein Zwang zur Wiederholung derselben Beobachtung.
- Werkstatt/Hauspraxis: Bewertung nur bereits zulässiger Materialbeschaffungs-/Startkandidaten im PRACTICE-Modus. Kompetenzbonus bleibt unverändert; bestehende Transporte, Rückgaben, Erholungs- und Pflegepflichten behalten ihre bisherigen Prüfungen. Noch kein allgemeiner Freizeitaktivitätenmarkt, nur die vorhandenen vier Objektkategorien und ein Rezept.
- Ruhe-Diagnostik: zusätzliche Minutensamples für REST-Absichten (Energie, Scheduler-Updatezeit, geschützte Ruhe, Position/Ziel, Aufgabe/Pflege), terminaler Zustand. Keine Änderung der Erholungsformel. Historische AP06.7-Fehler: Sarah Seed 41 Weg unterbrochen; Seed 73 30 Minuten geschützte Ruhe ohne Energiegewinn. Neue Läufe haben diese Fälle nicht abschließend reproduziert. Ursachenbehebung offen.

## Nachweise
- Node 22.16.0. Gezielte Tests 78/78 PASS, davon vier neue Interessen-Tests. Kontrollierte A/B-Bewertung: gleiche zulässige Optionen, unterschiedliche persönliche Erlebnisse -> anderer STUDY-/Praxis-Kandidat; Nahrungspriorität erhalten. Keine Fremderinnerungen, Duplikate, unbekannten Rezepte oder unbestätigten Erlebnisse.
- Ein ergänzter kanonischer Küchen-Integrationstest PASS (kontrollierte Vorbereitung, echte dreiminütige Beobachtung; davor neutral, danach Nora FOOD_STORAGE +2 / 1 Beleg, andere Kategorien und Tim neutral; exakte Wiederherstellung nach SQLite-Kaltstart). Kein freier Interessennachweis.
- Drei freie Kurzläufe 60 Minuten, Seeds 17/41/73: vollständige Verifikation und Kaltstart PASS, einschließlich identischer rekonstruierter Interessenprofile. Alle Profile noch neutral. Kein Praxisabschluss. Die drei 360-Minuten-Läufe erreichten die Endminute 840, wurden aber vor Rückgabe des Verifikationsreports durch das Zeitlimit beendet. Nur Progress-Protokolle vorhanden; NICHT bestanden, nicht als Beleg für Replay, Erfolg oder Misserfolg gewertet.
- Acht Architektur-/Vertrags-/Runtime-Prüfungen PASS; vorhandener Runtime-Fingerabdruck 127 Module. Vollständiges QUICK/FULL nicht neu ausgeführt; vorherige AP06.7-Zahlen bleiben historisch. Neuer Test im QUICK-Testprofil registriert. Mac-Abnahme, 24h/72h-Läufe und Performance-A/B offen.

Reproduktion:
```
node --test simulation/sandbox-web/resident-interests.test.mjs
node --test --test-name-pattern='memory V4: kitchen observation' simulation/sandbox-web/resident-exploration.integration.test.mjs
node simulation/scripts/verify-free-practice.mjs --mode open-interests --seed 17 --minutes 60
```

Nächster Schwerpunkt: AP06.9 gezielte Performance-/Replay-Messung und Ruhereproduktion, anschließend vollständige Regression und freie Mehrtageläufe mit/ohne Interessenpilot. Positive und negative Interessenentwicklung in mehreren unterschiedlichen realen Tätigkeiten abnehmen, bevor die Pilotregel zum Standard wird.
