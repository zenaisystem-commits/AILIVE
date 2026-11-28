# AI Living World – V3-Navigationsmessung und rückblickender Architektur-Audit

**Stand:** 20.11.2026. **Grundlage:** das unveränderte ausführbare Paket `AI_Living_World_Kooperative_Navigation_2026-11-19.zip`. Der aktive Weltkern und das generierte JavaScript wurden für diesen Durchgang **nicht** verändert. Es existiert kein vom Nutzer bereitgestellter regulärer SQLite-Spielstand. Die neu erzeugten SQLite-Dateien sind ausdrücklich **isolierte Test-Fixtures**.

## 1. Tatsächlich ausgeführter Mehrseed-Lauf

Befehl (im Verzeichnis `simulation/`):

```sh
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 \
 --state-dir /tmp/alw-v3-20261120-investigation --max-steps 18
```

Das Programm beendete diesen begrenzten Durchgang ordnungsgemäß mit `PARTIAL`, nicht mit `PASS`. Es wurden **18 von 18** angeforderten 60-Minuten-Abschnitten verarbeitet und jeweils mit `w.verify()` vollständig auditiert. Ziel bleibt 4320 Minuten pro Seed. Der originale Runtime-Fingerprint im Manifest lautet `cd7f1290f617dd1b0d1ab5671c3988695095da18dc411808e89836a1af1ef4fe`.

| Seed | Erreichte Zeit | Kanonische Events | V3-`YIELD` vorgeschlagen/realisiert | `WAIT_BLOCKED` | `ABORT_BLOCKED` | Bestätigte Mahlzeiten |
|---|---:|---:|---:|---:|---:|---:|
| 17 | 360 Min. | 2673 | 4/4 | 137 | 1 | 6 |
| 41 | 360 Min. | 2707 | 4/4 | 136 | 1 | 5 |
| 73 | 360 Min. | 2706 | 4/4 | 130 | 1 | 5 |

**Interpretation:** Die V3-Ausweichaktion ist auch unter realen autonomen Entscheidungen sichtbar und wird bestätigt. Ein geplantes `YIELD` wird im Report **nur** dann als ausgeführt gezählt, wenn danach ein `LocalPositionAdvancedV2` mit tatsächlicher Zielkachel und Bewegung folgt. Trotzdem ist „ausgewichen“ nicht gleich „Auftrag abgeschlossen“. Die `WAIT_BLOCKED`-Werte zählen einzelne Ereignisse, nicht einzigartige Bewohner oder dauerhaft gescheiterte Vorhaben. Bei Seed 41/73 hat Lea innerhalb dieser sechs Stunden noch keine bestätigte Mahlzeit; **kein** Bewohner hatte zu diesem Kontrollpunkt Hunger >=90. Das ist kein Beweis für langfristige Versorgungsstabilität. Es gab bei 360 Minuten noch keine `WaterChangedV1`-Förderung/Einlieferung in diesen Testspuren.

Die vollständigen Journal-Audits fanden **nach jedem** Abschnitt statt. `tools/audit_longrun_fixture.py` meldete danach alle drei Datenbanken mit `sqliteIntegrity=PASS`, alle Checkpoints mit `MATCH`, ohne unverbuchte Minuten. Eine zusätzliche `--verify-only --resume`-Abfrage verifizierte Seed 17, wurde aber beim Öffnen/Audit des folgenden Seeds durch ein **180-Sekunden-Zeitlimit** beendet. Daher **kein** abgeschlossener zusätzlicher Drei-Seed-Cold-Reopen-Nachweis in diesem Durchgang. Die Checkpoint-Audits der laufenden 18 Abschnitte und der reine SQLite-Audit sind eigenständige, erfolgreich abgeschlossene Prüfungen.

### Zeitprofil

Die HTTP-Fortschrittsberechnung blieb bei 60-Minuten-Abschnitten im Vergleich von Minute 60 bis 360 ungefähr bei 4–5 Sekunden. Die vollständige Replayprüfung stieg je Seed von **ca. 1,5–1,6 Sekunden** bei Minute 60 auf **ca. 9,6–10 Sekunden** bei Minute 360. Ein vollständiger `72h x 3 Seeds`-Erfolg ist weder daraus abzuleiten noch wurde er behauptet.

## 2. Neue Diagnose – ohne Veränderung der Simulation

- `tools/report_navigation_liveness.py`: Liest nur die SQLite-Journale und den Testmarker; zählt `YIELD`-Vorschläge und **tatsächlich ausgeführte** Zielbewegungen, `WAIT_BLOCKED`, `ABORT_BLOCKED`, Blockadegründe, Warteepisoden und Problemstellen. Bewusst keine Gleichsetzung von Ausweichschritt und Zielerfüllung; keine Weltänderung und kein eigenständiges Replay-Zertifikat.
- `tools/test_report_navigation_liveness.py`: Drei neue Regressionstests (bestätigte Bewegung, Abbruch, fehlende Sequenznummer, unveränderte SQLite-Datei).
- `tools/test_report_longrun_evidence.py`: Vorhandene Test-Fixture korrigiert; `WorldInitialized` benötigt gemäß dem bereits vorhandenen `fixture_clock.py` ein echtes `seq:1` und `payload.seed.simMinute`. Das bisherige synthetische Ereignis war nicht valide. Gesamtergebnis dieser drei Python-Testsuites (`test_fixture_clock`, `test_report_longrun_evidence`, `test_report_navigation_liveness`) **8/8**.
- Mit `python tools/report_navigation_liveness.py /tmp/alw-v3-20261120-investigation` lässt sich die Auswertung bei gleichem Testmaterial reproduzieren.

