# AI Living World – Nahrungspriorität / bestätigte Mahlzeiten (19.11.2026)

## Ausgangslage und reproduzierter Fehler

Geprüft wurde der Code aus `AI_Living_World_Naechster_Stabilitaetsstand_2026-11-19.zip` und das **separat gelieferte, ältere Test-Fixture** bei Minute 1.020 (540 Minuten seit Start) mit Seeds 17, 41, 73. Dies ist ausdrücklich kein Nutzer-Spielstand.

- Seed 17: Tim Hunger 91/100, keine bestätigte Mahlzeit trotz verfügbarer Lebensmittel.
- Seed 41: Tim Hunger 91/100, keine bestätigte Mahlzeit trotz verfügbarer Lebensmittel.
- Seed 73: Nora Hunger 100/100, 442 bestätigte Schritte, keine Mahlzeit; Kühlschrank 3 Äpfel, 4 Brote.
- Bei Seed 73 war Nora bereits ab Minute 481 für die Gartenarbeit eingeteilt; bei Seed 17/41 betraf dies Tim. Das kanonische Gartenjob-Register und die `GardenAssignedV1`-/Bewegungsereignisse belegen diese Verknüpfung.
- **Reproduzierte Ursache:** In `sandbox-web/server.mjs` übersprang `dispatchLife()` jeden Gartenbeauftragten; `dispatchGarden()` berücksichtigte bei neuen Aufträgen dessen Hunger nicht, und `prepareGardenAction()` untersagte die reguläre Freigabe in den ersten 180 Minuten. Die vorhandenen Replaytests garantierten deshalb Datenkonsistenz, aber nicht die Essensversorgung der betroffenen Person.

## Fokussierte Korrektur

1. `simulation/sandbox-web/garden-policy.mjs`: Kandidaten für neue Gartenaufträge müssen unter dem bereits bestehenden Hunger-Notfallgrenzwert **78/100** liegen. Bei bestehendem nicht transportgebundenem Auftrag mit Hunger >=78 wird ein **echtes, validiertes `GARDEN_RELEASE`** gesendet; erst danach kann die reguläre `dispatchLife()`-Versorgung greifen.
2. `simulation/src/core/domain-garden.ts` (und kompiliertes `dist`): Gleiche Zuteilungsschranke im Domain-Gate, damit ein direkter NPC-Aufruf die Priorität nicht umgeht. Vorzeitige Freigabe wegen dringend notwendiger Nahrungsaufnahme wird explizit erlaubt; die bisherige 180-Minuten-Regel bleibt für nicht dringende Freigaben erhalten. Ein Gartenauftrag in Phase `DELIVER` mit bereits aufgenommenem Erntegut kann weiterhin **nicht** gelöscht werden: Bestände dürfen nicht verschwinden.
3. `simulation/sandbox-web/garden-need-priority.test.mjs`: Drei neue Regressionstests. Zwei waren **vor der Korrektur rot** (Seed-73-Neuzuteilung und vorzeitige Freigabe); nach der Änderung grün. Zusätzlich integriert: Seed 73 muss innerhalb von 180 Minuten tatsächlich nachweisbar essen und das kanonische Journal replayen.
4. Der vorhandene Gartentest mit einem künstlichen Zeitsprung von über 48 Stunden verwendet für die davon unabhängigen Gartenregeln ausdrücklich einen wieder auf 50 gesetzten synthetischen Hungerstand. Das ist **nur Test-Fixture-Setup**, keine produktive Nahrungsänderung.
5. `simulation/.env.example` war in der zuletzt gelieferten ZIP entgegen der Dokumentation nicht enthalten. Die schon zuvor geprüfte Schlüssel-**Vorlage ohne echte Credentials** wurde wiederhergestellt.

Es gibt **keine neue Welt**, keine neue Engine, kein Save-Reset, keine fiktive Entnahme und keine automatische Sättigung. Alle Essen-/Bewegungsereignisse folgen unverändert dem autorisierten WorldStore- und SQLite-Journalpfad.

## Vergleich: neun simulierte Stunden, neue isolierte SQLite-Fixtures

Die Seeds wurden **frisch** mit dem geänderten Code erzeugt und im gleichen kanonischen Weltmodell über je neun HTTP-Fortschrittsabschnitte zu 60 Minuten simuliert. Die vorherigen Fixturedaten wurden **nicht** in das neue Regelwerk übernommen.

| Seed | Vorher: bestätigte Esser | Nachher: bestätigte Esser | Nachher: Journalversion / Ereignisse | Nachher: Replay-Hash |
|---|---:|---:|---:|---|
| 17 | 5/6 | **6/6** | 3843 | `a83c9100ac2e9f55cb7faeba0ba3285d7270e049a44f13fa24a848fcefefc95b` |
| 41 | 5/6 | **6/6** | 3779 | `61945e724b6cb1d83d45e8559f488e808734a44d47d5f80afa1a5bdf7a429994` |
| 73 | 5/6 | **6/6** | 3792 | `ab2e2e10b6b671d8a6bee1b15ce2bc1204cd20d2e71c9fff47635f848686c767` |

Nora (Seed 73) aß im neuen Lauf erstmals bei Minute 653, wodurch ihr Hunger bei Minute 660 auf 53 sank. Bei Minute 1.020 waren die Hungerwerte aller sechs Bewohner zwischen 51 und 65. Alle drei 540-Minuten-Journale waren direkt nach dem Lauf vollständig durch `world.verify()` validiert; erneute Öffnungen ergaben identische Hashes. Die Datenbanken wurden dabei bytegenau nicht verändert.

**Wichtig:** Das ist ein gezielter Regressionserfolg bei 540/4320 Minuten pro Seed, **kein 72h-PASS** und kein Nachweis dauerhaft gesicherter Versorgung unter allen Spielsituationen. Keine externen KI-Provider, keine Zugangsdaten, keine API-Kosten.

## Testkommandos

```bash
cd simulation
npm run check
node --test sandbox-web/garden-need-priority.test.mjs
node --test scripts/verify-long-run-resume.test.mjs
cd ..
node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs
python3 -m unittest discover -s tools -p 'test_report_longrun_evidence.py'
```

Die neue optionale Test-Fixture ist separat vom ausführbaren Projekt gepackt. Ihr `alw-longrun-fixture-v1.json` enthält die **neuen** Prüfhashes und den Code-Fingerprint `ce564f8092000fe8ce7a043727d9cb3674df14ca2fea81f3a7d08bb300fc703f`. Diese drei Journale wurden ursprünglich über kanonische HTTP-Advance-Aufrufe und anschließende Replay-/Cold-Reopen-Prüfung erzeugt, nicht über den formalen Langlauf-Runner. Ein generierter Fingerprint-Marker dient dazu, eine spätere Wiederaufnahme nur mit **exakt derselben Runtime** zu erlauben. Die formale `--verify-only`-Kontrolle wurde erfolgreich abgeschlossen: drei Journale unverändert geöffnet und geprüft, kein Fortschritt, Ergebnis weiterhin PARTIAL.

Bei jeder späteren Regel- oder Runtimeänderung dürfen diese Testjournale nicht unter neuer Logik fortgesetzt werden; stattdessen neue isolierte Test-Fixtures erstellen.
