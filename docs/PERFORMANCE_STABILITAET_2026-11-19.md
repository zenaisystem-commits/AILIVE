# Simulationskern: Fortschritt / Performance (19.11.2026)

**Arbeitsgrundlage:** das unveränderte Startpaket `AI_Living_World_Astra_Ready_2026-11-19.zip` (nicht die Benutzer-SQLite). Alle Änderungen betreffen dieselbe Hauptwelt `ai-living-world-main` und ihre Host-Abfragen. Es wurden keine neuen Weltvarianten, Spielstände, UI-Zweige oder KI-Anbieter angelegt.

## Reproduzierte Belastung

Ein vollständiger Lauf `--minutes 180 --seeds 17 --chunk-minutes 60` vor der Änderung war erfolgreich, aber teuer: **60,1 s** Gesamtdauer, Segmentzeiten 7,2 / 10,8 / 13,3 Sekunden; 1.387 bestätigte Ereignisse und World-Hash `98d263c84d45583193effdf0f1af6a01df6bbc5baf4cb977592b6435a1cfdd0b`. Das Projekt las auch für einfache `snapshot({after:0,limit:1})`-Abfragen alle bisherigen Ereignisse und baute den öffentlichen Ereigniszähler neu auf; das passiert in der Minutensteuerung und den NPC-Policies mehrfach pro Minute.

## Änderung

- `simulation/adapters/living-core.mjs`: neue vertrauenswürdige `world.frame()`-Abfrage auf demselben SQLite-WorldStore. Sie verifiziert die gespeicherte Projektion, enthält die aktuellen Spielweltfelder, **aber absichtlich keine** historische `feed` und keinen aufsummierten `stats.publicEvents`-Wert. Die vollständige `snapshot()`, `events()`, `verify()`, Journal-Replay, Invarianten und Schutzprüfungen sind unverändert.
- Interne Aktualisierungs-, Versorgungs-, Garten-, Arbeits- und Mind-Policies lesen `frame()` statt die Historie bei jeder Positions-/Versionsabfrage erneut aufzubauen. Auch die HTTP-Anzeige nutzt den aktuellen Zustand; historische Ereignisse werden weiterhin gesondert gelesen.
- `simulation/sandbox-web/frame-projection.test.mjs`: prüft, dass `frame()` dieselbe aktuelle Welt, Bewohnerpositionen, Türen, Geometrie und Version wie `snapshot()` besitzt; keine falsche historische Feed-Ausgabe; `verify()` und Cold Reopen bestätigen weiterhin den ursprünglichen Stand.
- `simulation/scripts/verify-long-run.mjs`: Messwerte `advanceSeconds`, `auditSeconds` und (bei vollständigen Ergebnissen) getrennte Summen für HTTP-Advance, Journal-Audit und Cold Reopen; begrenzte/resumierbare Fixtures und unveränderte Weltintegritätsprüfungen bleiben bestehen.

## Nachweise

| Prüfung | Ergebnis |
|---|---|
| `cd simulation && npm run check` | **52/52 PASS** (22 Welt-/Hosttests, 6 Foundations, 24 Regression) |
| `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs` (Projektwurzel) | **12/12 PASS** (Mock-Provider, keine realen Zugangsdaten) |
| `node --test --test-concurrency=1 scripts/verify-long-run-resume.test.mjs scripts/verify-long-run-fairness.test.mjs scripts/verify-long-run-audit.test.mjs` (Simulation) | **3/3 PASS** |
| 2 Seeds × 60 Simulationsminuten | PASS; 484 Ereignisse je Seed, separater Cold Reopen erfolgreich |
| 1 Seed × 180 Simulationsminuten nach Änderung | PASS: **52,5 s**, Segmentzeiten 5,9 / 8,5 / 9,2 s, **1.387 Ereignisse; exakt derselbe World-Hash wie vorher** |

**Messwert:** Gesamtdauer dieser 180-Minuten-Fixture von 60,1 s auf 52,5 s = rund **12,6 %** geringer. Das ist ein reproduzierter Vergleich in dieser Testumgebung, keine Garantie für andere Systeme. Die 60-Minuten-Messungen zeigen, dass vollständiges Journal-Audit und Cold Reopen weiterhin signifikante Kosten haben. Diese Bestandteile wurden *nicht* abgeschaltet oder abgekürzt.

## Offen / keine falsche Freigabe

- Der **72h × 3 Seeds**-Gesamtdurchlauf wurde hier **nicht** abgeschlossen; längere Läufe können erheblich wachsen und brauchen kontinuierliches Profiling. Fortschritt und Speicherressourcen sind dadurch noch nicht als dauerhaft stabil freigegeben.
- Echtes Gemini-/anderes Provider-End-to-End ohne Test-Credentials ist nicht geprüft, ebenso wenig echte Browser-Bildabnahme.
- Echte Gespräche, nachhaltiges tagelanges Haushalten und offene Stadtentwicklung sind noch nicht als durchgehender autonomer Kreislauf nachgewiesen.
- Der Spielstand einer bestehenden Installation darf nicht durch ein aus dem ZIP kopiertes SQLite-File ersetzt werden. Dieses Paket enthält bewusst **keine** `world.sqlite`.

**Prüfauftrag für Astra:** die 72h-Tauglichkeit inklusive Wiederaufnahme, CPU-/Speicherprofiling und tatsächlichen Kausalitätsschleifen prüfen, **auf diesem Stand**; keine zweite Welt oder ungeprüften Ersatzmechanismen erzeugen.
