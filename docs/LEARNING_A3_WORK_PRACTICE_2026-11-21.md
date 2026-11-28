# AI Living World — Eko A3: belegbasierte Arbeitspräferenz

21. November 2026 · begrenzte A3-Umsetzung auf Basis der geprüften A0–A2-Ausgabe.

## Ausgangsbasis und Grundentscheidung

Die einzige Welt bleibt der bestehende SQLite-WorldStore. Weder eine zweite
Planungs-/Speicherautorität noch ein Memory-Migrations- oder Skill-Grant-Event
wurde eingeführt. Die alte `npc.claims()`-Projektion hat derzeit **keine**
allgemeinen semantischen Beweise für Werkstattmethoden. Eine direkte Freischaltung
von Rezepten aufgrund von LLM-Sätzen wäre daher unzulässig. Stattdessen werden
**reale, von der vorhandenen Domänenlogik akzeptierte Arbeitsabschlüsse** als
eng begrenzte *Praxisbelege* für bereits erlaubte Arbeit ausgewertet.

## Tatsächliche Änderungen

| Datei | Änderung |
|---|---|
| `simulation/sandbox-web/work-experience-policy.mjs` | Gemeinsames reines, begrenztes Scoring für abgeschlossene, rezeptexakte eigene Praxis; keine Weltmutation |
| `simulation/sandbox-web/workshop-initiative-policy.mjs` | Optionale Kandidatenwahl innerhalb der vorhandenen Werkstattinitiative; keine neuen Stationen oder Aufträge |
| `simulation/sandbox-web/work-capabilities.mjs` | Legt in der **nur lesenden** Werkstatt-Quittungsprojektion die bereits im Originalrezept vorhandene `recipeId` offen und validiert sie |
| `simulation/sandbox-web/resident-task-arbiter.mjs` | Berücksichtigt bei erneut angebotener bezahlter Arbeit optional eigene bestätigte vorherige Aufträge |
| `simulation/sandbox-web/server.mjs` | Konkreter, standardmäßig ausgeschalteter `enableWorkLearning`-Parameter für beide vorhandenen Wahlpfade |
| `tools/package_release.py` | Entfernt zusätzlich diagnostische Entwickleragenten-Runtime-JSONs und temporäre Testberichte aus dem Release; keine Änderungen an Spielständen |
| `launcher.mjs` und `simulation/.env.example` | Explizites Opt-in (`ALW_WORK_LEARNING=1`), optionale Werkstatt-Pilotpersonen (`ALW_WORKSHOP_PILOT_PEOPLE=mia,nora`) |
| `simulation/sandbox-web/work-experience-policy.test.mjs`, bestehende Arbiter-/Werkstatt-Tests | A/B-, Ablations-, Grenzfall- und echte Receipt-Pipeline-Prüfungen |

## Entscheidungspolitik

- Nur tatsächlich als `COMPLETED` journalisierte und vom existierenden Domain-Read-Model abgeleitete Arbeitsbelege zählen. Werkstattbelege werden auf exakte `source`, `recipeId`, `actorId`, `minute` und eindeutige `id` begrenzt; bezahlte Auftragserfahrung ist ebenso rezept-/actor-gebunden.
- `maxReceiptsPerActor=2`, `bonusPerReceipt=3`, `maxAgeMinutes=10080`. Mehr Quittungen, doppelte IDs, Berichte fremder NPCs oder alte Fälle erzeugen keinen weiteren Prioritätsgewinn.
- Werkstatt: Es werden **zuerst** Kandidaten anhand bestehender Betreuungs-, Weg-, Material- und Reservierungsregeln gebildet. Erst danach kann der maximal sechspunktegroße Bonus die effektive Distanz innerhalb dieses Kandidatenfeldes beeinflussen. Ohne Schalter bleibt der alte Auswahlpfad bytegenau derselbe.
- Bezahlte Arbeit: Der vorhandene Arbiter erhält maximal +6 für aktuelle eigene abgeschlossene Aufträge. Sein Ergebnis bleibt nur ein Kandidat; tatsächlicher Auftrag, Weg und Lohn müssen weiterhin durch die unveränderten Domänenaktionen autorisiert werden.
- `enableWorkLearning=false` ist der Default. Auch im Opt-in werden **keine** Grundbedürfnisse, private Zugangsrechte, Weltautorität, Ressourcen oder Quoten aufgehoben. Die neue Statistik ist ein reversibles Runtime-Verhalten und schreibt keine zusätzlichen Welt- oder Charakterevents.
- Kein KI-Provider wird für diese Präferenz aufgerufen. Es gibt keine kostenlose, nicht verbuchte Aktion und keinen erfundenen Warenbestand.

## Reproduzierbare Abnahme

```sh
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
npm --prefix simulation run test:workshop
npm --prefix simulation run test:work-learning
npm --prefix simulation run test:learning
npm --prefix simulation run test:world-contracts
npm --prefix simulation run test:regression
node --test simulation/sandbox-web/resident-task-arbiter.test.mjs
npm --prefix simulation run test:workshop-initiative:p07
```

