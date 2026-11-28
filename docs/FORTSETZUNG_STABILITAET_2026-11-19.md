# AI Living World · Fortsetzung / deterministisches Journal (19.11.2026)

## Tatsächliche Ausgangslage

Direkte Weiterarbeit auf dem gelieferten Archiv `AI_Living_World_Weiterentwicklung_2026-11-19.zip`. **Es gibt keinen vorhandenen Nutzer-Spielstand.** Eine SQLite-Welt wird beim ersten regulären Start erzeugt; spätere Starts setzen sie dann fort. Alle hier geprüften Spielstände sind **eigene temporäre Test-Fixtures**, nicht der Spielstand des Nutzers. Weltkennung `ai-living-world-main` bleibt unverändert. Keine neue Weltvariante, Migration, UI-Engine oder externe Provider-Anfrage.

## Reproduzierte und korrigierte Fehler

1. **Zeit-Kommandos verloren nach Cold Reopen die deterministische Kausalkennung:** `simulation/sandbox-web/server.mjs` generierte `HostTimeAdvanced`-Idempotenzschlüssel mit einem Prozesszähler und einem beim Start wechselnden Versionssuffix. Vergleich von 20 Minuten am Stück gegen 10 + Cold Reopen + 10: **Vor der Korrektur** identischer Welt-Hash, aber unterschiedliche `causationId` und `command_key` im Ereignisjournal. **Nach der Korrektur** wird der Schlüssel aus `seed` und der kanonischen *Ziel-Simulationsminute* bestimmt. Der neue Test `sandbox-web/restart-determinism.test.mjs` vergleicht alle kanonischen Ereignisse (nur `recordedAt` als nichtdeterministische Wandzeit ausgelassen) und die SQL-Command-Keys. Zunächst nachgewiesen **FAIL**, danach **PASS**. Dieselbe Welt und dieselbe autorisierte Command-Schnittstelle bleiben bestehen.
2. **Unbekannter Modellprovider konnte zuvor eine Absicht registrieren, bevor er zurückgewiesen wurde:** In `mind/service.mjs` fand die Provider-Allowlist-Prüfung erst *nach* `POST /api/cognition/intent` statt. Der neue Negativtest mit gültigem `ROAM:lea` und unzulässiger Provider-Herkunft registrierte zunächst fälschlich eine ausführbare Absicht (**FAIL**). Nun wird die Provider-Herkunft **vor jedem Intent-POST** validiert (**PASS**); keine neue Provider-Anbindung oder Schlüssel wurden benötigt.
3. **Mehrere faire Seed-Runden in einer einzigen beschränkten Prüfinvokation brachen ab:** `verify-long-run.mjs` erwartete für jeden Seed-Aufruf `elapsed===0`, wenn `--resume` nicht gesetzt war. Nach Runde 1 wurden dieselben Seeds zu Recht erneut geöffnet, aber fälschlich mit `Fresh fixture must not contain simulated history` abgewiesen (**FAIL**). Jetzt gilt die Freshness-Prüfung nur beim allerersten Öffnen eines Seed-Journals ohne überprüften Manifest-Checkpoint (**PASS**). Regression `verify-long-run-fairness.test.mjs` prüft zwei vollständige Runden in einer einzigen Invokation.

## Prüfkosten – ohne Integritätsverkürzung

Im Langlauf-Skript wurden doppelte Komplett-Audits an **identischen, unveränderten** Checkpoints vermieden: Nach einer vollständigen `verify()` wird deren Ergebnis für den Manifestabgleich und die unmittelbar folgende Ressourcenbilanz übernommen. Nach einem Cold Reopen wird die neu geöffnete Welt **erneut vollständig** verifiziert; erst *dieses* Ergebnis wird an der unveränderten Kontrollposition wiederverwendet. Keine Prüfung eines neu fortgeschriebenen Journals wird übersprungen. Der Audit-Nachweis kommt weiterhin aus dem kanonischen WorldStore, nicht aus einer zweiten Datenstruktur.

**Gemessen, Seed 17, 240 Simulationsminuten, identische Runtime:**

| Zustand | Gesamt | HTTP-Advance | Journal-Audit | Cold Reopen | Ereignisse | Welt-Hash |
|---|---:|---:|---:|---:|---:|---|
| Vor Runner-Optimierung | 67,8 s | 17,88 s | 40,27 s | 9,33 s | 1.823 | `14340cfcece06274ae0e59f5542e8d1ff897a40ba8ab10ad7ddda5dbf7cb81bd` |
| Nach Runner-Optimierung | 53,6 s | 18,28 s | 25,61 s | 9,42 s | 1.823 | exakt identisch |

