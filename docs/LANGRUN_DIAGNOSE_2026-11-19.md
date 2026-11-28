# AI Living World · zusätzlicher 72h-Multiseed-Langlauf (19.11.2026)

## Grundlage und unveränderte Grenzen

Ausgangspunkt ist exakt `AI_Living_World_Stabilitaet_Fortsetzung_2026-11-19.zip`. Es gibt **keinen vorhandenen Nutzer-Spielstand**. Getestet werden drei ausdrücklich zu diesem Zweck neu erzeugte, isolierte SQLite-Fixtures der einen kanonischen Welt `ai-living-world-main` – je Seed ein Journal. Das Projektpaket enthält keinen dieser Test-Spielstände; eine getrennte Test-Fixture kann zur Weiterprüfung bereitgestellt werden.

Ziel unverändert: 72 Stunden (4.320 Minuten) pro Seed 17, 41, 73, vollständige Replayprüfung jedes 60-Minuten-Abschnitts, Wiederaufnahme aus demselben SQLite-Journal, Ressourceninvarianten, am Schluss Cold Reopen. Die bisherigen Teilresultate dürfen **nicht** als 72h-Abnahme bezeichnet werden. Es gab keine externe KI-/Provider-Abfrage.

## Neue Diagnostik

- `tools/report_longrun_evidence.py`: öffnet ausschließlich lokale Test-Fixtures `mode=ro` und `PRAGMA query_only=ON`, liest kanonische `worlds`/`events` und gibt pro Bewohner gemessene Bewegung, bestätigte Nahrungsentnahme und Mahlzeiten, abgeschlossene Kontakte, aktuellen abgeleiteten Hunger und Lagerbestände aus. Journalereignisse und Weltversion müssen bezüglich ihrer Anzahl übereinstimmen. Der Prüfbericht behauptet ausdrücklich **keinen** unabhängigen Replaybeweis und prüft beim Manifest nur Minute/Version – der kryptografische Hash wird vom vorhandenen kanonischen `--verify-only`-Prüfer überprüft.
- `tools/test_report_longrun_evidence.py`: drei fokussierte Regressionstests für nachgewiesene statt bloß vorgeschlagene Aktionen, bytegenau unveränderte SQLite-Datei nach Lesen, Ablehnung von Ereigniszählerabweichungen und Ablehnung verlinkter Datenbankdateien.
- Keine neue Engine, keine zweite Spielwelt, keine Modifikation der Simulation oder der vorhandenen Entscheidungsregeln. Der produktive Datenfluss bleibt unverändert.

## Ergebnis und offene Probleme

Die konkreten Simulationsminuten, Ereigniszahlen und vollständigen Testergebnisse siehe abschließende Tabelle unten. Die Routineprüfungen untersuchen Ressourcen-Erhaltung, nicht das tatsächliche Wohlbefinden jedes NPC. Die neue Ereignisdiagnostik deckt frühzeitig Bewohner mit kritischem Hunger trotz vorhandener Vorräte auf. **Eine bloße Bewegung ist keine Mahlzeit**; der Zustand bleibt ein offener funktionaler Befund. Es wäre unredlich, dies allein aus grünen Journalaudits als gelöste Grundversorgung zu bezeichnen.

**Unverändert offen:** 4.320 Minuten je Seed, endgültiger Cold-Reopen-Hash nach Zielerreichung, verlässliche längere Versorgung, echte (nutzerautorisierte und kostenlimitierte) externe KI-Anfrage. In dieser Fortsetzung werden keine Credentials oder Kosten erzeugt.

## Reproduktionsbefehle

```bash
cd simulation
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --chunk-minutes 60 --state-dir /tmp/MEIN-NEUES-TEST-FIXTURE --max-steps 3
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --chunk-minutes 60 --state-dir /tmp/MEIN-NEUES-TEST-FIXTURE --max-steps 3 --resume
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --chunk-minutes 60 --state-dir /tmp/MEIN-NEUES-TEST-FIXTURE --resume --verify-only
cd ..
python3 tools/report_longrun_evidence.py /tmp/MEIN-NEUES-TEST-FIXTURE
python3 -m unittest discover -s tools -p 'test_report_longrun_evidence.py'
```

**Wichtig:** Das Fixture-Verzeichnis muss beim allerersten Aufruf neu und vollständig unter `/tmp` liegen. Bei Fortsetzung immer `--resume` benutzen, niemals das bestehende Fixture-Verzeichnis überschreiben. Der Runner schützt außerdem die Runtime mit einem Code-Fingerprint.