Die A/B-Tests belegen die *Entscheidungswirkung*, nicht bereits einen dauerhaften
Leistungssprung: In der Werkstatt gewinnt nach einem abgeschlossenen,
rezeptexakten Beispiel ein um zwei Wegschritte weiter entfernter erfahrener
Bewohner, der ohne Erfahrungsbonus nicht gewählt wird. Eine real ausgeführte
Kerzenset-Fertigstellung erzeugt einen echten Werkstattbeleg und wird von
`projectWorkCapabilities()` mit dem Rezept ausgegeben. Für wiederkehrende
bezahlte Arbeit zeigen isolierte Arbiter-Vergleiche ebenfalls einen Wechsel
von Tim zu Lea; die Eingangshistorie ist dort bewusst eine *gemockte* validierte
Read-Model-Gestalt. Die tatsächliche Erzeugung bezahlter Abschlussbelege und
SQLite-Replay werden unabhängig in den bestehenden Livelihood-Integrationstests
geprüft. Keine Vermischung dieser Nachweise behaupten.

## In dieser Arbeitskopie ausgeführte Tests

- **PASS:** `node tools/check-architecture.mjs` — 246 Produktionsquellen, 29 erlaubte Importkanten, keine Verletzung.
- **PASS:** `node tools/check-runtime-build.mjs` — 121 geprüfte TypeScript-/Runtime-Module.
- **PASS:** `npm --prefix simulation run test:workshop` — 24/24.
- **PASS:** `npm --prefix simulation run test:work-learning` — 17/17.
- **PASS:** `npm --prefix simulation run test:learning` — 15/15.
- **PASS:** `npm --prefix simulation run test:regression` — 35/35.
- **PASS:** `npm --prefix simulation run test:world-contracts` — 83/83 (inklusive des separaten Arbiter-Gates).
- **PASS:** `npm --prefix simulation run test:needs` — 19/19.
- **PASS:** `node --test simulation/sandbox-web/resident-task-arbiter.test.mjs` — 6/6 (inklusive Ablation und aktivem Welt-Verify).
- **PASS:** `npm --prefix simulation run test:workshop-initiative:p07` — 1/1, 73,7 s: vorhandene physische Produktion einschließlich Materialtransfers, Arbeitsminuten und SQLite-Kaltneustart. Dieses Integrationsszenario nutzt den bisherigen Default ohne A3-Bonus und ist **kein Nachweis eines frei wiederholten Werkstatt-Lernwechsels**.

Die Prüfung der **gesamten** Controller-Suite und ein 72-Stunden-Freilauf gehören nicht zu dieser Abnahme und werden nicht als PASS angegeben.

## Grenzen und offene Gates

1. **Kein allgemeiner Werkstatt-Strategiewechsel:** Nur eine echte Produktionsrezeptur, und der Pilot produziert derzeit genau ein Set als Sollbestand. Es gibt noch kein vorhandenes materielles Vergleichsverfahren und kein wiederholtes freies Werkstatt-Lernergebnis.
2. **Keine qualitative Skill-Verbesserung:** Die A3-Präferenz kann lediglich auswählen, *wer* eine erlaubte Aufgabe übernimmt, nicht *wie viel schneller* sie ausgeführt wird. Keine neue KI-Fähigkeit oder Wissenschaftsmechanik wurde behauptet.
3. **A2 Claims bleiben separat:** `npc.claims()` wird noch nicht an Mind-Prompts angebunden. Berichte, Überzeugungen und Widerspruchsrevisionen haben nicht automatisch Zugriff auf Werkstattstrategie oder Verdienstpolitik.
4. **Zeitlich begrenzte Praxis:** Die 7-Tage-Frist ist eine bewusste Vermeidung eines selbstverstärkenden, unbegrenzten Expertenbonus. Für langlebige Fertigkeiten braucht es eine gesonderte, belegte Domänensemantik mit Tests.
5. **Offene Systemtests:** Vollständige Controller-/72h- und Provider-Live-Tests sind nach dieser Änderung erneut zu bewerten. Bestehende private Spielstände wurden nicht geöffnet.

## Nächster, erst zu planender Schritt A4

Vor dem Bau weiterer Rezepte oder Gebäude erst ein **nachweislich wiederkehrendes,
real verfügbares Problem** finden. Für diese Tätigkeit aus kanonischen
Ergebnissen eine kontextgebundene Hypothese formulieren, unabhängige Gegenbelege
prüfen, begrenzte Handlungsalternativen über bereits erlaubte Capabilities
anbieten und das Verhalten bei gegenläufiger Erfahrung zurückführen. A/B plus
Erinnerungs-Ablation, Welt-Replay, Ressourcenbilanzen und personenbezogene
Wahrnehmung müssen das zusammen belegen. Erst dann generalisieren auf weitere
Berufe, Orte und Werkzeuge.