## 3. Rückblick: Was den größten Mehrwert bringt (in Reihenfolge)

**P0 – Verifizierbare Handlungsfolgen vor weiteren Funktionen.** Das Journal muss für jede kritische Aktivität `Bedürfnis → Absicht → validierte Bewegung → physische Aktion → bestätigtes Ergebnis → Wahrnehmung des Ergebnisses` nachvollziehbar machen. Eine geplante Aktion ist kein Erfolg. Der heutige `YIELD`-Zähler ist eine erste Liveness-Auswertung; die gleichen Metriken gehören auf Essen, Schlaf, Wasser, Abbruch-/Retry-Aufträge und Kontakte. Szenario-Gates: beengter Flur, dauerhaft blockierte Ressource, gegenseitiges Warten, fehlender Vorrat, länger bestehender Auftrag und Wiederaufnahme während einer Handlung. **Nicht** jeden Fehlversuch als kritischen Bug zählen; aber Aufgabe endgültig aufgeben ohne alternative Strategie sollte messbar und begründbar sein.

**P1 – Allgemeiner, bewohnergebundener Fehler- und Alternativenplan.** Bisher kennt `domain-local-space.ts` lokales Ausweichen und seit V3 autonomes Freimachen eines Wegs. Für glaubwürdiges eigenständiges Problemlösen braucht ein Bewohner eine kleine, nachvollziehbare Strategieauswahl: erreichbareren Interaktionspunkt suchen; auf einen blockierenden NPC reagieren (warten/umgehen/um Platz bitten); scheiternde Ziele mit Grund zurückmelden; bei Dringlichkeit zu Essen/Toilette/Wasser umpriorisieren. Zielpersistenz und Cooldowns verhindern Pendeln. Der Host behält die letzte Autorisierung jeder physischen Aktion. **Einen GOAP-/HTN-Superplaner nicht blind parallel zum vorhandenen Scheduler aufbauen.** Zuerst bestehende Priorisierung und Absichtsergebnisse vereinheitlichen. Bei jedem Wechsel der Entscheidungssemantik den historischen Replay-Vertrag explizit versionieren; kein stilles Rewriting vorhandener Journale.

**P2 – Replay-/Cold-Reopen-CPU mit beweisbarer Äquivalenz optimieren.** Direkt im aktuellen `simulation/src/core/domain-v2.ts` steht in `copyReplayState`: `if(before.localSpace)return clone(before);`. Damit klont bei den aktiven lokalen Welten **jedes Event** den gesamten Status, auch statische Geometrie. Das passt zu dem gemessenen starken Wachstum der Wiederholungsprüfungen. Vor dem Umbau separate Mikroprofile und Hash-Parität auf realen Fixtures; dann in kleinen Eventgruppen Copy-on-Write mit eingefrorener Konfiguration, Alias-Schutz und Negativtests (historische V2- und neue V3-Welten). Alternativ/ergänzend die bereits vorhandenen `createVerifiedCheckpoint` / `restoreVerifiedCheckpoint` ausschließlich nach expliziter Vertrauenskette und Integritätsprüfung einsetzen. **Keine Abkürzung, die die kanonische Replay-Verifikation einfach auslässt.** Für die echte 72h-Abnahme sind kontrollierte Checkpoints und CPU-Budget derzeit wahrscheinlich der größte Hebel.

**P3 – Lebensfähigkeit über Tage statt Teststunden.** Die akut zuvor blockierte Nahrungsaufnahme wurde im letzten Paket bereits gesondert behoben. Langfristig bleiben aber endliche Arbeitsaufträge, Saatgut, Einkauf und Erschöpfung. Erst einen mindestens mehrtägigen Ressourcen- und Verpflichtungstest aufsetzen; keine automatische Gratis-Rettung. Mehrere mögliche, durch persönliche Kenntnisse/Umstände erschlossene Erwerbs- oder Beschaffungswege sind besser als ein verstecktes Auffüllen fester Vorräte. Dringende Bedürfnisse müssen auch bei allen anderen lang laufenden Beschäftigungen fair priorisiert werden, nicht ausschließlich Gartenarbeit.

