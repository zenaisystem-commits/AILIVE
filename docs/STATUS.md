> **Abschnitt 1: Erlebnisse (20.11.2026):** Regelversion 3 bindet bestätigte Mahlzeiten, eingelagerte Garten-Ernte, Wasserlieferungen und bezahlte Arbeit an dasselbe private Gedächtnisjournal. 4 neue + 7 Gedächtnis- + 1 Replay-COW-Test erfolgreich. Echte Mahlzeit inklusive Journal-Replay geprüft; längere Quell-Durchstiche und 72h bleiben offen. Siehe [`ERLEBNISQUELLEN_2026-11-20.md`](ERLEBNISQUELLEN_2026-11-20.md).

> **V3-Langlauf und Forschungsabgleich 20.11.2026:** 3 Seeds × 360 Minuten mit 18/18 auditierten Schritten; 4/4 journalisierte `YIELD`-Bewegungen je Seed, daneben einzelne Abbrüche. 72h weiterhin PARTIAL. Neuer Navigationsbericht und retrospektiver Plan unter [`NAVIGATION_LANGRUN_RESEARCH_2026-11-20.md`](NAVIGATION_LANGRUN_RESEARCH_2026-11-20.md).

> **Hungerfix 19.11.2026:** Die dokumentierte Blockade bei Gartenjobs ist mit einem zuerst fehlschlagenden Test reproduziert und anschließend über validierte Garden-Release-/Assign-Regeln korrigiert. Neue Testwelten der Seeds 17/41/73: 6/6 Bewohner mit bestätigtem `EAT` bis Minute 1020; siehe [`HUNGER_PRIORITY_FIX_2026-11-19.md`](HUNGER_PRIORITY_FIX_2026-11-19.md). Ältere Langlaufberichte bleiben historische Stände. 72h-Abnahme offen.

> **72h-Fortsetzung 19.11.2026:** Drei Seeds zu je 540 Minuten (27/27 60-Minuten-Abschnitte) mit vollständigem Replay pro Abschnitt und einer Wiederaufnahme bei Minute 300; **PARTIAL**, kein 72h-PASS. Kritischer Versorgungsbefund: Nora bei Seed 73 erreicht Hunger 100/100 trotz Vorrat, ohne bestätigte Mahlzeit. Beobachtungswerkzeug und drei Regressionstests hinzugefügt; keine Änderung der Entscheidungslogik. Siehe [`LANGRUN_DIAGNOSE_2026-11-19.md`](LANGRUN_DIAGNOSE_2026-11-19.md).

> **Fortsetzung 19.11.2026:** Reproduzierte Fehler bei deterministischen Journal-Kausalkennungen nach Neustart, Provider-Gate vor der Intent-Annahme und Mehr-Runden-Langlaufscheduler korrigiert; Details siehe [`FORTSETZUNG_STABILITAET_2026-11-19.md`](FORTSETZUNG_STABILITAET_2026-11-19.md). Ein bestehender Nutzer-SQLite-Spielstand liegt nicht vor, nur isolierte Test-Fixtures. Die 72h-Mehrseed-Suite bleibt **PARTIAL**.

> **Laufzeit-Update 19.11.2026:** Für aktuelle Performance-Änderungen und den nachgewiesenen Teststand (52+12+3; 180-Minuten-Hashgleichheit) siehe [`PERFORMANCE_STABILITAET_2026-11-19.md`](PERFORMANCE_STABILITAET_2026-11-19.md). Die vollständige 72h-Abnahme steht weiterhin aus.

> **Neue Paketprüfung am 19.11.2026:** Die folgende Chronik dokumentiert historisch vor allem den Stand vom 17.11. Für den aktuellen tatsächlich überprüften Paketstand mit 51+12 Testfällen, korrigiertem Budget-Fail-Closed-Verhalten und verbleibenden Langlauf-Lücken siehe [`PAKET_AUDIT_2026-11-19.md`](PAKET_AUDIT_2026-11-19.md). Frühere Testzahlen in diesem Dokument sind Zeitpunkte, nicht die aktuelle Gesamtzahl.

> **Aktualisierung 17.11.2026 – Sprint A:** Der folgende Text dokumentiert den Rebuilt-/Autonomous-Day-Ausgangsstand. Er wird durch [`SPRINT_A_RELEASE.md`](SPRINT_A_RELEASE.md) ergänzt. Die dortigen Angaben zum neuen Intent-Lebenszyklus, zu 47+11 Tests und zur Neustart-Persistenz haben Vorrang vor älteren Testzahlen.

# AI Living World – verifizierter konsolidierter Stand

