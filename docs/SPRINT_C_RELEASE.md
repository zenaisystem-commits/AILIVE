# Sprint C – resumierbare, versionierte Langlaufabnahme

**Datum:** 17.11.2026 · **Basis:** Sprint B / einzige produktive Welt `ai-living-world-main`.

## Warum dieser Schritt

Der 90-Minuten-Lauf mit Seed 73, der zuvor einmal die externe Ausführungszeitgrenze überschritt, konnte in diesem Durchgang vollständig ausgeführt werden: 90 simulierte Minuten, ein Zwischenneustart bei Minute 60 und finaler Cold-Reopen, 702 Ereignisse, identischer World-Hash `9762d2f652822da46a5f829476ea4366e20588a8afe2efb5c4edf12438f11901`, keine fehlgeschlagene Ressourceninvariante. Gemessen wurden 35,54 Sekunden reale Gesamtausführungszeit. Damit ist ein *permanenter* Fehler bei Minute 60–90 nicht bestätigt; der vorige Timeout bleibt ein dokumentierter Umgebungs-/Performancebefund.

## Umsetzung

- `simulation/scripts/verify-long-run.mjs` verfügt jetzt über persistenten Testmodus: `--state-dir <ABSOLUTER_TEMP_PFAD>`, `--chunk-minutes 1..60`, `--max-steps N` und `--resume`.
- Jede Testwelt hat einen eigenen SQLite-Journalstand im **Testfixture-Verzeichnis**, nie in `simulation/data/`. Der Checkpoint enthält Seed, Ziel, Simulationsminute, Event-Version und World-Hash; beim Wiederöffnen ist das Journal maßgeblich und wird erneut geprüft. Eine Unterbrechung innerhalb eines Schrittes führt nicht dazu, dass ein Erfolg erfunden wird.
- Checkpoints enthalten einen SHA-256-Fingerprint des tatsächlich genutzten Runtime-Codes (`simulation/dist`, `sandbox-web` und Verifier); eine Fortsetzung mit verändertem Code ist aus Gründen des Replay-Vergleichs **verboten**.
- Ein schon vorhandenes Fixture-Verzeichnis wird ohne `--resume` nicht überschrieben. Seedliste oder Zieldauer beim Resume zu ändern ist unzulässig. Teilfortschritt wird als `PARTIAL` und nie als `PASS` ausgegeben.
- Neu: `npm run test:longrun:resume` mit einem echten unterbrochenen 2-Seed-Test, mehreren Neustarts, identischen Hashes sowie negativen Fällen (versehentliches Überschreiben, veränderte Testdauer, gefälschter Code-Fingerprint).

## Reproduzieren (Linux/macOS; Node.js >= 22.13)

```bash
cd simulation
npm run check
npm run test:longrun:resume
# Für stückweise 72h: einen NEUEN absoluten Pfad unter dem OS-Temp-Verzeichnis wählen.
# Beispiel: STATE_DIR="$(mktemp -d)/fixture" und diesen Pfad aufheben.
STATE_DIR="$(mktemp -d)/fixture"
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --chunk-minutes 60 --max-steps 1 --state-dir "$STATE_DIR"
# In derselben Version später fortfahren:
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 --chunk-minutes 60 --max-steps 1 --state-dir "$STATE_DIR" --resume
```

**Achtung beim Ausführen in kurzlebigen Arbeitsumgebungen:** Das Temp-Fixture-Verzeichnis bleibt nicht garantiert über neue Chat-/Container-Sitzungen erhalten. Um die Prüfung sitzungsübergreifend fortzuführen, müssen Testfixture-Verzeichnis und Marker gesondert archiviert und in einer neuen Sitzung unverändert unter dem erwarteten Temp-Pfad wiederhergestellt werden. **Diese Testdaten gehören NICHT in das veröffentlichte Projekt-ZIP.** Keine produktive SQLite-Datei benutzen. Das gespeicherte Fixture darf nur mit derselben Runtime-Fingerprint-Version weiterlaufen.

## Nachweisbare Tests

- `npm run check`: 47/47 bestanden, einschließlich TypeScript-Build und Architektur-/Weltverifikation.
- `node --test mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs`: 11/11 bestanden (externe Modelle weiterhin gemockt).
- `npm run test:longrun:resume`: 1/1 bestanden; darin mehrere echte Unterprozess-Läufe gegen Seeds 17 und 41, jeweils 4 simulierte Minuten in Segmenten.
- Seed 73 × 90 Minuten: vollständig bestanden inklusive Neustart und End-Hash; siehe Laufprotokoll `alw_sprintC_baseline_90.log` (nicht als dauerhafte Produktionsmetriken interpretieren).

**Nicht bestanden bzw. nicht ausgeführt:** 72h-/14-Tage-Multiseed-Langlauf, echter Gemini-API-Live-Test, vollständige historische SDK-Regressionssuite und Browser-Screenshot-Abnahme bleiben offen. Es wurde **noch keine neue soziale oder bauliche Funktion implementiert**.

## Nächster sinnvoller Schritt

1. 72h-Mehrseed-Lauf in festen Segmenten durchführen, Perf-Profil bei wachsendem Journal und dauerhafte Testfixture-Übergabe zwischen Durchläufen sicherstellen.
2. Bei stabiler Ressourcenbilanz den gemeinsamen NPC-Entscheidungs-Trace für Hunger, Arbeit, Sozialkontakte und Abbrüche prüfen.
3. Erst anschließend reale soziale Kommunikation und individuelle Erinnerung in derselben Welt integrieren. Die Fernvision bleibt: selbst erkannter Bedarf → Vorschlag → Zustimmung → Material/Transport/Arbeit → persistente Weltänderung → echte Nutzung.