Das sind ~21 % weniger **Testgesamtdauer**, nicht 21 % mehr Spielsimulation-Performance. Die ursprüngliche Live-Frame-Optimierung aus `PERFORMANCE_STABILITAET_2026-11-19.md` bleibt separat dokumentiert. Ein 240-Minuten-Journal-Audit und Cold Reopen bestanden; die endlichen Nahrung-, Wasser- und Geldbilanzen waren konsistent.

## Resumierbare 72h-Suite – belegter Teilstand

Getestet: `--minutes 4320 --seeds 17,41,73 --chunk-minutes 60 --state-dir <neues tmp-Fixture> --max-steps 6`, danach separate Wiederaufnahme mit `--max-steps 3 --resume`.

| Seed | Belegte Simulationsminuten | Journalversion | geprüfter World-Hash |
|---|---:|---:|---|
| 17 | 180 / 4.320 | 1.387 | `98d263c84d45583193effdf0f1af6a01df6bbc5baf4cb977592b6435a1cfdd0b` |
| 41 | 180 / 4.320 | 1.372 | `8250b21258565ef025151bbac6b9dd40ec3b8321bb680090fbb0eff6136d394e` |
| 73 | 180 / 4.320 | 1.438 | `da4287ac18463810bb35bbfed79f76556fb3da888a4cb7c6d48d415f72e1f49f` |

**Status: PARTIAL (540 von 12.960 Seed-Minuten), KEIN 72h-PASS.** Anschließend wurden alle drei Journale mit `--resume --verify-only` neu geöffnet, vollständig geprüft und **ohne Änderung des SHA-256-Hashes der SQLite-Dateien** geschlossen; 3/3 `VERIFIED`, weiterhin `PARTIAL`. Eine frühere Fixture wurde durch die nachgewiesene Mehr-Runden-Fehlermeldung gestoppt. Nach der Korrektur wurde ausschließlich eine **neue temporäre Test-Fixture** verwendet; kein fremder Spielstand verändert. Ein abschließendes Journal-Replay, längerer Ressourcen-/CPU-Verlauf und echte KI-End-to-End-Requests fehlen weiterhin.

## Nachgewiesener Teststand dieser Fortsetzung

* `cd simulation && npm run check`: **53/53 PASS** (23 World-/Host-, 6 Foundations-, 24 Regressionstests; TypeScript-Build und Boundary-/Identity-Verifikation zusätzlich bestanden).
* `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs`: **13/13 PASS**, alle Provider-Antworten gemockt.
* Drei Langlauf-Skripttests: **4/4 PASS** (Resume, Fälschungsabwehr, Fairness über mehrere Seed-Runden). Die neuen Negativtests waren vor der jeweiligen Korrektur nachweislich rot.
* `--verify-only` nach dem 180-Minuten-Mehrseed-Checkpoint: **3/3 VERIFIED**, unveränderte Datenbankdateien.

## Ausführbare Regressionen

```bash
cd simulation
npm run check
node --test --test-concurrency=1 scripts/verify-long-run-resume.test.mjs scripts/verify-long-run-fairness.test.mjs scripts/verify-long-run-audit.test.mjs
cd ..
node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs
```

Die Tests benötigen keine API-Credentials. Nie aus einer fehlenden Provider-Verbindung oder einer bloß registrierten Absicht einen echten Handlungserfolg ableiten. Historische Bestandsdokumente sind nicht automatisch aktuelle Testbelege.

## Nächste Gates

* **72h × 3** bis zum tatsächlichen PASS fortführen; getrennt HTTP-Fortschritt, komplettes Journal-Replay, Cold Reopen, Speicher und steigende Laufzeit protokollieren. Jeder Seed muss die komplette Zeit *ohne Datenbankreset* bestehen.
* Mind-End-to-End mit echter Modellantwort nur nach bereitgestellten Credentials und ausdrücklichem Kostenlimit. Das heutige Ergebnis ist **ausschließlich Mock-Integration**, keine erfolgreiche externe Anfrage.
* Lebensnähe jenseits sicherer Grundbedürfnisse: dauerhafte Nahrungsbeschaffung, vielfältige autonome Entscheidungen und bestätigte soziale Interaktionen erst anhand von Ereignissen beweisen, bevor Features erweitert werden.
