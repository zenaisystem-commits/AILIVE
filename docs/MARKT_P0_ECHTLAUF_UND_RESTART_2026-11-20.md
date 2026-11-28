# Markt P0 – echter P07-Haushalt, Wiederaufnahme und offene Abnahme

**Stand:** 20. November 2026. **Ausgangsbasis:** P0-Marktkauf-Profiling-Paket. **Ziel:** Freiwilliger Marktkauf nach normalem Bau und Warenlieferung, danach SQLite-Kaltstart und vollständiger Journal-Replay.

## Wirklich beobachtet (isolierte P07-Prüfwelt)

- Der ursprüngliche Durchlauf erzeugte eine neue P07-Welt ausschließlich in einem temporären Prüfverzeichnis. Der Markt wurde aus Lieferantenangebot, gemeinschaftlicher Zustimmung, realer Materiallieferung und bestätigter Bauarbeit erstellt; kein fertig konstruierter Stand und keine Waren wurden direkt in den Spielstand eingesetzt.
- Bis Simulationsminute 1300 war der Stand fertig und persönliche Guthaben durch bestätigte Aufgaben entstanden, aber Ware fehlte noch. Später kamen vier Äpfel und vier Brote an; der Stand war vor Simulationsminute 2500 vollständig beliefert.
- Bis zur Unterbrechung nach Simulationsminute 2700 war **kein** `MarketSaleCompletedV1` bestätigt. Zwischenzeitlich gab es bezahlfähige und hungrige mögliche Käufer, aber keine gleichzeitig passende Verkaufsschicht.
- Nach dem erfolgreichen SQLite-Neustart wurde derselbe unveränderte Haushalt bis Simulationsminute **3200** weitergeführt. Bis dahin gab es zeitweise drei hungrige Bewohner mit Guthaben und einen technisch erreichbaren Käufer, aber noch keinen gleichzeitig verfügbaren freiwilligen Verkäufer. Deshalb wurde weiterhin kein Kauf bestätigt. Der Fortsetzungslauf wurde kontrolliert begrenzt, nicht als P0-Erfolg ausgegeben.
- Der isolierte Prüfstand enthielt beim letzten vollständigen Stopp 16.157 Ereignisse. Sein erneutes Öffnen lief unter Linux/Node v22.16 **nach rund dreieinhalb Minuten** an; SQLite-Integrität wird beim Öffnen vollständig geprüft. Das ist ein bedeutender Performanceengpass, aber kein nachgewiesener Datenverlust. Die Replay-Prüfung wurde dabei **nicht** entfernt oder abgeschwächt.

## Zielgerichtete Änderungen

1. **Bedarfserklärung:** Ein potenzieller Kunde, der sich bewegt oder an einem Job gebunden ist, wird nun getrennt vom physisch blockierten Thekenweg angezeigt. Das ist eine Read-only-Projektion; sie erzeugt keine Kaufentscheidung.
2. **Verkaufsschicht:** Die bisher starre Hungerobergrenze von 70 war zu grob. Die freiwillige Schicht wird nun nur dann angeboten, wenn die Person die reale Anreise **und** 90 Minuten Einsatz voraussichtlich ohne akute Hungerunterbrechung schaffen kann. Toiletten-, Hygiene-, Tätigkeits- und Wegprüfungen bleiben in Kraft. Zusätzliche Tests decken sichere wie zu hungrige Fälle ab.
3. **Kaufprüfung:** Wenn kein bezahlbarer, lagernder Artikel vorliegt, unterbleiben unnötige Küchenrouten. Falls der Markt nachweisbar schon vor dem Manhattan-Minimum zur Küche erreichbar ist, wird deren aufwendige Route nicht nochmals berechnet. Die Regeln für Kosten, kostenlose Küche, Waren, Ankunft und Zahlung bleiben unverändert.
4. **Mac-Live-Start:** `launcher.mjs` protokolliert `WORLD_OPENING`, `WORLD_OPENED` (Zeit in Millisekunden, Simulationsminute und Weltversion) und `SERVER_READY` (gesamte Startzeit) in `logs/session-*.jsonl`. Vor einem längeren Neustart erscheint eine Erklärung im Terminal. Der Operator-Token wird weiterhin aus Logs redigiert.

## Geprüft

- `node --test simulation/sandbox-web/local-market-policy.test.mjs simulation/sandbox-web/local-market.test.mjs`: **12/12** bestanden. Deckt physische Theke, bestätigte Buchungen, Bestand/Geld, Schichtende, Anreise, P07-Wege, Diagnosen und eine autonome Freiwilligen- plus Käuferentscheidung im selben Tick ab.
- `node --test tools/mac-live-start.test.mjs`: **2/2** bestanden. Echter HTTP-Erststart, Tick, persistenter SQLite-Neustart, gesondertes Sitzungslog, Startzeit-Einträge und Token-Redaktion.
- `node tools/check-runtime-build.mjs`: **110 Module, Fingerabdruck OK**. Keine Änderungen an TypeScript-Domänen, SQLite-Schema oder Weltkennung.

**Noch nicht abgenommen:** Ein freiwilliger Verkauf im vollständigen normalen P07-Alltag, der nach SQLite-Kaltstart und unabhängigem Journal-Replay identisch vorliegt. Die kurzen Tests sind kein Ersatz dafür. Ebenso fehlt ein nativer Chrome-/Safari-Test auf dem Ziel-Mac. Eine neue Gebäudestufe oder automatische Stadterweiterung wird hier ausdrücklich nicht behauptet.

## Diagnose auf dem Mac

1. `Starten.command` öffnen, Terminal offen lassen. Bei bestehendem Journal kann das vollständige Prüfen mehrere Minuten dauern. Niemals gleichzeitig mehrere Server auf derselben `world.sqlite` starten.
2. `Diagnose_Anzeigen.command` öffnet die jüngste JSONL-Datei. Zuerst `WORLD_OPENED.elapsedMs`, dann `PERFORMANCE`, `SIMULATION_SLOW`, `MARKET_CHANGED`, `MARKET_SALES_CHANGED`, `ERROR` und `DIAGNOSTICS_SAMPLE_ERROR` ansehen.
3. Die Welt wird beim Spielen fortlaufend gespeichert. Vor einem Projektwechsel erst den alten Server beenden; die bestehende SQLite-Datei **mit vorhandenen WAL-/SHM-Begleitdateien** nach sauberem Stop in das neue Projekt übernehmen. Keine automatische Datenmigration und kein Reset.

**Weiteres P0-Gate:** Reproduzierbare Ursache der fehlenden zeitlichen Begegnung von Käufer und Verkäufer ermitteln, ohne zwangsweise Ware zu verkaufen. Danach Verkauf im normalen Lauf, vollständiger Cold-Reopen, Replay und bilanzierte Abnahme.
