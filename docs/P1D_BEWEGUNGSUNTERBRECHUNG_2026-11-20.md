# P1d: Laufende Wege unterbrechen und Aufgaben fortsetzen

Stand: 20. November 2026. Grundlage: P1c. **Keine neue Welt, keine Migration, keine bestehende SQLite-Datei verändert.**

## Änderung

Ein `MOVE_LOCAL` wird bisher bis zur Ankunft oder einem Wegfehler ausgeführt. P1c konnte bereits aufgabenseitig pausieren; eine Person mit `localGoal` durfte jedoch keine neue Nahrung oder Toilettenroute beginnen.

**Neue kanonische NPC-Aktion `INTERRUPT_LOCAL` und Domain-Ereignis `LocalMoveInterruptedV1`:**

- Das SDK prüft eine tatsächlich laufende lokale Bewegung, die angegebene **reale** Hunger- bzw. Pflegebedürfnislage, den Eigentümer und Ausschlüsse (reservierter Sanitärweg, laufende Personensuche, ausstehender Ortswechsel). Grundlose oder wiederholte Stopps werden zurückgewiesen.
- Der bestätigte Aufenthaltsort bleibt unverändert. Nur das aktive Ziel und die zugehörige `LOCAL_STEP`-Aufgabe werden entfernt. Getragene Lebensmittel, Gartenminuten, Auftragsfortschritt, Zeit und Eigentum werden nicht zurückgesetzt.
- Der Host stoppt ausschließlich erkennbare **Aufgabenwege** (Schreibtisch, Gartenbeet, Nachschubdepot beziehungsweise Ablieferstelle) bei einer **erreichbaren** dringenden Alternative. Er stoppt weder beliebige Erkundungen noch Sanitär- oder Essensumwege. Eine Versorgung mit der letzten verfügbaren Lieferung wird nicht durch einen unerfüllbaren Essenswunsch blockiert.
- Danach benutzen Essen und Toilettengang die bestehenden Fachaktionen. Das ursprüngliche Arbeits-/Garten-/Transportvorhaben verbleibt im WorldStore und wird nach Entlastung erneut eingeplant.
- Der öffentliche Journal-Read-Model und das Dashboard beschreiben die Unterbrechung mit bestätigter Kachel und Grund. `FOOD` und `CARE` werden nicht als Mahlzeit oder abgeschlossene Pflege ausgegeben.

Geändert: `simulation/src/core/domain-local-space.ts`, `domain-v2.ts`, `read-models/domain-public.ts`, zugehöriger `simulation/dist`-Build und Fingerabdruck, `simulation/sandbox-web/server.mjs`, neu `travel-interruption-policy.mjs`, neu `travel-interruption.test.mjs`, `dashboard/semantics.mjs` und `dashboard/semantics.test.mjs`.

## Gezielte Prüfungen, keine breite Baseline

- Neue `travel-interruption.test.mjs`: 3 Fälle einschließlich WorldStore-Kommandovalidierung, unveränderter Kachel und Aufgabe, Erkennung einer echten unterbrochenen Arbeitsexpedition, darauf folgender Küche und belegter Mahlzeit, Toilettenweg, Rückkehr an den Schreibtisch, **25 bestätigte Arbeitsminuten**, **24 EUR** Auszahlung und bitgenauem `world.verify()` nach kaltem Wiederöffnen. Das längere Testszenario umfasst **201 Simulationsminuten**, beginnt auf P07 bei Minute 480 und nutzt eine eigene temporäre SQLite-Datei.
- Sicherheitsfall: keine Unterbrechung einer beliebigen Bewegung oder der letzten laufenden Lebensmittellieferung zugunsten nicht vorhandener Nahrung.
- Gezielter Altstand: `task-interruption.test.mjs` (4), `task-recovery-policy.test.mjs` (7), `restart-determinism.test.mjs` (1), `dashboard/semantics.test.mjs` (3).
- TypeScript kompiliert; Runtime-Fingerabdruck, Boundary und Prüfung auf genau eine aktive Welt bestanden.

**Nicht durchgeführt:** breite Test-Baseline, Mehrseed-72h-Test, Provider-Aufruf, interaktive manuelle UI-Abnahme. Die bestehenden P06-Grundregeln und alten Ereignisse werden nicht umgeschrieben; der neue Unterbrechungspfad wurde gezielt mit P07 nachgewiesen.

## Reproduktion (Projektstamm)

```sh
node --test --test-concurrency=1 simulation/sandbox-web/travel-interruption.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/task-interruption.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/task-recovery-policy.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/restart-determinism.test.mjs
node --test dashboard/semantics.test.mjs
node tools/check-runtime-build.mjs
(cd simulation && node scripts/verify-boundary.mjs && node scripts/verify-current-world.mjs)
```

## Bewusste Grenze

Die Unterbrechung greift an einer **bestätigten Kachel nach dem nächsten ausgeführten Scheduler-Schritt**, nicht innerhalb einer laufenden atomaren Kachelbewegung. Ein bereits reservierter Sanitärweg wird nicht gecancelt. Änderungen an allgemeinen Erkundungswegen, Navigation ohne erkennbaren Task und längerfristiger Versorgung werden getrennt angegangen. Der Host wählt bei einem Engpass aktuell nur eine erreichbare Alternative; eine universelle Prioritäts- und Fairnessgarantie folgt daraus nicht.
