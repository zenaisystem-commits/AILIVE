# AI Living World – Paket-/Runtime-Audit (19.11.2026)

**Basis:** Das vom Nutzer bereitgestellte Archiv `AI_Living_World_Sprint_S_Unchanged_Runtime.zip`. Die Archivbezeichnung ist kein nachgewiesener Entwicklungsstand: Im Bundle liegen Dokumente bis Sprint Q, während die ursprüngliche README Sprint E als aktuell ausgab. Wir haben keine externen Repositories/Spielstände übernommen.

## Korrigierte Befunde

1. **Fehlende Konfigurationsvorlage:** `simulation/.env.example` wurde in README und Starthilfe referenziert, war aber nicht im ZIP. Jetzt vorhanden, mit leerem Schlüssel und lokaler Einstellung. Keine Zugangsdaten ergänzt.
2. **Schutz vor unbeabsichtigten API-Anfragen:** `mind/service.mjs` setzte den Tageszähler bei *jeder* Lesestörung, selbst bei beschädigter JSON-Datei, auf null. Jetzt gilt Fail-Closed bei kaputter/unlesbarer Datei, lediglich eine wirklich fehlende Datei startet mit null; gültige Vortagesdaten dürfen regulär zurückgesetzt werden. Neuer Negativtest verhindert Modellaufrufe bei fehlerhaften Kontingenten. **Einschränkung:** Bei mehreren getrennt gestarteten Mind-Prozessen ist die JSON-Datei kein transaktionaler globaler Zähler; nicht als harte Kostenobergrenze verstehen.
3. **macOS-Starter:** `Starten.command` hat jetzt ausführbare Berechtigungen und prüft die Mindestversion von Node; das Paket bewahrt die POSIX-Bits. `launcher.mjs` beendet den gestarteten HTTP-Dienst, falls die anschließende Mind-Initialisierung scheitert.
4. **Paketaufbau:** Die mitgelieferte, leere `mind/data/quota.sqlite` (generierte Laufzeit-Datenbank) wurde nur in dieser Arbeitskopie entfernt. Keine vorhandene Nutzerwelt oder produktive Datenbank wurde geöffnet oder gelöscht. Der aktuelle Packprozess schließt persistente Datenbanken, lokale Umgebungen, Logs und Geheimnisse aus.
5. **Teststabilität:** `test:world` läuft mit `--test-concurrency=1`, um schwankende Ressourcenlast paralleler HTTP-/SQLite-Tests zu reduzieren. Dies ist **keine** nachgewiesene Laufzeit- oder Algorithmus-Korrektur des eigentlichen Simulationsmotors.
6. **Statuskommunikation:** Root-README, Startverweis und Statusindex auf den aktuellen, ausdrücklich begrenzten Nachweisstand angepasst.

## Nachweise dieser Prüfung

| Test | Ergebnis | Einschränkung |
|---|---|---|
| `cd simulation && npm run check` | 51/51 bestanden (21 Welt, 6 Grundlagen, 24 Regression) | Keine Browser-Screenshotprüfung |
| `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs` | 12/12 bestanden | Gemockte KI-Antworten, keine echte Provider-API |
| `node --test scripts/verify-long-run-resume.test.mjs scripts/verify-long-run-fairness.test.mjs scripts/verify-long-run-audit.test.mjs` (aus `simulation/`) | 3/3 bestanden | Kurze Wiederaufnahme-/Manifest-Prüfung |
| `node scripts/verify-long-run.mjs --minutes 60 --seeds 17,41 --chunk-minutes 60` | 2/2 Seeds, je 60 Simulationsminuten, PASS | Ein zuvor abgebrochener Versuch wegen äußerem Timeout; der unveränderte Wiederholungsversuch bestand. Kein Beweis für 72h-Stabilität |
| `node launcher.mjs` mit temporärer SQLite, deaktivierter externer KI, Port 0 | PASS; GET /api/state: Welt-ID, 6 Bewohner; Uhr +2 Minuten; SIGTERM sauber | Keine interaktive Screenshot-Abnahme; keine echte API |

## Weiterhin offen – Priorität vor neuen Features

- **72h-Langlauf nicht bestanden und nicht abgeschlossen.** Das Sprint-Q-Dokument weist Zeitüberschreitungen und nur 361/12960 Seed-Minuten nach. Der oben genannte erfolgreiche 60-Minuten-Retest ersetzt das nicht.
- Ursache der sporadischen Verzögerung/Blockierung bei langen Advance-/Replay-Phasen instrumentieren; Zeit für HTTP-Vorschritt, `verify()` und Reopen getrennt messen. Keine Simulationsregeln blind abschalten.
- Die KI-Integration mit gültigem, eigenem Key tatsächlich prüfen; Token-/Kostenmessung ist unvollständig. Dafür keine Zugangsdaten in das Paket schreiben.
- Die optionalen alten React-/FastAPI-Bereiche sind nicht Teil des Ein-Schritt-Starts und wurden weder modernisiert noch getestet. Sie sind keine zweite aktiv laufende Simulationswelt.
- Gameplay: echte dialogische Interaktion, subjektive Erinnerung, selbstständige Stadtentwicklung und nachhaltige Ressourcenwirtschaft sind nicht durch die jetzigen Tests als vollständig implementiert nachgewiesen.

## Unverändert

**Welt-ID** `ai-living-world-main`, ein kanonischer WorldStore, keine alternative aktive Welt, keine Spielstandmigration oder neue Startwelt. `simulation/data/world.sqlite` aus Nutzerinstallationen niemals durch Paketkopien ersetzen.
