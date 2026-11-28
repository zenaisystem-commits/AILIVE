# AP06.9e – Signiertes Checkpoint-Suffix (Teilabnahme)

Nur der SQLite-Adapter wurde geändert: Bereits vollständig mit `applyEvent` rekonstruierte Domain-Bündel werden in `validateEventBundle` wiederverwendet. Die Prüfung verpflichtender Memory-/Social-Folgeereignisse erfolgt explizit im Replay, wie im strikten Archivvalidator. Legacy-Bündel bleiben unverändert. Kein Überspringen der Ereignisvalidierung, Belegprüfung, HMAC-/Präfixprüfung oder finalen Zustandsprüfung. Snapshot und signierter Checkpoint serialisieren einmal und hashen genau diese Bytes. Kein neues Schema, keine neue Cache-Autorität; keine Änderung des Entscheidungstakts oder der Journalformate. Striktes `verify()` unverändert.

## Nachweise
- 10 gezielte Tests PASS, darunter realer nichtleerer Suffix, strikter Auditvergleich, Snapshot-Bytes, Manipulation von Suffix-Beleg und Event-ID sowie unzulässige Bündelzusammenlegung, historische Checkpoint-Tests, COW und Prüfläufer. Neuer Suffix-Test im QUICK registriert.
- Gepaarter Benchmark mit identischer SQLite-Datei und ursprünglichem Adapter aus AP06.9d: Seed 17, signierter Checkpoint bei Version 38, 252 Suffixereignisse; 7 wechselnde Messungen je Variante nach Warmup. Median 881,26 → 552,42 ms (−37,3 %). Vollständige rekonstruierte Zustände und strikter Proof identisch. Suffix-Wiederherstellung, kein Benchmark der gesamten Engine; kurze Historie, geteilte Umgebung, ein Seed. Rohdaten `docs/verification/ap06-9e/checkpoint-benchmark.json`.
- Freie Kurzläufe und Vergleich siehe `docs/verification/ap06-9e/comparison.json`. Historischer QUICK AP06.9d 474/474 bleibt historisch; QUICK/FULL nicht neu ausgeführt. TypeScript/dist unverändert. Kein realer Mac-Test, keine 72h oder 7d Freigabe.

## Reproduktion
`node --test simulation/sandbox-web/checkpoint-suffix.test.mjs simulation/sandbox-web/checkpoint-resume.test.mjs`

`node simulation/tests/benchmark-checkpoint-suffix.mjs /path/to/reference/AI_Living_World`

Nächster Schritt: größerer signierter Suffix und unabhängiger Auditbenchmark; ruhespezifische Fehler und standardnaher Pilotlauf, FULL und zusammenhängende 72h-Abnahme. Entscheidungstakt erst nach erneuter Profilierung verändern.
- Drei freie 60-Minuten-Läufe Seeds 17/41/73, jeweils strikter Replay und Kaltstart PASS; 19 deterministische Berichtsfelder pro Seed identisch zu AP06.9d. Acht Architektur- und Vertragsgates PASS. Der Benchmark wurde aus dem Produktionsskriptbereich in `simulation/tests/` verschoben, da direkter privater Adapterzugriff nur Prüfcode vorbehalten ist. Keine Erweiterung der Importrechte.
