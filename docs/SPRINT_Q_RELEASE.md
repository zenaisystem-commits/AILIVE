# AI Living World – Sprint Q: doppeltes Journal-Replay entfernt

**Status: PARTIAL.** Der 72h-Mehrseed-Nachweis ist nicht bestanden. Eine bestehende Hauptwelt; keine produktive SQLite geöffnet oder verändert.

## Ausgangspunkt / Kompatibilität
- Neuester geprüfter Stand: Sprint P mit Bericht und getrenntem Testfixture aus `/AI-Living-World-Entwicklung/`.
- Node `v22.16.0`, npm `10.9.2`. Paket fordert TypeScript `5.9.3`, vorhandener systemweiter Compiler `5.8.3`; Build/Test liefen erfolgreich und `dist/*.js` blieb bytegleich zum Eingangsarchiv.
- Code-Fingerprint vorher: `9829095c26d59ce76bac760cf3009b82497e9629679bdbf652f44ad7ae0e3de8`.
- Code-Fingerprint nach Änderung: `26f611b83fcfdc5f0b5c5fad6743471269cb59971f93f7165e471e50de1c0a00`.
- WICHTIG: Die P-Testjournale wurden **nicht** mit geändertem Q-Runner fortgesetzt. Q besitzt ein frisch angelegtes Mehrseed-Fixture.

## Kausale Messung vor Änderung
- Seed 17 auf Minute 121: Journalöffnung/Rekonstruktion 3.74 s; erste vollständige `world.verify()` ca. 3.59 s; HTTP-Vorschritt für **eine** Minute ca. 0.24 s; folgende `world.verify()` ca. 3.86 s.
- Seed 41 auf Minute 121: Journalöffnung/Rekonstruktion 3.72 s; erste `world.verify()` ca. 3.61 s; HTTP-Vorschritt ca. 0.25 s; nächste `world.verify()` ca. 3.57 s.
- Der bisherige Runner führte `world.verify()` unmittelbar in `check()` und anschließend **noch einmal** zur Erstellung des Manifests aus. Dieses doppelte vollständige Replay pro Segment ist ein nachgewiesener, vermeidbarer Mehraufwand – nicht bewiesener alleiniger Timeout-Grund.

## Genau eine Korrektur
- `simulation/scripts/verify-long-run.mjs`: Die bereits vollständig validierte Audit-Antwort wird aus `check()` an den aufrufenden Segmentpfad zurückgegeben und direkt für den Checkpoint verwendet.
- Sämtliche bisherigen Bestands-, Hunger-, Wasser-, Ressourcen-, Bewegungs- und Weltdigestprüfungen bleiben aktiv. Keine Validierung abgeschaltet.
- Ergänzter gezielter Test `simulation/scripts/verify-long-run-audit.test.mjs`: gefälschten Hash korrekt abweisen, unveränderte SQLite nach Ablehnung und read-only-Verify, gültigen Checkpoint korrekt fortsetzen.

## Vorher/Nachher-Tests
- Vor Änderung: Resume- und Fairness-Test **2/2 PASS**.
- Nach Änderung: Resume-/Fairness-/Hash-Manipulations-Tests **3/3 PASS**.
- `npm run check`: **PASS**: Build, Boundary, World-Verify, 21/21 Welttests, 6/6 Foundations, 24/24 Regressionen (51/51 Tests).
- Abschluss: SQLite `PRAGMA integrity_check` **3/3 PASS**, `--verify-only --resume` **3/3 PASS**, Fingerprint-Abgleich **PASS**.
- Gesamter 72-Stunden-Test: **PARTIAL**.

## Nachweislicher Mehrseed-Verlauf
- Frisches Q-Fixture: Seed 17/41/73 je Minute 0 → 60, Segmente 8.2/7.5/7.5 s, alle PASS.
- Fortsetzung: Seed 17 60 → 120 in 12.2 s, PASS.
- Seed 41 60 → 120: Externer Timeout nach 120 s. Das SQLite-Journal enthielt danach überprüfbar Minute 120 und Version 954; das Manifest noch Minute 60. **Dieser abgebrochene Teil ist kein bestandener Segmenttest.** SQLite-Integrität und der Journalstatus wurden anschließend unabhängig geprüft.
- Wiederaufnahme über den originalen Runner: Seed 41 120 → 121, 4.0 s, `RECOVERED_UNRECORDED_PROGRESS` wurde protokolliert und Manifest konsistent aktualisiert, PASS.
- Seed 73 60 → 120 in 11.6 s, PASS.
- Abschließendes `--verify-only --resume`: 17=120, 41=121, 73=120, PASS für Integrität und Wiederaufnahme. **361/12960 Seed-Minuten (~2.79%)**, nicht 72h.

## Noch offen / unmittelbarer nächster Schritt
1. Seed-41-Timeout im 60-Minuten-HTTP-Advance ist trotz entferntem Doppel-Replay weiterhin reproduziert; Ursache nicht endgültig isoliert. Priorität: Simulationsminuten innerhalb von `/api/advance` einzeln instrumentieren, insbesondere das Verharren kurz vor der Antwort bei Minute 120. Vor/nach dem HTTP-Response unterscheiden. Rücksprung an ein vorheriges Testfixture nur mit identischem Fingerprint.
2. Ein Journaleintrag ist der Wahrheitsträger, Manifest hinkt nach Timeout nach. Automatische sichere Recovery kann verbessert werden, darf aber unbestätigte Minuten nicht als fertig deklarieren.
3. Immer dieselbe Q-Runtime und dasselbe separate Testfixture verwenden, bis der Fingerprint wechselt. Keine Feature-Erweiterungen vor Stabilisierung.

## Reproduktion
```bash
cd AI_Living_World/simulation
node --test scripts/verify-long-run-resume.test.mjs scripts/verify-long-run-fairness.test.mjs scripts/verify-long-run-audit.test.mjs
npm run check
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --state-dir /tmp/<NEUER_TEST_ORDNER> --max-steps 3 --chunk-minutes 60
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --state-dir /tmp/<GLEICHER_TEST_ORDNER> --resume --verify-only
```

### Artefaktübergabe
- `AI_Living_World_Sprint_Q_One_Audit_Per_Segment.zip`: Source + Tests, ohne Datenbank/Secrets.
- `AI_Living_World_72h_Fixture_Q.zip`: **ausschließlich Test-SQLite** (Seeds 17/41/73) und gültiges Manifest.
- `SPRINT_Q_RELEASE.md`: dieser Bericht.
- `SPRINT_Q_PROFILE.json`: strukturierte Mess-/Testergebnisse.