## Tatsächlicher Abschlussstand

**PARTIAL – kein 72h-PASS.** Zwei separate Prüfinvokationen wurden erfolgreich abgeschlossen:

- Frischer Test: `--max-steps 15` ergab **300 Minuten pro Seed**, 15/15 geprüfte 60-Minuten-Abschnitte.
- Dieselben drei SQLite-Journale mit `--resume --max-steps 12` wieder geöffnet: **540 Minuten pro Seed** und weitere 12/12 geprüfte Abschnitte, also insgesamt **1.620/12.960 Seed-Minuten** (12,5 %).
- Jedes Segment enthielt `world.verify()` (vollständiges kanonisches Journal-Replay) und die bisherigen Ressourcen-Erhaltungsregeln; beide Invocationen meldeten `PARTIAL` mit Exit-Code 0. Die Resume-Prüfung am Beginn des zweiten Aufrufs bei 300 Minuten war erfolgreich.
- Die später manuell gestartete separate `--verify-only`-Prüfung bei 540 Minuten bestätigte Seed 17. Bei den weiteren Seeds wurde sie durch die Ausführungszeitgrenze unterbrochen; für 41/73 wird **kein zusätzlich abgeschlossener Cold-Reopen-Verify bei Minute 540 behauptet**. Original-SQLite-Dateien waren nach dieser Unterbrechung sha256-identisch zur vorherigen Version. Ein SQLite-Backup aller drei Journale wurde separat erstellt und auf `PRAGMA integrity_check=ok`, Marker-Minute/Version und Ereignisanzahl geprüft. **SQLite-integrity_check ersetzt kein kanonisches Replay.**

| Seed | Geprüfte Minuten / 4.320 | Ereignisse | bestätigte Mahlzeiten | kritischer Hunger | Vorrat Kühlschrank |
|---|---:|---:|---:|---|---|
| 17 | 540 | 3.756 | 5 | Tim: 91/100, 0 Mahlzeiten | 4 Äpfel, 3 Brote |
| 41 | 540 | 3.759 | 5 | Tim: 91/100, 0 Mahlzeiten | 4 Äpfel, 7 Brote |
| 73 | 540 | 3.783 | 5 | Nora: **100/100, 0 Mahlzeiten** | 3 Äpfel, 4 Brote |

Diese Angaben sind bestätigte Ereignisse des Journals, keine Absichten. Bei Seed 73 hat Nora **442 bestätigte Bewegungsschritte**, aber keinen bestätigten Lebensmitteleintrag `EAT` oder `TAKE` nach neun simulierten Stunden. Das ist ein **reproduzierbarer funktionaler Versorgungsbefund** trotz gültigem Ressourcen- und Journalaudit. Die Entstehungsursache wurde noch nicht als einzelne fehlerhafte Codezeile nachgewiesen. Ein naheliegender Kandidat ist, dass `decideFoodIntent` bei aktivem lokalen Wegziel `null` zurückgibt, während autonome Ortsziele weiter stattfinden; sichere Prioritäts-/Unterbrechungsregeln benötigen jedoch separate, fokussierte Tests vor einem Eingriff.

Leistung, Seed 17: Stündlicher `/api/advance`-Aufruf blieb bei 60 Minuten ~4,34 Sekunden und bei 540 Minuten ~4,94 Sekunden. Die vollständige Einzel-Journalprüfung stieg im selben Verlauf von ~1,59 auf ~13,13 Sekunden. Diese Messwerte gelten für den Runner und belegen **kein** 72h-Profil.

**Tatsächlich grüne Tests dieser Fortsetzung:** `npm run check` (53/53), Mind-/Dashboard-Tests (13/13), Langlauf-Runner-Tests (4/4), neue Ereignisauswertungs-Tests (3/3). Alle Provider-Tests wurden ohne echte externe Requests durchgeführt.

**Reproduzierbare Anschlussarbeit:** Zuerst die Hunger-Priorisierung isoliert durch einen fehlschlagenden Regressionstest nachweisen, dann fokussiert reparieren und dieselben Seeds gegen eine neue, eindeutig fingerprint-gebundene Test-Fixture erneut prüfen. Bestehende Journale nie unbemerkt unter geänderten Simulationsregeln weiterlaufen lassen.
