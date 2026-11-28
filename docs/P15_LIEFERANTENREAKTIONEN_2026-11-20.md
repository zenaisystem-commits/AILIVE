# P15 – Externe Anbieter reagieren auf freiwillige Lieferantensuchen

Stand: 20.11.2026. Grundlage: der unveränderte P14-Weltvertrag, derselbe WorldStore, dieselbe SQLite-Welt-ID. Keine zweite Welt oder heimliche Migration.

## Problem
P14 speicherte eine bewilligte und freiwillig angestoßene Lieferantensuche, aber keine Antwort einer Gegenpartei. Ein vorgetäuschter Fund oder direkt gebuchte Waren hätten die Kausalität verfälscht.

## Recherchierte Ansätze und Entscheidung
- [Generative Agents (Park et al., UIST 2023)](https://research.google/pubs/generative-agents-interactive-simulacra-of-human-behavior/): Beobachtung, Erinnerung, Reflexion und Planung als individuelle Grundlagen.
- [Concordia (Google DeepMind)](https://deepmind.google/research/publications/64717/): Akteursentscheidungen sind von Umweltvalidierung getrennt.
- [Mesa Event Scheduling](https://mesa.readthedocs.io/stable/tutorials/3_event_scheduling.html): diskrete Reaktionen mit zeitlich getrennten Ereignissen.

**Entscheidung:** P15 ergänzt eine minimale, deterministic policy für **externe, simulierte Szenario-Gegenparteien** und persistiert Antworten über den vorhandenen Community-Consent-Aggregate. Es ist bewusst noch **kein** vollständiger Fernhandelsmarkt und kein neuer sozialer NPC-Graph. Ein Suchauftrag ist kein Wareneingang; ein Angebot ist kein Kauf und keine Lagerbuchung.

## Umsetzung

- `simulation/src/core/domain-supplier-directory.ts`: fünf dokumentierte externe Szenario-Anbieter (Kategorien analog zu P14). Ihre Antwortpolitik hat reproduzierbare Ergebnisse: `QUOTED`, `DECLINED`, `UNAVAILABLE`. Ein Angebot enthält eine Mengen-Obergrenze, Preis in Cent und eine Gültigkeitsfrist; das sind **unverbindliche Anbieterangaben**, keine verifizierte physische Lagerbuchung.
- `simulation/src/core/domain-community-consent.ts`: neue vertraute Aktion `COMMUNITY_SUPPLIER_RESPOND`, öffentlich journalisiertes `CommunitySupplierRespondedV1`, optionale `supplierResponses` in demselben Zustand. Fehlende Felder historischer P14-Zustände bleiben zulässig. Höchstens eine Antwort pro Suche, maximal 32.
- `simulation/src/core/domain-v2.ts`: Replay-Nachberechnung und Autorisierungsgrenze; nur `system` mit `actorId=world` darf reagieren, nicht ein beliebiger KI-Befehl oder HTTP-Client.
- `simulation/adapters/living-core.mjs`: eng begrenztes Trusted-Host-API `respondSupplier`; keine Weitergabe des root ports an das Modell.
- `simulation/sandbox-web/server.mjs`: nach 45 bestätigten Simulationsminuten wird für fällige Suchvorgänge genau eine Antwort als Welt-Ereignis protokolliert. Keine zusätzliche Scheduler-Instanz, keine zweite Datenbank.
- `simulation/sandbox-web/settlement-development.mjs`: lesbare Statuswerte und Anbieterantworten; **kein** Händler wird auf der Karte gespawnt. Nach Ablehnung/Nichtverfügbarkeit oder Ablauf einer unverbindlichen Offerte kann ein neuer, ebenfalls freiwilliger Anlauf vorgeschlagen werden.

## Grenzen – ausdrücklich nicht implementiert
- Kein echter Händler-NPC mit eigenem Bewegungspfad oder social memory. Die derzeitigen Antworten stammen aus einer reproduzierbaren Modellregel, **nicht** aus einem LLM.
- Kein Lieferanten-Lagerledger, kein Kaufvertrag, keine Reservierung und kein Lagerzugang; daher keine tatsächliche Materialverfügbarkeit für Bauarbeiten.
- Keine Bauausführung, keine neuen Gebäude oder Außenobjekte, keine autonome Handelsketten-Expansion.
- Keine API-Credentials, keine Kosten für externe KI-Provider in diesem Schritt.
- Das 45-Minuten-Intervall ist ein vorläufiger Simulationsparameter und noch keine durch reale Reise-/Kommunikationszeit verursachte Antwort.

## Gezielt durchgeführte Prüfungen
- `node --test sandbox-web/supplier-response.test.mjs sandbox-web/supplier-search.test.mjs sandbox-web/trade-deliberation.test.mjs`: **8/8 PASS**.
- Rückwärtskompatibilität: P14-Server schreibt eine genehmigte, freiwillig begonnene Suche in eine **temporäre** SQLite-Datei; P15 öffnet denselben Stand unverändert mit gleichem Snapshot und State-Hash. Anschließend folgt nach 45 Simulationsminuten eine validierte Antwort. **PASS**.
- `tsc --project tsconfig.json`, `node tools/check-runtime-build.mjs`, `node scripts/verify-current-world.mjs`, `node scripts/verify-boundary.mjs`: **PASS**.
- Kein 72h-Langlauf und kein echter Lieferanten-NPC-E2E durchgeführt.

## Empfohlene nächste kleine Schritte
1. Ein eigener persistenter Lagerbestand pro modellierter Gegenpartei, Reservierungen und gerechte Updates; keine Gratiswaren, bei Ablehnung und Preisgrenzen weiter ungebunden.
2. Angebot → freie Käuferentscheidung → Kassen-/Bestandsreservierung → dokumentierte Transportaufgabe → bestätigte Lieferung, jeweils als kanonische Events mit Verfall/Abbruch.
3. Erst danach externe Händler zu vollwertigen NPCs mit Ort, Bedürfnissen, Beziehungen und Erinnerung ausbauen. Keine feste Abfolge für die Bewohner.
