# Replay-Copy-on-Write – fokussierter Entwicklungsschritt (20.11.2026)

**Ausgangsstand:** `AI_Living_World_V3_Langlauf_Research_2026-11-20.zip` (aktiver WorldStore, keine regulär vorhandene SQLite-Welt). Keine neue Weltarchitektur, keine Migration, keine Änderung an Events/Seeds/Entscheidungsregeln.

## Geändert

- `simulation/src/core/domain-v2.ts`: Die bisherige bedingungslose Vollkopie für lokale Welten entfällt **nur** für `LocalPositionAdvancedV2`, `LocalGoalChosenV2`, `LocalPerceptionEvaluatedV2`, `HostTimeAdvanced` und `WorldTimeAdvanced` in eindeutig abgegrenzten Fällen. Lokale Positionen, gegebenenfalls Wahrnehmung/Stimmung, Ereignisqueue und der betroffene Agent werden gezielt kopiert. Unveränderte Konfiguration bleibt referenziert.
- Kein schneller Pfad bei laufenden Kontexttransfers, ausstehenden abgeleiteten Memory-/Commitment-Ereignissen oder Kontextwechsel des aktuellen Bewegungsevents. Alle anderen Eventtypen behalten die bisherige konservative Vollkopie.
- `simulation/tests/replay-local-cow.test.mjs`: Echter 12-Minuten-Testjournal-Schnipsel in temporärer SQLite-Welt, Vergleich jedes relevanten Eventtyps zwischen konventionellem Reducer und vertrauenswürdigem Replay inkl. Mutationstest des vorigen Zustands. Start per `npm run test:replay:local`.

## Tatsächlich ausgeführt – nur notwendige Prüfungen

1. `npm run build` – TypeScript ohne Compilerfehler.
2. `node --test tests/replay-local-cow.test.mjs` – **1/1 Tests bestanden**, prüft vier Eventtypen mit realen gültigen Journalevents und Eingabe-Isolation.
3. Einmaliges Replay derselben unveränderten Seed-17-Fixture mit **2.673 Ereignissen**: zuvor ca. **7.490 ms**, mit Copy-on-Write ca. **6.664 ms** auf dieser Maschine (~11 % schneller). `canonical(replay(events)) === canonical(storedState)` – **true**. Die Zahlen sind einzelne Messungen, kein statistischer Performance-Benchmark.
4. **Nicht durchgeführt:** vollständige Kern-/Mind-Regression und 72h×3 Langlauf, auf ausdrücklichen Wunsch zugunsten schnellerer Entwicklungsfortschritte.

## Sicherheits-/Kompatibilitätshinweis

Die gespeicherte historische Eventfolge wird nicht umgeschrieben; ihre kanonische Projektion wurde an einer echten 360-Minuten-Fixture geprüft. Die JavaScript-Runtime ändert sich dennoch und erhält dadurch einen **neuen Runtime-Fingerprint**. Bereits erzeugte, fingerprintgebundene Langlauf-Fixtures dürfen nicht durch Umgehen der Resume-Sperre mit dieser neuen Runtime fortgesetzt werden. Für einen neuen Langlauf sind neue, isolierte Test-Fixtures erforderlich. Kein produktiver Spielstand wurde geöffnet, verändert oder erstellt.

## Sinnvoller nächster Schritt

Hotspot-Profiling der übrigen Vollkopie-Events und statischer/dynamischer Validatoren mit **einem** reproduzierbaren Fixture. Erst bei klarem Gewinn weitere Eventgruppen freischalten; danach kausal verknüpfte NPC-Auftrags-Fehlerrückmeldungen und Alternativenplanung entwickeln.
