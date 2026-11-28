# Architekturprüfung nach tatsächlichem Risiko – 22.11.2026

**Basis:** AI Living World, eine fortlaufende Welt, Quellcode aus dem Architektur-Nutzen-Audit. Keine neue Parallelwelt, keine zusätzlichen Port-Fabriken und keine Änderung an persistenten Schemata.

## Methode

Geprüft: `simulation/sandbox-web/server.mjs`, `local-market-policy.mjs`, `need-decisions.mjs`, `operational-world-ports.mjs`, `simulation/src/core/domain-local-market.ts`, der vorhandene reale Marktintegrationstest sowie `tools/test-runner.mjs`. Ein statischer Aufrufzähler in `server.mjs` findet 145 direkte `world.<Methode>(...)`-Stellen aus 41 Methodennamen. **Diese Zahl ist ausdrücklich kein Sicherheitsbefund:** Der Host darf als vertrauenswürdiger Orchestrator die Welt bedienen; kritisch ist, was er unkontrolliert an Fachmodule oder externe Aufrufer weiterreicht.

## Entscheidung nach Nutzen

| Risiko | Nachgewiesene Stelle | Entscheidung |
| --- | --- | --- |
| **Hoch – Geld-/Warenbuchung** | `domain-local-market.ts`: `MarketSaleCompletedV1` verändert Käuferwallet, Verkäuferwallet, Gemeinschaftskasse, Warenbestand und Käuferinventar. | Kanonische Domänenprüfung und Journal beibehalten. Den vollständigen Verkauf mit Kaltstart testen, zusätzliche doppelte Belastung durch erneutes Senden desselben Befehls abwehren/nachweisen. **Kein neuer Buchungsdienst.** |
| **Hoch – irreführende Freigabe** | `tools/test-runner.mjs` führte im erweiterten Profil nur `test:local-market` (kurze Regeln) mit 90 s aus. Der eigentliche `local-market-integration.test.mjs` war dort nicht enthalten. | Echten E2E-Lauf als eigenständigen FULL-Schritt einhängen, 360 s zulassen; TAP-Zählung verlangen. Statischer Regressionstest verhindert Weglassen. |
| **Mittel – große Host-Orchestrierung** | Verschiedene bestehende Dispatcher erhalten weiterhin direkt `world`. | Nicht nach bloßer Anzahl aufteilen. Erst bei realem Privilegienproblem, mehrfacher Schreibverantwortung oder Datenleck gezielt eingrenzen. Bestehende Domänenregeln sind die letzte Autorität. |
| **Mittel – lesende Datenweitergabe** | `projectLocalMarket()` projiziert Wallets aller Bewohner; `/api/state` ist im lokalen Host öffentlich lesbar. | Für das lokale Beobachtungs-Dashboard funktional; vor jeder Fernfreigabe/Plugin-Öffnung Datenschutz- und Authentisierungsaudit. Nicht als extern sichere API bezeichnen. |
| **Niedrig – reine Berechnungen** | Wege-/Bedarfsprojektionen haben bereits eigene fachliche Funktionen. | Keine Ports/Policies pro Berechnung hinzufügen. Testbare reine Funktionen bevorzugen. |

## Ergebnis

In dieser Runde wird **keine** weitere Modulschnittstelle eingeführt. Der reale Defekt war ein fehlender, zu knapp begrenzter und daher dauerhaft offener E2E-Freigabeweg. Das ist ein Qualitätssicherungsproblem mit unmittelbarem fachlichem Risiko; die bisherige Berechtigungsarchitektur hatte den tatsächlichen Verkauf nicht verhindert. Die neue Abnahme dokumentiert, was ein echter Lauf belegt und was nicht.

## Grenzen

Die lokale Host-/JS-Portarchitektur ist keine Sandboxing-Sicherheitsgrenze gegen bösartige Node.js-Module. Der E2E-Lauf mit *einer* Welt beweist keine Mehrseed- oder Vollständigkeitsprüfung des gesamten Projekts. `P07` bleibt ausschließlich ein kompatibler Grundriss-Schemawert, **keine zweite Welt**.
