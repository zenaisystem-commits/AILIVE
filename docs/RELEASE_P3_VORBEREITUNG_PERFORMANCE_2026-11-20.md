# Release · schnelleres Live-Lesen und korrekte Einzugsperspektive

Datum: 20. November 2026 · Paket: AI Living World – Performance + P3-Vorbereitung

## Implementiert

1. `simulation/adapters/living-core.mjs`: Der öffentliche Live-Frame wird per WeakMap nur für denselben vollständig verifizierten, unveränderlichen WorldStore-Readstate wiederverwendet. Jede Anfrage erhält `structuredClone`, sodass ein schreibender Verbraucher keine folgenden Abfragen verändern kann. Beim nächsten bestätigten Weltzustand wird der neue Frame berechnet.
2. `simulation/adapters/sqlite.mjs`: `load()` darf einen zuvor durch `readProjection()` vollständig validierten, eingefrorenen Zustand **nur dann** klonen, wenn World-ID, Version, Hash UND gesamter gespeicherter JSON-Text wieder übereinstimmen. Kein Wegfall der strengen Prüfung auf Cache-Miss, kein ausgelagerter Weltzustand, kein übersprungener Replay-Check.
3. `simulation/sandbox-web/settlement-capacity.mjs`: `oneMoreResident.admissionPath` trennt nachweisbare Versorgungsfähigkeit von einer noch **nicht implementierten** Besuchs-/Aufnahmelogik. Selbst ein positiver Zweitagesbeleg erteilt keine Aufnahmeerlaubnis.
4. `dashboard/dashboard.js`: Zeigt den Unterschied zwischen Kapazitätsnachweis und tatsächlicher Aufnahme verständlich an.
5. Regressionstests für Cache-Isolation, veränderte Welt, externe Manipulation, positiven Versorgungsbeleg ohne Einzug, Neustart und signierten Checkpoint. Neues `npm --prefix simulation run test:runtime-smoke`.

## Messung, keine Hochrechnung

Einmaliger P07-In-Memory-Vergleich in dieser Linux-Laufzeit (Node v22.16.0; kein Mac-Benchmark): 2.000 Live-Frames **513 ms → 135 ms** (knapp 74 % weniger Lesezeit); 25 simulierte Minuten **2.894 ms → 2.491 ms** (knapp 14 % weniger Gesamtzeit). Kleine Stichprobe, Messrauschen möglich, kein Nachweis für eine längere Laufzeit oder größere Datenbank.

CPU-Profiling eines 65-Minuten-Laufs weist wiederholte statische Layoutvalidierungen und lokale Pfadsuche als weitere große Hotspots aus. Diese Checks wurden **nicht** unsicher deaktiviert. Bei zukünftiger Optimierung müssen die kanonischen Validierungs- und Replay-Garantien unverändert bleiben.

## Verifikation

- `npm --prefix simulation run test:runtime-smoke`: **21/21** bestanden.
- `node --test --test-concurrency=1 simulation/sandbox-web/checkpoint-resume.test.mjs simulation/sandbox-web/restart-determinism.test.mjs simulation/sandbox-web/admission-evidence.test.mjs tools/mac-live-start.test.mjs`: **10/10** bestanden.
- `node tools/check-architecture.mjs`: 194 aktive Produktionsquelldateien, keine Grenzverletzungen.
- `node tools/check-runtime-build.mjs`: 110 TypeScript-Module, Build-Fingerprint unverändert gültig.

Nicht ausgeführt: vollständiger P07-Marktkauf-Langlauf, 72h-Multiseed, 14-Tage-Lauf, echter Mac-Safari-Browserlauf, Live-KI-Test. Keine neue SQLite-Welt, kein Datenbankreset.

## Stand der Produktziele

**Weiterhin offen:** frei zustande gekommener Marktkauf mit Replay, externer Besucher im gemeinsamen WorldStore, freiwillige Zustimmung, Einzug einer siebten Person, zweiter Haushalt. Der Entwicklungsgrad bleibt mangels neuer End-to-End-Nachweise bei ungefähr **30 % Umsetzung der Idee / 15 % Gesamtreife**. Die hier erreichten Geschwindigkeits- und Schutzmaßnahmen erhöhen die Qualität des Fundaments, nicht automatisch den Umfang der spielbaren Gesellschaftssimulation.

Die nächste reale Feature-Aufgabe ist eine versionierte Besuchsdomäne: eigene, bestätigte Außerkontakte, ausdrückliche Einladung/Annahme, echter Weg zur Tür, Besuchsende und Ablehnung; danach der atomare Residenten-Übergang. Siehe `P3_BESUCH_UND_EINZUG_ARCHITEKTUR_2026-11-20.md`.
