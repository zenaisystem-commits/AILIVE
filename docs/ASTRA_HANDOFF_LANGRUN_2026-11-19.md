# Astra-Handover – AI Living World (19.11.2026)

Nutze `LANGRUN_DIAGNOSE_2026-11-19.md` als dokumentierte Ausgangslage. Die einzige kanonische Welt ist `ai-living-world-main`. Es existiert kein Nutzer-Spielstand. Das optional getrennt gelieferte 540-Minuten-Fixture ist **nur Testmaterial**, nicht die aktive Spielwelt.

Prüfe zuerst den tatsächlich vorhandenen Code und reproduziere den Seed-73-Befund: Bei Minute 540 ist Nora bei Hunger 100/100 ohne Essen, obwohl der Kühlschrank 3 Äpfel und 4 Brote enthält. Die bisherigen Ressourcen-/Journal-Invarianten sind trotzdem grün. Untersuche die Prioritätsregeln zwischen spontanen Bewegungszielen und Grundbedürfnissen, insbesondere `simulation/dist/core/life-policy.js` / `simulation/src/core/domain-life.ts`, `simulation/sandbox-web/server.mjs` und `simulation/src/core/domain-local-space.ts`. Eine Ursache wird bisher **vermutet, nicht endgültig bewiesen**.

Schreibe zunächst einen fokussierten roten Test, der die unbeantwortete Hungerlage und das konkrete Zielverhalten demonstriert. Danach ausschließlich die reproduzierte Ursache beheben – keine neuen Weltvarianten, kein stiller Save-Reset, keine erfundenen Nahrungslieferungen oder gefälschte Ereignisse. Reproduzierbares Replay und Cold Reopen einschließlich deterministischer Kommandokennungen müssen erhalten bleiben. Bei Änderungen am Runtime-Code nicht das ursprüngliche Test-Fixture ohne Fingerprint-Prüfung fortsetzen; neue Fixture und eigene Vergleichsläufe verwenden.

Die 72h-Multiseed-Abnahme ist weiterhin PARTIAL (540/4320 Minuten je Seed), externe KI-Anbindung weiterhin mock-only. Für echte Provider-Requests explizite nutzerseitige Credentials und ein Kostenlimit verlangen. Erst die Grundversorgung reparieren, dann Langzeitlauf und Provider-End-to-End abnehmen.