**17. November 2026** · Zwei eingereichte ZIP-Archive wurden gezielt zusammengeführt.

## Tatsächlich übernommen oder geändert

- `AI_Living_World_Current.zip` ist die Grundlage für `simulation/src/`, `sandbox-web/server.mjs`, SQLite-WorldStore, Hauslayout, Bewegung, Versorgung, Arbeit, Garten und Cognition-Domain.
- Aus `AI_Living_World(1).zip` wurden **gezielt** MultiAccountLlmRouter, SQLite-Quota-Store und Multi-Provider-Konfiguration übernommen. Frühere Büro-/Kiez-/Studio-/Mehrwelt-Aktivierungen wurden ausdrücklich **nicht** zurückgeführt.
- `mind/service.mjs` als verbindender Dienst eingeführt: Perzeption → valider Modellvorschlag → Intention → Cognition-Journal → kanonische Ausführung.
- Provider-Konfiguration korrigiert: Gemini-Konten erlauben jetzt die Task-Art `resident_intention`. Die Cognition-Domain erlaubt bekannte optionale Provider als Herkunftsnamen.
- Ein-Schritt-Starter `launcher.mjs` und `Starten.command`; mitgeliefertes kompiliertes `simulation/dist` für direkten Start ohne `npm ci`.
- Lokaler Beobachter `dashboard/` statt einer zweiten Simulationswelt. Er liest die bestehende JSON-API und zeigt Positionen, Zeit, Ressourcen, Personen und bestätigte Ereignisse. Operator-Steuerung bleibt tokenpflichtig.
- Automatische, journalisierte Zeitsteuerung mit Pausieren/1×/2×/4× im Motor; bei Fehler stoppt die Uhr statt weiter inkonsistente Updates zu senden.
- Fehlender `project_export`-Import aus FastAPI entfernt (verwaiste Exportroute entfernt, keine unbefugte Downloadfunktion).
- `package-lock.json` passend zum aktuellen Simulationspaket ergänzt. Lokale `.env`, `.git`, Caches, SQLite-Spielstände und alte Runner-Artefakte aus dem Paket ausgeschlossen.

## Tatsächlich geprüft

- `cd simulation && npm run check`: TypeScript-Build, Boundary-Prüfung, World-Verifikation, **14 World-Tests und 6 Foundation-Tests bestanden**.
- `node --test mind/service.test.mjs`: **5/5 bestanden**. Mock-Gemini-Request → ROAM:lea → akzeptierter Mind-Intent → bestätigtes kanonisches Move-Kommando → Cognition-Persistenz nach Neustart. Zusätzlich ungültige Modellaktionen blockiert und keine Aktivierung ohne API-Key.
- `dashboard/clock.test.mjs`: **1/1 bestanden** (Dashboard-Dateien, Operator-Schutz, Pause, Zeitsprung über kanonisches Journal).
- 180 Simulationsminuten ohne externe KI: **866** bestätigte Bewegungsereignisse, **6/6** Bewohner mit Positionsveränderung, **24 €** bestätigtes Arbeitseinkommen, Journalprüfung gültig.
- Start-Smoketest: `node launcher.mjs` mit temporärer SQLite-Welt, HTML/JS/CSS und API erreichbar, 6 Bewohner; Uhr hat ohne Benutzersteuerung nachweislich 5 Simulationsminuten weitergezählt.
- Das Projekt kann mit dem gebündelten Build starten. Die Installation mit `npm ci` wurde **nicht** vollständig geprüft: die Testumgebung kann das npm-Paket für TypeScript nicht herunterladen. Der TypeScript-Build lief über das vorhandene globale `tsc`.

## Nicht getestet / nicht fertig

- Kein echter Provider-Request mit gültigem API-Schlüssel, kein Preis-/Free-Tier-Nachweis. Mock-Request beweist die Integration, nicht externe Verfügbarkeit.
- Keine vollständige Browserabnahme in allen Zielbrowsern; die Dashboard-Dateien werden erfolgreich ausgeliefert, die Darstellung wurde nicht vollautomatisch visuell abgenommen.
- Kein neuer Durchlauf der historischen SDK-Gesamttests, des optionalen Mongo-/FastAPI-/React-Zweigs und kein 14-Tage-Überlebensstresstest.
- Die momentane freie KI-Wahl ist ein erster **Entscheidungsmechanismus**, keine vollständige autonom erinnernde und kommunizierende NPC-Gesellschaft. Ein `SOCIAL`-Intent bedeutet derzeit eine überprüfte Annäherung, noch kein generativer Dialog.
- Endliche Aufträge, begrenzte Güter und Gartenmechanik sind keine nachgewiesen langfristig tragfähige Wirtschaft.
- Die vom Router zurückgegebenen Tokens sind derzeit nicht gemessen und werden im Journal ausdrücklich mit 0 eingetragen; Kostenreporting ist damit unvollständig.

