# AI Living World – geprüfte Vorschläge / Wasser-Stabilitätsrunde (19.11.2026)

## Ausgangspunkt und Abgrenzung

Ausgang ist das reale Paket `AI_Living_World_Hungerfix_2026-11-19.zip` mit der einen kanonischen Welt `ai-living-world-main`, nicht ein neu gebautes Konzept. Es gibt **keinen vorhandenen Nutzer-Spielstand**. Sämtliche SQLite-Dateien dieser Runde sind ausschließlich frische oder explizit kopierte Testdatenbanken. Die Projekt- und Testarchive enthalten keine Zugangsdaten.

Die eingereichte Vorschlagsliste beschreibt teilweise ältere Befunde: Die neue Prioritätsfreigabe für Gartenarbeit bei Hunger ist schon im Ausgangspaket implementiert; die Hostlogik `chooseFoodApproach` behandelt bereits die freien Nachbarkacheln des Kühlschranks; `dispatchSocialFood` verbindet die Angebote und Annahmen sozialer Lebensmittelweitergabe bereits mit der Welt. Diese Mechaniken wurden nicht erneut gebaut.

## Reproduzierte und behobene Fehler

### A. Wasserkanister am falschen Ort abgeholt

- **Rot vor dem Fix:** `water-station-access.test.mjs` erwartete bei einem Kanisterauftrag `PROPERTY_TAKE`, während der Bewohner tatsächlich `MOVE_LOCAL x=40,y=5` zum Wassertank erhielt.
- **Ursache:** `dispatchWater` schickte in `COLLECT` und `STORE` die Bewohner zum Wassertank, obwohl der Kanister im `house-cabinet` lag (`x=29,y=4`, Zugang `x=29,y=5`). `PROPERTY_TAKE`/`PROPERTY_STORE` validieren den wirklichen Speicherort.
- **Korrektur:** Die beiden Phasen verwenden jetzt `cabinetAccess(layout)`. Keine Bewegung, Eigentumsänderung oder Ressourcengutschrift wird direkt gefälscht; der Weltkern validiert weiterhin die NPC-Kommandos.

### B. Wasserstation nur auf exakter Kachel zugänglich

- **Rot vor dem Fix:** Nachbarkachel an `SOURCE` oder `TANK` wurde vom Domainvertrag abgewiesen. Ein belegter Brunnen löste zusätzlich keine `WATER_STEP`-Aktion aus.
- **Korrektur:** `domain-water.ts` akzeptiert innerhalb einer Kachel Distanz an derselben Station und, bei modernem Layout, innerhalb derselben deklarierten Raumregion. Der Akteur muss stillstehen (`WAIT`), ein leeres Ziel haben und darf nicht reisen. Die Beobachtung jeder Pumpminute erfordert weiter echte Anwesenheit.
- **Routing:** `water-station-approach.mjs` wählt ausschließlich erreichbare und unbesetzte Station-Nachbarkacheln mit gleicher Regionszuordnung; `house-supply-policy.mjs` leitet die Route als normales `MOVE_LOCAL` an den WorldStore.

### C. Sonstige geprüfte Vorschläge

- Der optisch doppelte Name im aktiven `dashboard/index.html` wurde berichtigt.
- Im **optionalen, nicht vom Standard-Starter verwendeten** React-Frontend wurden Emergent-/PostHog-Einbindung, Fremdskript und externe Google-Font-Links aus `frontend/public/index.html` entfernt. Der React-/FastAPI-Zweig bleibt sonst unberührt, weil sein langfristiger Status noch geklärt werden muss.
- `Starten.command` prüft jetzt **SHA-256-Fingerprints der 104 TypeScript- und JavaScript-Module**, nicht fehleranfällige Entpack-Zeitstempel; bei Abweichung wird nur bei vorhandenen Build-Abhängigkeiten explizit neu kompiliert, sonst klar abgebrochen. `tools/package_release.py` verifiziert die TS/JS-Ausgaben und schreibt beim Packaging das Build-Fingerprint-Manifest ins ZIP. Eine künstlich veraltete Quelle wurde korrekt abgelehnt; anschließend startete das frisch entpackte Paket mit sechs Bewohnern und fortgeschalteter Uhr (Minute 480→482).
- Die rein lesenden Fixture-Reporter lesen die initiale Simulationsminute jetzt aus `WorldInitialized`, statt pauschal 480 abzuziehen. Das ändert keine Welt und keinen Hash.

## Durchgeführte Tests

