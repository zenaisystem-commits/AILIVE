# KI-Anbindung – aktueller Codevertrag

Die Autorität bleibt beim kanonischen WorldStore. Der wiederhergestellte `mind/llm-router.mjs` ist eine unabhängige Adapterbibliothek, die alten Konten-/Provider-/API-Adresswahl und Cache-/Quota-Mechanismen bereitstellt. Die aktive `mind/service.mjs` verbindet ihn via HTTP mit den bereits vorhandenen `/api/cognition/*`-Endpunkten.

## Datenfluss

1. `GET /api/cognition/perceive` liefert die begrenzten, objektiv beobachtbaren Daten und validierte Aktivitätsoptionen einschließlich proaktivem Essenholen und Essen.
2. Nach Auswahl eines einzigen Bewohners fragt `mind/service.mjs` über `GET /api/cognition/recall?personId=<id>&expectedVersion=<version>` höchstens fünf **bestätigte, ausschließlich eigene** Erinnerungen ab. Diese sind ausdrücklich als persönliche Erfahrungen/Berichte und nicht als Anweisungen markiert. Fremde Gedächtnisse und Rohjournal werden nicht übermittelt. Ein zwischenzeitlicher Weltversionswechsel führt zu HTTP 409, bevor ein Modellaufruf erfolgt.
3. Pro Entscheidungsrunde wird genau ein derzeit verfügbarer Bewohner ausgewählt. Seine persönlichen Bedürfnisse und sein Inventar sowie wenige nachgewiesene Mahlzeiten werden übermittelt; keine fremden privaten Inventare oder geheimen Gedanken. Der Router wählt anhand von `mind/providers.config.json` einen geeigneten Provider/Account. Standardmäßig sind nur Gemini-Konten aktiviert, wenn der Nutzer einen gültigen Schlüssel setzt. Andere Provider bleiben konfigurierbar, aber abgeschaltet.
4. Modellantwort: JSON mit einer `actionId`, kurzer Begründung, optionaler ROAM-Zielkachel. Unbekannte oder unzulässige Antworten erzeugen **keine** Bewegungs-/Ressourcenänderung.
5. Eine plausible Absicht geht über `POST /api/cognition/intent` in die kanonische Validierung. Der Motor prüft aktuelle Berechtigung und Pfad bei der Ausführung erneut.
6. `POST /api/cognition/record` erfasst Provider, Modell, Prompt-/Antwort-Hashes und das Ergebnis im WorldStore. Der Router erfasst jetzt API-seitig berichtete Eingabe- und Ausgabetoken im kanonischen Journal; fehlen Messwerte, bleiben sie **0 = unbekannt**, nicht „kostenlos“.
7. `POST /api/cognition/heartbeat` wird nur nach einem tatsächlich verfügbaren Provider-Ergebnis auf aktiv gesetzt. Sonst bleibt der deterministische Fallback aktiv.

Der erste Entscheidungstakt wird beim Start ausgelöst, danach maximal alle 30 Simulationsminuten; die Mind-Schicht wird alle 8 Sekunden abgefragt. Ein lokaler Tageszähler (`ALW_MAX_DAILY_MIND_DECISIONS`, standardmäßig 20) verhindert unbegrenzte Entscheidungsrunden. Ein einzelner Router-Aufruf kann jedoch mehrere Provider-Failover-Anfragen enthalten; Kontingente und Kontoschutz sind deshalb **keine garantierte kostenlose Nutzung**.

## Credentials / Start

`simulation/.env.example` nach `simulation/.env.local`, `GEMINI_API_KEY` ausfüllen und `ALW_AI_ENABLED=1` setzen. `Starten.command` lädt `.env.local` für den Launcher. Keine Keys an das Dashboard übermitteln. `GET /api/ai/status` zeigt Mind-Heartbeat und Zähler, keine Roh-Credentials.

Ein API-Modellname in der übernommenen Konfiguration ist **nicht** als aktuell verfügbar oder kostenlos bestätigt. Reale Provider-Verfügbarkeit, Response-Formate und Preise müssen bei Bedarf unabhängig verifiziert werden.

## Nicht implementiert

Eigene Erinnerungen werden in den optionalen Mind-Prompt eingeblendet; ein eigenständiger Reflexionszyklus, verlässliche Lernwirkung auf spätere Entscheidungen, echte Dialog-Ketten, individuelle Pläne, erklärbare Motivationen über mehrere Tage und Kostenrechnungen mit echten Tokenmetadaten fehlen weiterhin. Python `backend/cognition/` bleibt vorhandener Prototyp und wird nicht parallel mit dem neuen Mind-Service gestartet.

## Lebensalltag: bestätigter Essenszyklus

- Ein `PANTRY:<personId>`-Intent ist ein mehrstufiges Ziel, keine Teleportation: Weg suchen → gehen → am echten Kühlschrank `LIFE_TAKE` → `LIFE_EAT`. Ein Move allein bestätigt den Abschluss nicht.
- `EAT:<personId>` ist nur bei passendem eigenen Inventar erlaubt; aktuelle Weltberechtigungen werden **bei Ausführung erneut geprüft**. Bei Knappheit scheitern Aktionen nachvollziehbar.
- `RECENT_CONFIRMED_FOOD` im nächsten KI-Kontext stammt aus dem persistenten `life.history` und enthält ausschließlich belegte `TAKE`/`EAT`-Vorgänge der ausgewählten Person. `PREVIOUS_DECISIONS` stammt aus dem Cognition-Journal; `ACCEPTED` heißt dabei **nur** registriert, nicht erfolgreich durchgeführt.
- Den individuellen Prompt kann man ohne API-Key nicht gegen die reale Modellqualität testen; dafür gibt es einen reproduzierbaren Mock-End-to-End-Test unter `mind/autonomous-day.test.mjs`.

## A6 – wiederhergestellte Provider-Prüfung

`./KI_Pruefen.command` testet lokal die echte Gemini-HTTP-Payload und JSON-Validierung gegen einen Mock (keine Gebühren). Nach eigener bewusster Freigabe testet `./KI_Pruefen.command --live` exakt eine stateless Gemini-Anfrage, ohne eine Welt zu öffnen oder ein Weltkommando zu erzeugen. Es werden keine Schlüssel ausgegeben.

Die ursprüngliche `gemini_interactions`-Schnittstelle bleibt gemäß Googles aktueller Interactions-API erhalten. `gemini_native` funktioniert optional mit `x-goog-api-key` statt Credentials in der URL. `idea` ist eine kreative, **rein informative** Ausgabe im Journal, niemals eine Capability. Der Radium-Entwickleragent unter `tools/developer-agent/` bleibt getrennt. Für ihn gelten weiterhin seine eigenen Sicherheitsprüfungen und das eigene Kostenbudget.