**P4 – KI-Mind mit realistischer Rückmeldung.** Generative Agents (2023) legt den Wert von Erinnerung, Reflexion und Planen dar; allein Text einer Absicht ersetzt jedoch keine Handlung. Für unsere bestehende Mind-Schicht zuerst private, tatsächlich beobachtete Ereignisse und bestätigte Outcomes in die Entscheidungsanfrage geben; überholte, abgelehnte und fehlgeschlagene Intents erklären. Danach erst echte mehrschrittige Bewohnerziele und soziale Gespräche. Provider-End-to-End nur nach nutzerseitig bereitgestellten Credentials und explizitem Maximalbudget; Token- und Kostenauswertung müssen vorher belastbar sein.

**P5 – Kooperative Stadtentwicklung erst nach geschlossener Alltagskette.** Soziale Nahrungshilfe, nachvollziehbare Beziehungen und gemeinsame Beschlüsse gibt es teilweise bereits. Ein Bauauftrag ist ein guter späterer Vertical Slice: Zustimmung → Ressourcen → Arbeitsminuten am Ort → autorisierter Welt-Patch → tatsächlich benutzbares Objekt. Nicht einen zweiten Stadt-Simulator neben der einzigen aktiven Welt errichten.

### Warum nicht einfach sofort PIBT oder WHCA* übernehmen?

Für viele gleichzeitig bewegte Figuren auf Kachelkarten sind **WHCA*** (kooperative, zeitfensterbasierte Reservierung) und **PIBT** (Prioritätsübernahme und Backtracking bei gegenseitigen Blockaden) nachgewiesene algorithmische Optionen. In einer Lebenssimulation mit derzeit sechs Bewohnern ist aber ein fehlerhaft unterbrochener Wasser- oder Essensauftrag schlimmer als ein gelegentlich suboptimaler Weg. Erst Messung von Engstellen/Deadlocks, dann ggf. eine **isolierte** Erweiterung der Routenplanung mit identischen Weltzuständen und einem Benchmark gegen V3 – kein Umbau auf Verdacht.

## 4. Recherchierte Referenzen (nicht mit Projektbefunden verwechseln)

- D. Silver, *Cooperative Pathfinding*, AIIDE (2005): https://ojs.aaai.org/index.php/AIIDE/article/view/18726 — WHCA* und kooperative Wege.
- K. Okumura et al., *Priority Inheritance with Backtracking*, IJCAI (2019): https://ijcai.org/proceedings/2019/76 — iterative Mehragenten-Wege unter Engstellen.
- J. Orkin, *Three States and a Plan: The AI of F.E.A.R.*, GDC (2006): https://gdcvault.com/play/1013459/Three-States-and-a-Plan — Ziel- und Aktionsplanung als bewährtes Spiele-KI-Muster, kein Drop-in-System.
- J. S. Park et al., *Generative Agents*, UIST (2023): https://research.google/pubs/generative-agents-interactive-simulacra-of-human-behavior/ — Erinnerung/Reflexion/Planung für glaubhafte Charaktere.
- J. Lin et al., *ASIWorld: Benchmarking Autonomous Agents in a Persistent Survival Sandbox*, arXiv (Oktober 2026): https://arxiv.org/abs/2610.14807 — persistente Charakterzustände und **verifizierte langfristige Ausführung**, vorläufige Forschungsarbeit; keine Qualitätsgarantie für unser Projekt.
- *Validation is the central challenge for generative social simulation* (2025): https://pmc.ncbi.nlm.nih.gov/articles/PMC12627210/ — externer Review als Erinnerung, dass glaubhaft aussehende Agenten noch keine validierte Sozialsimulation sind.

## 5. Explizit nicht gemacht

- Kein produktiver/privater SQLite-Spielstand geöffnet oder überschrieben.
- Keine zweite Welt oder stille Migration.
- Keine neue KI-Anbieteranfrage, keine API-Kosten.
- Keine riskante Replay-COW-Änderung ohne Äquivalenztests.
- Kein vollständig abgeschlossener 72h-Multiseed-Langlauf behauptet.

## 6. Abschlusskontrolle des ausgelieferten Projektpakets

- Auf dem **unveränderten ausgelieferten Runtime-Code**: `npm run verify:boundary` und `npm run verify:world` bestanden; `npm run test:world` **39/39**, `npm run test:foundations` **6/6** und `npm run test:regression` **24/24**, zusammen **69/69**.
- `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs`: **13/13** bestanden, ausschließlich Stub-Provider.
- Python-Diagnosesuites: **8/8** bestanden.
- ZIP frisch entpackt: `node tools/check-runtime-build.mjs` meldete **104/104 Build-Fingerprints OK**. Mit einer separaten temporären Test-SQLite und deaktivierter externer KI startete `launcher.mjs`; `GET /` sowie `GET /api/state` antworteten HTTP **200**. Der temporäre Prozess wurde ordentlich beendet.
- Es wurde **kein neuer** `npm run build` ausgeführt, weil an TypeScript in diesem Durchgang nichts geändert wurde und die Runtime-Fingerprint-Identität für die Testjournale erhalten bleiben soll. Die kompatible gebündelte JS-Runtime wurde geprüft, nicht neu übersetzt.