- `cd simulation && npm run check`: **31/31** World-Tests, **6/6** Foundation-Tests, **24/24** Regressionstests, zusammen **61/61**; Build, Boundary- und World-Verifikation erfolgreich.
- `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs`: **13/13**, nur Mock-Provider.
- `cd simulation && node --test --test-concurrency=1 scripts/verify-long-run-resume.test.mjs scripts/verify-long-run-fairness.test.mjs scripts/verify-long-run-audit.test.mjs`: **4/4**.
- Neue `simulation/sandbox-web/water-station-access.test.mjs`: **5/5**; vor der Korrektur waren der Stationszugang, der tatsächliche Kanisterstandort und die Wasseraktion am belegten Brunnen nicht erfolgreich. Die Tests umfassen Negativfälle für zu große Entfernung, laufendes Bewegungsziel und unterbrochene Stationsanwesenheit.
- Frische **3 × 180 Minuten** mit Seeds **17, 41 und 73**: alle drei Ergebnisse **PASS**, vollständiger Journal-Replay und Cold-Reopen, ohne regulären Spielstand.
- Frische **540 Minuten für Seed 73**: **PASS**, 3.828 Events, Journal-Replay und Cold-Reopen. Kanister wurde nachweislich aufgenommen (`COLLECTED`, Minute 958). **Zum Abschluss bei Minute 1020 war der Auftrag noch in Phase `SOURCE`**, also noch *kein* vollständig bestätigter Wassertransport. Der nachfolgende Probeauftrag wurde separat auf einer **Kopie** dieser SQLite-Testdatenbank fortgesetzt.
- **Kontrollierte Fortsetzung einer Kopie** der Seed-73-Testdatenbank: von Minute 1020 auf Minute 1140 in zwei 60-Minuten-HTTP-Schritten. Bei Minute 1080 war `EXTRACTED` mit 10 Einheiten bestätigt, bei Minute 1140 auch `DEPOSITED` mit 10 Einheiten. Der Hauswasserstand stieg nachvollziehbar von 54 auf 64; vollständiger Journal-Replay und anschließender Cold-Reopen mit **4.544** Ereignissen und Welt-Hash `7d3e724e4bb292427e535a182b398fade08ed9dfd39051e0169573d3cb3b60a2` bestanden; SQLite-Datei blieb beim Kaltstart bytegenau unverändert. Der Kanister wurde allerdings wegen der globalen 180-Minuten-Auftragsfrist noch nicht zurück in den Schrank gebracht: `PAUSED / ROUTE_TIMEOUT` bei Minute 1131; weiter untersuchen.
- Das alte 540-Minuten-Test-Fixture hat den *vorherigen* Runtime-Fingerprint und darf **nicht** mit diesem geänderten Runtime-Code fortgesetzt werden. Alle oben genannten Langlauf-Checks beginnen bei frischen oder kontrolliert kopierten Datenbanken.

## Leistungsprofil und offene Punkte

Im frischen 540-Minuten-Lauf lagen die `auditSeconds` pro 60-Minuten-Kontrollpunkt zwischen ca. **1,71 s** (Minute 60) und **14,22 s** (Minute 540). Die HTTP-Advance-Zeit pro Abschnitt lag meist zwischen **4,3 und 5,3 s**. Dieses Wachstum liegt in der Replay-/Validierungsschicht und ist weiterhin offen.

**Noch nicht belegt:** der komplette 72h × 3 Seeds-Langlauf, ein über mehrere Tage geschlossener Wasser-/Nahrungszyklus und ein Live-LLM-Test mit echten, ausdrücklich vom Nutzer bereitgestellten Credentials und Kostenobergrenze. Neue Intents, unbegrenzte Historien, COW im lokalen Replay und Markt-/Saatgut-Nachschub wurden **nicht** nebenbei verändert, weil das ohne gesonderte Replay-/Kausalitätstests riskant wäre.

**Nächste Prioritäten:** (1) Rückgabe/fristgerechte Freigabe des Kanisters und wiederholte Versorgung über mehrere Tage belegen, (2) Copy-on-Write-Pfade eventweise isoliert und gegen Replay-Hashes prüfen, (3) kontrolliert neue 72h-Multiseed-Fixtures führen, (4) providerseitige Nutzungs-/Kostenmetriken und Live-E2E erst nach explizitem Budget freigeben. Die Prozentangaben aus der Vorschlagsliste sind nicht als messbare Projektabnahme validiert.
