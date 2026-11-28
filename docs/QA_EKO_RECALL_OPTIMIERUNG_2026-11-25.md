# AP06.9d – Aufruflokaler Recall und private Entscheidungsgrundlagen

## Implementierung
- `domain-memory.ts`: gleiche Filter, Score-Formel, Zeitbezug und Sortier-/Tie-Break-Regeln. Klonen erst nach Top-k-Auswahl; bei leerer Tokenmenge wird kein Text aus den Records tokenisiert. Jedes öffentlich zurückgegebene Record bleibt tief kopiert. Kein Cache, keine neue Autorität, keine Änderung am Journal oder an der Speicherregel.
- `cognition-bridge.mjs`: identische Recall-Optionen innerhalb eines synchronen `listActorOpportunities`-Aufrufs werden einmal über den vorhandenen gebundenen NPC-Port abgefragt; ausschließlich interne lesende Konsumenten nutzen die abgetrennten Records. Map nur pro Aufruf und Person; kein Wiederverwenden über Welt-/Zeit-/Akteursgrenzen. Keine Zusammenlegung unterschiedlicher Suchanfragen oder Änderung der begrenzten Suchergebnisse. Keine Änderungen in Workshop-Dispatcher, Host-Wegvorschau oder Replay.
- Zwei zusätzliche Tests in den regulär registrierten `domain-memory.test.mjs` und `resident-opportunities.integration.test.mjs`: Top-k, leere/Unicode-Suche, Filter, Rückgabekopien, Wiederverwendung pro Akteur und neuer Aufruf. Die gezielten 32 Tests PASS; der danach verschärfte explizite Tim-Query-Test mit der übrigen Integrationsgruppe 5/5 PASS. Acht Gates PASS; Build Node 22.16 / TS 5.8.3 statt Lockfile 5.9.3, Fingerprint 127 Module.

## Isolierte Messung
`node simulation/scripts/benchmark-recall.mjs /pfad/zum/gebauten/AP06.9cd`. Referenz-Runtime `domain-memory.js` SHA-256 b3be08c218852d76820d283febc6a232d752a273d95db65663aaac4f9b9bdab8 entspricht dem gelieferten ZIP. Synthetische Records mit 64 bzw. 256 Einträgen, 7 abwechselnde Blöcke je 150 Aufrufe nach Warmup. Exakte Ergebnisse einschließlich Score, Reihenfolge, Filter und Kopierisolation vor Messung verglichen. Median µs: 64 Records recent5 212,10→23,55; query32 148,34→135,92; 256 Records recent5 974,25→59,59; query32 680,15→318,24. QUICK lief parallel: geteilte CPU, keine belastbare Gesamtzeit-/isolierte Hardwaremessung. Ein manueller schreibfreier A/B-Aufruf an der P07-Startwelt ergab bei Nora 2→2, bei Tim und Lea jeweils 5→4 Recall-Aufrufe, bei exakt identischen Optionen/Projektionen. Keine allgemeine Aussage zur Anzahl vermiedener Abfragen über längere Welten.

## Reale Vergleiche
Drei freie 60-Minuten-Läufe `open-interests` Seeds 17/41/73 und neuer freier 180-Minuten-Lauf Seed 17. Alle OBSERVED mit strikter Verifikation und Kaltstart. 19 deterministische Berichtsfelder inklusive Proof, Zustand, Erinnerungen, Interessen, Zeitbudget und Outcomes exakt gleich zu historischen AP06.9cd bzw. AP06.9ab Referenzen. Je 558 bzw. 1366 Ereignisse. Keine neue gepaarte Gesamtzeitmessung; frühere längere Lebensläufe und freie Interessenentwicklung nicht erneut abgenommen. Rohberichte `docs/verification/ap06-9d/`.

## Nächster Schwerpunkt
AP06.9e: zuerst frische Replay-/SQLite-Profile und Query-Pläne; bestehende Checkpoints/Copy-on-Write nutzen, keine Sicherheitsprüfung abschalten. Keine Änderung am Entscheidungstakt in dieser Lieferung. FULL, Mehrtage, größere Bevölkerung, Mac und harte Crash-Abnahme offen.

## QUICK-Gesamtregression
Vollständiger QUICK-Lauf PASS: 44/44 Schritte, 474/474 gemeldete Tests; 185,3 Sekunden. Rohbericht `docs/verification/ap06-9d/quick.json`. Die verschärfte Tim-Assertion wurde vor Ausführung des betroffenen Controller-Integrationstestschritts eingetragen, separat und im QUICK bestanden. FULL nicht ausgeführt.
