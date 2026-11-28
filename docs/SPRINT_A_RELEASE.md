# AI Living World · Sprint A – Stabilisierung und Intent-Persistenz

**Stand: 17.11.2026.** Grundlage: `AI_Living_World_Autonomous_Day.zip`. Dies ist **kein neues Weltprofil**: Weiterhin `ai-living-world-main`, eine autoritative `simulation/data/world.sqlite`, keine zweite KI-Datenbank für NPC-Aufgaben.

## Tatsächlich umgesetzt

1. **Kanonischer Intent-Lebenszyklus.** `COGNITION_INTENT` ist ein streng validiertes, nur vom Systemhost erlaubtes Kommando. `CognitionIntentChangedV1` wird atomar ins vorhandene WorldStore-Journal geschrieben. Stufen: `REGISTERED`, `ACTIVE`, `CONFIRMED`, `FAILED`, `EXPIRED`, `CANCELLED`, `INVALIDATED`.
2. **Wiederaufnahme nach Neustart.** Die alte `IntentQueue.pending` im RAM wurde entfernt. `CognitionState.intentLedger` enthält die aus dem Journal rekonstruierbaren offenen Absichten und einen begrenzten Verlauf. Für bestehende Spielstände ist das Feld optional; es entsteht erst beim ersten neuen Intent. Keine Weltmigration und kein Spielstand-Reset.
3. **Korrekte Erfolgssignale.** `ROAM` wird erst beim tatsächlich erreichten Ziel bestätigt, `PANTRY`/`EAT` erst beim dokumentierten Verzehr, `WORK` erst bei fertig bezahltem Auftrag, `GARDEN` erst bei bestätigtem Pflanz-/Pflege-/Einlagerungsvorgang. Bloße Bewegung, Arbeitsannahme und Gartenauftrag führen lediglich zu `ACTIVE`. Ein `SOCIAL`-Weg kann ohne belegten Kontakt **niemals** als Gespräch bestätigt werden.
4. **Evidenz vor Schlussfolgerung.** Bei Intent-Registrierung werden die bestehenden Lebens-, Garten- und Arbeitshistorien als kanonische Zählerstände erfasst. Bereits vor dem Intent eingetretene Vorgänge zählen nicht als neue Belege. Der aktuelle Mind-Prompt erhält bounded `PREVIOUS_VERIFIED_RESULTS` des ausgewählten NPCs (keine fremden Inventare/privaten Erinnerungen).
5. **Feasible Work-Angebot korrigiert.** Der KI-Auswahldialog bietet bezahlte Arbeit nur dann an, wenn die vorhandene Host-Policy diese momentan auch annehmen kann (Kassenobergrenze).
6. **Historische Tests teilweise wiederhergestellt.** 77 Dateien im historischen Paket katalogisiert. Drei nachweislich kompatible Domain-Tests (Gedächtnis, Beziehungen, Planung; 24 Testfälle) ins aktive `npm run check` übernommen, ohne Legacy-Welten als Produktbestandteile zu reaktivieren.
7. **Beobachter.** Bei einem ausgewählten Bewohner zeigt der Inspector nun auch gerade laufende und nicht nur bereits abgeschlossene KI-Absichten.

## Tests und ehrliche Abgrenzung

- `cd simulation && npm run check` umfasst **17 World-, 6 Foundation- und 24 historische Regressionstests** (insgesamt 47). Darin sind drei neue Intent-Ledger-Integrationstests für Neustart, Abbruch und nicht erfundene Sozialinteraktion.
- `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs` prüft zusätzlich die KI-Mock-Anbindung und lokale Uhr; **11 weitere Tests**.
- Der kumulierte Stand ist somit **58 grüne Testfälle** (bei erfolgreicher finaler erneuter Ausführung; siehe Release-Log). Der übrige alte SDK-Katalog wurde **nicht** vollständig ausgeführt. Die Tests belegen zudem keinen echten Live-Gemini-Aufruf.
- Eine lange 72h-/14-Tage-Multiseed-Simulation, tatsächliche visuelle Browserprüfung und tiefe soziale Erinnerung/Interaktion sind **noch offen**.

## Weiteres Vorgehen

1. **Sprint A, nächstes Gate:** 72 Simulationsstunden über mehrere Seeds inkl. Knappheit, Journal-Digest, Resourcen-Bilanz und klaren Abbruchursachen; Browser-Smoke interaktiv und Screenshotabnahme.
2. **Sprint B:** bewusst freigegebener echter Provider-Smoke mit eigener API-Zugangsdaten-Konfiguration; Token-Usage statt `0=unbekannt`, reale Budgetlimits, ereignisgesteuerte Aufrufe.
3. **Sprint C/D:** existierende private Beziehungen/Gedächtnis-/Planungsprojektionen in personengebundene Entscheidungen einbinden; erst anschließend echten Dialog/Hilfe/Ablehnung mit überprüfbaren Folgen implementieren.

**Wichtig für Updates:** Das ZIP enthält keine `world.sqlite`, keine `.env.local`, keine API-Schlüssel. Die bereits vorhandene `simulation/data/world.sqlite` muss beim Ersetzen des Quellcodes an Ort und Stelle erhalten bleiben. Sicherheitskopie vor dem Update sinnvoll. Bei einem alten Schema, das den aktuellen WorldStore nicht lesen kann, nicht still neu starten, sondern Fehler prüfen.
