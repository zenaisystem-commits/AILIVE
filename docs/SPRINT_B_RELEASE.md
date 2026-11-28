# Sprint B – Langlauf-Prüfer und Reproduzierbarkeit

**Basis:** Sprint A, ein persistenter kanonischer `ai-living-world-main`-WorldStore. Keine zusätzlichen aktiven Welten.

## Umsetzung
- `simulation/scripts/verify-long-run.mjs`: parameterisierbare Mehr-Seed-Simulationsprüfung gegen den echten HTTP-Advance-Pfad mit temporären SQLite-Datenbanken.
- Prüft pro Stunde: Zeitfortschritt, sechs Bewohner, Nahrungs- und Nachschubquellen, Marktbestände, Haushaltsgeld, Wasserbilanz und `world.verify()`; finalen Cold-Reopen-Digest; bei >60 Minuten einen Zwischenneustart.
- Protokolliert Fortschritt/Neustart transparent, da Langläufe rechenintensiv sein können.
- `npm run test:longrun:smoke`, `npm run test:longrun:restart`, `npm run test:longrun:72h` als separate Befehle; schwere Tests nicht im kurzen `check`.

## Testbelege (17.11.2026)
- `npm run check`: grün (47 Simulations-/Regressionstests; siehe Terminalprotokoll), zusätzlich 11 Mind-/Dashboardtests aus Sprint A grün.
- 60-Minuten-Multiseed: Seeds 17 und 41 erfolgreich; beide 484 Ereignisse, Ressourceninvarianten und Cold-Reopen-Digest korrekt.
- Seed 73 × 60 Min: erfolgreich; 484 Ereignisse.
- Seed 73 × 61 Min: erfolgreich; **Neustart bei Minute 60 und finaler Neustart**, Digest gleich; 490 Ereignisse, 23,3 Sek.
- Seed 73 × 90 Min: externes Zeitlimit (90 s) überschritten; **NICHT bestanden**. Ursache noch unklar. Vollständiger 72h-Lauf nicht durchgeführt.

## Nächster Schritt
Langlaufausführung/Fortschritt profilieren (speziell 60–90 Minuten und Neustarts), robuste Aufteilung in wiederaufnehmbare Abschnitte und danach 72h/mehrere Seeds. Anschließend soziale, kausale NPC-Entscheidungsketten.

## Forschung / Architektur
Generative Agents: Beobachtung → Erinnerung/Reflexion → Plan; Concordia: Agentenabsicht getrennt von gültiger Umweltwirkung. Unsere verbindliche Konsequenz: keine „angenommen“-Aktion als bestätigte Weltänderung und keine NPC-Idee als sofortige Stadtbauaktion. Quellen: https://research.google/pubs/generative-agents-interactive-simulacra-of-human-behavior/ und https://github.com/google-deepmind/concordia

## Sicherheit
Keine `.env.local`, API-Secrets, Produktions-SQLite-Dateien oder Regressions-Fixture-Datenbanken ins ZIP packen.
