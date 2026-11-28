# AP06.9a/b – Performance-Baseline und getrennte Abschlussprüfung

Status PARTIAL (kein Performance-Release). Runtime und produktive Regeln unverändert. Node 22.16.0, Linux-Container. Sechs serielle 60-Minuten-Läufe (je zweimal Seeds 17, 41, 73) mit `open-interests`: vollständiger SQLite-Replay und Kaltstart, alle Proofs identisch zu den historischen AP06.8-Berichten. Rohberichte und Summary unter `verification/ap06-9ab/`.

| Phase | Median Wall ms | Median CPU ms |
|---|---:|---:|
| Simulation einschließlich Beobachtung | 3189.5 | 3876 |
| Strikte Prüfung vor Schließen | 1047 | 1389.5 |
| Kaltstart | 1051 | 1356.5 |
| Strikte Prüfung nach Öffnen | 897 | 1063.5 |

Median der Summe der drei Prüf-/Wiederherstellungsphasen 3074 ms. Zwei Wiederholungen je Seed sind eine erste Referenz, keine statistisch robuste Benchmarkreihe. Keine CPU-Isolation, kein Speedup nachgewiesen. RSS/Heap an Phasengrenzen sind keine Spitzenmessungen, DB/WAL/SHM sind physische Dateigrößen, nicht logische Journalgröße. Bestehende Dispatcher-Messungen bleiben enthalten.

## Nutzung

Vom Projektroot, normale vollständige Referenz (zweimal pro Seed, seriell):

```sh
for rep in 1 2; do
  for seed in 17 41 73; do
    node simulation/scripts/verify-free-practice.mjs --minutes 60 --seed "$seed" --mode open-interests > "baseline-$seed-$rep.json" || exit 1
  done
done
```

Längere Simulation zuerst ohne abschließendes Vollreplay:

```sh
node simulation/scripts/verify-free-practice.mjs --prepare --minutes 180 --seed 17 --mode open-interests > prepared.json
```

Ergebnis `PARTIAL`, `SIMULATION_COMPLETE_AUDIT_PENDING`, enthält den automatisch angelegten OS-Temp-Fixturepfad. Separater Prozess (Pfad aus vorbereiteter Ausgabe):

```sh
node simulation/scripts/verify-free-practice.mjs --audit-dir "$(node -p 'require("./prepared.json").fixtureDir')" > audited.json
```

Nur frisch erzeugte Test-Fixtures unter dem OS-Temp-Verzeichnis; kein produktiver Spielstand. Fixture enthält geschlossenes SQLite-Journal und atomar geschriebenen Marker mit Runtime-/Node-Fingerprint und beobachteten Projektionen. Nur nach erfolgreicher strikter Prüfung, erneutem Öffnen und identischem Proof wird `OBSERVED` ausgegeben. Auditfehler lassen das Fixture bestehen, so dass die Prüfung wiederholt werden kann. Nach Ende die eigene temporäre Test-Fixture manuell löschen. Der normale One-shot-Modus behält sein Cleanup. Die getrennte Variante besitzt vor dem ersten Schließen noch keinen vollständigen Replay-Proof, sondern vergleicht Frame und Projektionen; beide Vollprüfungen erfolgen nach Wiederöffnung. Testmarker ist kein manipulationssicheres Archiv und ersetzt keine kanonische Prüfung. Keine Fortsetzung mitten im Simulationsvorschub: dafür müssen Host-Zwischenzustände, Messakkumulatoren und deterministische Fortsetzung gesondert abgesichert werden.

## Nachweis

- Acht Tests des bestehenden QUICK-Prüfläufers bestanden, einschließlich Ablehnung falscher Runtime-Version, veränderten Frames, unzulässigen Fixturepfads und erfolgreicher Wiederholung der Auditphase. 12-Minuten-Direktlauf und getrennter Lauf liefern identischen Proof und ausgewählte Projektionen.
- Tatsächlich getrennte Prozesse für 180 Minuten Seed 17; Vergleich mit neu ausgeführtem ununterbrochenen 180-Minuten-Referenzlauf: Proof, Finalzustand, Zeitbudget, Outcomes, Interessen, Erinnerungen, Bewegungsaudit, Abbrüche, Freizeitbelege und Samples exakt gleich. 1366 Ereignisse, Hash `620d86fceee3c721c6c28103a2f0cd6f5411b7af880c9abc9774f97d956e9e4a`.
- Architektur und Paketgates siehe `verification/ap06-9ab/gates.txt`.

Offen: vollständiges QUICK/FULL, 360-Minuten-/24h-/72h-Abnahme, echter unterbrechbarer Simulationsvorschub, isolierte CPU-Profile pro Phase, systematische Zähler für Navigation/Recall/Validierung/Transaktionen, Peaks, räumliche Optimierung, Mac-Abnahme. AP06.8-Erholungsprobleme unverändert.
