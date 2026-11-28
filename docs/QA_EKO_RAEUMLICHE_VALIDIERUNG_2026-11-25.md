# AP06.9c – Lokale Validierungsindizes (Teilabnahme)

## Umsetzung
Nur `simulation/src/core/domain-local-space.ts` und daraus erzeugte JS-Runtime fachlich geändert. `validateLocalSpace` indiziert stationäre Sperrkacheln inklusive aktueller geschlossener Türen einmal je Aufruf; der bisherige Schlüssel bleibt gleich. Die vier lokalen Aufgabenarten EXIT, SENSE, STEP und PLAN werden bei Bedarf in einer verschachtelten Map nach Aufgabentyp/Akteur gezählt. Exakte Anzahlen, verwaiste Aufgaben, Belegung, Zonen, Sicht, Konfigurationsprüfung und sonstige Prüfungen bleiben erhalten. Kein persistenter Cache, kein neues Zustandsfeld, keine neuen Rechte, keine geänderte Navigation oder Entscheidungsregel. Alle Indizes werden nach dem Aufruf verworfen. Grundlage ist der bestehende Vertrag eines gültigen, während der Prüfung nicht mutierten Zustands.

## Abnahme
- Fünf neue Gegenproben gegen Hindernis-/Türänderungen, Kollisionsschutz, Queue-Änderungen und auf Bewohner bezogene Aufgabenanzahl; 5/5 sowohl auf Referenz als auch neuer Runtime. Erster Testversuch erwartete beim fremden verwaisten Task einen zu spezifischen Fehlertext; korrigiert, Referenz und neue Runtime akzeptieren denselben Schutzvertrag.
- 21/21 gezielte Tests einschließlich neuer Gegenproben, COW-Replay, kooperativer Navigation, Autonomiestabilität und beiläufiger Wahrnehmung. Neue Tests in QUICK/FULL registriert, gesamte Profile noch offen.
- 12 freie 60-Minuten-Läufe (`open-interests`, Seeds 17, 41, 73, je 2 Wiederholungen je Stand, wechselnde Reihenfolge); alle OBSERVED mit striktem Replay und Kaltstart. Sechs Paare mit exakt gleichen Proofs und 12 weiteren Feldern (Konfiguration, Initial-/Endzustand, Stichproben, Zeitbudget, Bewegungsbericht, Abbrüche, Abschlüsse, Freizeit, Erinnerungen, Interessen). Keine Behauptung allgemeiner Verhaltensgleichheit außerhalb der Abnahme.
- Build erfolgreich unter Node 22.16.0 und globalem TypeScript 5.8.3, Lockfile verlangt 5.9.3. 127 Module im Build-Fingerabdruck; acht Prüfungen PASS.

## Messung
Isolierter Mikrolauf: dieselbe synthetische P07-Fixture mit 6 Personen, 1047 Hindernissen, 17 Türen, 12 lokalen Aufgaben; 500 Warmup-Aufrufe je Implementierung, 7 wechselnde Messblöcke à 500 Aufrufe je Variante. Median 418,19 → 127,28 Mikrosekunden pro Validierung (−69,56 %). Kein Benchmark der gesamten Engine, keine höhere Bevölkerung gemessen.

Gepaarte freie Kurzläufe, Median der Wandzeiten über sechs Läufe je Stand:

| Phase | Referenz | Optimiert | Veränderung |
|---|---:|---:|---:|
| Simulationsvorschub | 3179 ms | 2544,5 ms | −19,96 % |
| Zwei strikte Verifikationen + Kaltstart | 3056 ms | 2287 ms | −25,16 % |
| Summe aller gemessenen Phasen | 6858 ms | 5052,5 ms | −26,33 % |

Rohberichte und Vergleich unter `docs/verification/ap06-9c/`. Kurze Läufe auf gemeinsam genutzter Umgebung, einzelne frühe Vergleichsläufe überlappten mit kurzen Test-/Inspektionsaktivitäten; keine isolierte CPU-Messung. Zahlen sind vorläufig, keine Garantie für 24h/72h oder Mac. Mikromessung nach Abschluss der freien Vergleiche. Reproduktion: `node simulation/scripts/benchmark-local-validation.mjs /pfad/zum/gebauten/AP06.9b`.

## Offen
QUICK, FULL, größere Population, Mehrtage-A/B, Mac, Kill-Recovery aus AP06.9b. Kein persistenter Rastercache, keine Pfadfindungsoptimierung. Nächste Priorität: Kosten der Rasteraufbereitung und Wegvorschau separat messen, statische Geometrie nur mit belastbarem Invalidierungsvertrag wiederverwenden. Falls kein zusätzlicher messbarer Gewinn: zu AP06.9d (Interessenprojektion/Recall) übergehen. Keine neue Verhaltensregel.