## Wiederaufnahme ohne Datenverlust

Die einzig maßgebliche `simulation/data/world.sqlite` darf **nicht** gegen das neue ZIP ausgetauscht werden. Beim erneuten Start wird der vorhandene Weltstand fortgesetzt. Das Bundle liefert keine alte Journaldatei. Zu älteren Save-Schemas ist noch eine gesonderte Migration nötig; niemals eine neue Welt erzeugen, nur weil eine Migration fehlt.

## Neuer Vertikalschnitt: autonome Mahlzeit (17. November 2026)

**Implementiert, im vorhandenen Haus und WorldStore:**

- `PANTRY` und `EAT` sind neue, bei jedem Aufruf neu validierte Cognition-Absichten. `PANTRY` prüft den geteilten Kühlschrank, reserviert keinen erfundenen Vorrat, läuft über die vorhandene Wegfindung und löst ausschließlich autorisierte `LIFE_TAKE` / `LIFE_EAT`-Kommandos aus. Der Weg zum Kühlschrank zählt **nicht** als konsumierte Mahlzeit.
- Proaktiv ab Hunger 60; die bestehende deterministische Nahrungsversorgung ab Hunger 78 bleibt unabhängig von KI aktiv. Wenn der Bedarf bereits gedeckt wurde, kann eine überholte Absicht verworfen werden. Ein weiter Weg zum Kühlschrank hat eine eigene, begrenzte Ablaufzeit von 180 Simulationsminuten.
- Die Mind-Schicht entscheidet **bewohnerweise** mit fairer Rotation, nicht aus einem Bündel aller Privatbestände. Der Prompt enthält nur die Bedürfnisse / das Inventar der ausgewählten Person, gemeinsam bekannte Vorräte, erlaubte Optionen und wenige bestätigte persönliche Essenstransaktionen. Zuvor journalisierte Modellentscheidungen sind als Vorschläge gekennzeichnet, nicht als bewiesener Handlungserfolg.
- Beobachter: Hunger und eigenes Essen pro Figur, geteilter Kühlschrank, zuletzt bestätigte Mahlzeit sowie das letzte bekannte Absichtsergebnis. Keine eigene UI-Datenbank.

**Geprüft:** `node --test mind/autonomous-day.test.mjs` mit **5/5 Tests bestanden**. Der Mock-Provider wählte für Lea `PANTRY`: Tatsächliche Bewegung, Entnahme eines endlichen Lebensmittels, Verzehr, sinkender Hunger, Journalprüfung und Fortsetzung derselben SQLite-Welt nach Neustart wurden nachgewiesen. Weitere Tests: eine unzulässige `EAT`-Absicht ohne eigenes Essen wird abgewiesen, keine bloß registrierte Absicht erzeugt eine Mahlzeit, sechs Bewohner erhalten getrennte Entscheidungskontexte. Gleichzeitige Modellabfragen werden serialisiert, damit ein langsamer Provider keine doppelten Ausgaben oder Entscheidungen auslöst.

**Nicht nachgewiesen:** echte externe Gemini-/Provider-Anfrage, realistische tagelange Ernährung, persönliches semantisches Langzeitgedächtnis, selbstständiges kochendes Verhalten oder echte Gespräche. Seit Sprint A werden offene Mind-Absichten im kanonischen WorldStore-Journal fortgesetzt und abgeschlossene Ausgänge als eigener Status erfasst. Die endgültige Zeitmessung/Quota-/Kostenkontrolle bleibt offen.

**Abschlussprüfung:** `npm run check` (14 World-Tests + 6 Foundation-Tests) und `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs` (11 Tests) – insgesamt **31/31 bestanden**. Die parallele Ausführung der letzten drei Testdateien lief einmal ins Zeitlimit; die anschließende serielle Komplettausführung war erfolgreich.

## Ergänzung 17.11. – Sprint B Langlauf-Gate

Neu: `simulation/scripts/verify-long-run.mjs`, `npm run test:longrun:smoke` und `npm run test:longrun:72h`. Details, verifizierte Ergebnisse und verbleibende Grenzen stehen in `docs/SPRINT_B_LONGRUN.md`. Der vollständige 72h-Test ist **nicht** freigegeben, bevor er nachweisbar erfolgreich durchläuft.
