# AI Living World · zielgerichtete Wiederplanung V4 (20.11.2026)

## Warum

Die vorhandene lokale Navigation erkennt bereits `AGENT`, `DOOR`, `PRIVATE`, `RESERVED`, `GEOMETRY`, wartet und versucht Ausweichschritte. Nach `ABORT_BLOCKED` hatte die nächste **autonome** Planung aber keine Erinnerung an das gescheiterte Ziel und konnte dasselbe Ziel unmittelbar erneut wählen.

## Umgesetzt – bewusst kleiner vertikaler Schnitt

- Neue Welten verwenden die **explizite Navigationspolitik V4** (`RECOVER_FROM_FAILED_GOALS_V4`) innerhalb **derselben** kanonischen Welt, nicht eine zweite Simulation.
- Nach einem tatsächlich protokollierten `LocalPositionAdvancedV2 / ABORT_BLOCKED` wird die konkrete Zielkachel mit dem geprüften Blockadegrund und einer Frist von **45 Simulationsminuten** im Weltzustand festgehalten. Maximal **3 Einträge pro Bewohner**. Die Daten sind actor-eigen, deterministisch und werden aus dem Ereignisjournal rekonstruiert.
- Die autonome lokale Zielwahl meidet die noch gesperrten Zielkacheln. Erreichbare Alternativen werden weiter nach den bestehenden Bedürfnissen und Wegkosten bewertet. Nach Ablauf der Frist wird das Ziel nicht mehr ausgeschlossen – eine vorübergehende Blockade ist kein ewiges Verbot.
- Ausweichbewegungen, Grundversorgung, Wasser, Arbeit und geschützte Ruhephasen behalten ihre bestehenden Ausführungs-/Sicherheitsregeln. Es werden weder Aktionen als erfolgreich vorgetäuscht noch Bewohner versetzt.
- Die folgende autonome `LocalGoalChosenV2`-Entscheidung kann eine `recovery`-Begründung tragen (`TRY_ALTERNATIVE`/`WAIT_OR_CONTINUE` samt blockiertem Ziel und Grund). Die öffentliche Ereignisprojektion zeigt diese Erklärung ebenfalls an.
- Gespeicherte Welten mit Navigation V2/V3 werden über den **aufgezeichneten Seed unverändert** geöffnet, ohne Migration. Der optimierte Replay kopiert die V4-Fehlererinnerung pro betroffenem Bewohner und verändert keine vorherigen Zustände.

**Grenze:** Das ist der erste konkrete Fehler→Alternative-Kreislauf für **autonome lokale Wegziele**. Wasser-/Garten-/Haushaltsaufträge und der externe Mind-Router interpretieren diese Erinnerung **noch nicht als allgemeine semantische Aktions-Fehleranalyse**. Nicht jeder fehlgeschlagene Weg kann automatisch gelöst werden; ohne gültige Alternativen bleibt der Bewohner beim normalen erneuten Planen.

## Bewusst minimale Prüfung

1. `npm run build` – erfolgreich.
2. `npm run test:recovery` – **4/4** gezielte Tests: echte blockierte Schrittentscheidung registrieren; anders erreichbares Ziel statt sofortiger Wiederholung; Fristablauf; Bestandsseed V2/V3 unverändert lesbar.
3. `node --test sandbox-web/cooperative-navigation.test.mjs sandbox-web/world-identity.test.mjs` – **11/11** Nachbartests erfolgreich.
4. `node --test tests/replay-local-cow.test.mjs` – **1/1**, echte 12-Minuten-Journalevents; kanonische Gleichheit zum konservativen Reducer, vorige Zustände unverändert.
5. `node scripts/verify-long-run.mjs --minutes 6 --seeds 17 --chunk-minutes 6` – **6 Simulationsminuten**, 73 Ereignisse, vollständiger Replay-Audit und Cold-Reopen erfolgreich; keine bestehende Nutzerwelt geöffnet.

**Nicht ausgeführt:** gesamte historische Testsuite, großflächige Mehrseed-Läufe, 72 Stunden, echter LLM-Provider-Test. Ein statistischer Stabilitäts- oder Leistungssieg wird nicht behauptet.

## Nächste sinnvolle Arbeit

Die bestehende Rückmeldestruktur an den **Auftrags- und Mind-Entscheidungen** anschließen: `versucht → Ausgang → Ursache → nächste gültige Aktion`, zunächst an einem fehlgeschlagenen Wasser- oder Gartenauftrag. Der Endzustand muss im Journal bestätigt werden; fehlgeschlagene Aktionen dürfen keine Ressourcen verändern.
