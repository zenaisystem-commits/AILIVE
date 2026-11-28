# AI Living World – KI-Provider-Integration / überprüfter Release-Stand

Stand: 21.11.2026. Ausgangspunkt: `AILIVEA_EKO_A5_Mahlzeitstrategien_2026-11-21.zip`.

## Entscheidung zur Architektur

**Keine LLM-Neuentwicklung.** Der zentrale Weltkern bleibt deterministisch und zuständig für Ressourcen, Besitztümer, Bewegung, Berechtigungen, Sicherheitsgrenzen und kanonisches SQLite-Journal. Die eigentliche Interpretation und freie Ideenformulierung erfolgen optional durch ein externes Gemini-Modell via bereits vorhandenen `MultiAccountLlmRouter` + `MindService`. Ein reales Handlungsvorhaben muss weiterhin eine existierende, zum ausgewählten Bewohner passende `actionId` sein. `idea` ist ein eigener Gedankenentwurf, kein neuer Befehl.

Der Radium-Entwickleragent in `tools/developer-agent/` ist unabhängig vom Spiel-Mind, wird nicht als NPC-Provider missbraucht und nicht automatisch gestartet.

## Implementiert

- `Starten.command` lädt `.env.local` im Projektroot **und** `simulation/.env.local`. Geheimnisse werden nicht ausgegeben und nicht veröffentlicht.
- `.env.example` beschreibt getrennt die optionale Radium- und Gemini-Konfiguration.
- `KI_Pruefen.command` führt standardmäßig nur einen Konfigurations- und Mock-Selbsttest aus; `--live` fordert ausdrücklich eine einzige Gemini-Testanfrage an, ohne Welt und ohne Intent.
- `mind/ai-preflight.mjs` validiert den bestehenden Gemini-Interactions-Request mit `store:false`, JSON-Antwortformat und Header-Authentifizierung. Ein echter Live-Aufruf wird nur bei `--live` versucht. Modell: `gemini-3.5-flash-lite`.
- `mind/llm-router.mjs` verarbeitet Gemini-Tokenmetadaten (`total_input_tokens`/`total_output_tokens`; alternativ native `promptTokenCount`/`candidatesTokenCount`), und gibt sie an den Mind weiter. Bei fehlenden Daten wird kein Tokenwert behauptet. `gemini_native` verwendet nun ebenfalls einen Header statt des API-Keys in der Query-URL.
- Der Interactions-Router verwirft ausdrücklich unvollständige Antworten. Fehlgeschlagene oder ungültige API-Ausgaben führen nicht zu einer autorisierten Weltaktion.
- `mind/service.mjs` nimmt optionale kreative `idea`-Texte als *nicht ausführbare* Gedanken entgegen. Sie werden zusammen mit Entscheidung und Begründung begrenzt im kanonischen Cognition-Journal protokolliert. Gemessene Token werden ebenfalls journalisiert. Unbekannte `actionId` bleibt verboten.
- `dashboard/dashboard.js` zeigt im Bewohnerinspektor die letzte KI-Entscheidung inklusive eigener Idee, ausschließlich als Text.
- `mind/provider-integration.test.mjs` prüft Interactions und native HTTP-Verträge, Tokenmetadaten, nicht abgeschlossene Antworten, Journal/Neustart und fehlende Weltwirkung freier Ideen.
- `simulation/package.json` erweitert die Tests um `test:ai-mind`.
- `tools/package_release.py` überträgt `KI_Pruefen.command` ausführbar; Spielstände, Keys und lokale Logs bleiben ausgeschlossen.

## Benutzung am Mac

1. ZIP entpacken. `.env.example` nach `.env.local` kopieren und den **eigenen** `GEMINI_API_KEY` einsetzen. Schlüssel nie in Chat/Code/README eintragen.
2. `./KI_Pruefen.command` läuft ohne Netzwerk/Modellkosten (es werden simulierte Antworten genutzt).
3. `./KI_Pruefen.command --live` führt **ausdrücklich** genau einen tatsächlichen Gemini-Testaufruf aus. Er kann gegen das Google-Kontingent gerechnet werden; überprüfe anschließend den lokalen Befund. Ein vorhandener Schlüssel garantiert keine Zugriffs- oder Gratisquote.
4. `./Starten.command` startet die fortlaufende Welt. Mit `ALW_AI_ENABLED=1` und erreichbarem Provider wird der bestehende Bewohner-Mind aktiv. Bei ausbleibendem Provider greift der lokale Fallback.
5. Im Bewohnerinspektor: `KI-Entscheidung & eigene Idee`. Nur erlaubte Intents verändern die Welt.

## Grenzen / ungeprüft

- **Kein echter Gemini-Live-Aufruf durchgeführt:** Die Arbeitsumgebung besitzt keinen Gemini-Schlüssel. Die grüne HTTP-Mock-Kette belegt Vertragstreue und lokale Verdrahtung, nicht erfolgreiche Kontoauthentifizierung oder tatsächlich kostenloses Gemini.
- Der Radium-Entwickleragent wurde nicht gegen die echte Radium Cloud aufgerufen. Dessen vorhandene Kostenkalkulation und Git-Worktree-Regeln wurden nicht umgebaut.
- Das aktuelle Weltaktionsvokabular beschränkt weiterhin ausführbare Vorschläge. Kreative `idea`-Texte erzeugen noch keine neue Fabrik, politischen Beschluss oder Weltmechanik.
- Kein unbegrenzter autonomer 30h-/72h-Lauf unter aktivem LLM nachgewiesen.
- Die große `test:world`-Suite hat beim erneuten Lauf das Testzeitlimit erreicht; sie wird nicht als bestanden gewertet. Getrennte Regressionstests sind unten aufgeführt.
- Kein neues LLM-Training, kein GPU-Bedarf für die lokale Node-Simulation. Das externe Modell arbeitet beim Provider.

## Testbilanz

| Gate | Ergebnis |
|---|---|
| `node --test tools/developer-agent/agent.test.mjs` | 22/22 bestanden |
| `npm --prefix simulation run test:ai-mind` | 24/24 bestanden (unabhängig aus dem Release-ZIP) |
| `npm --prefix simulation run test:world-contracts` | 105/105 bestanden |
| `npm --prefix simulation run test:foundations` | 8/8 bestanden |
| `npm --prefix simulation run test:controller` | 102/102 bestanden |
| `node --test mind/provider-integration.test.mjs` | 4/4 bestanden |
| `node tools/check-architecture.mjs` | 250 Dateien, 0 Grenzverletzungen |
| `node tools/check-runtime-build.mjs` | Fingerprint OK (121 Module) |
| `node tools/verify-strategy-contract.mjs` | bestanden |
| `node tools/verify-learning-contract.mjs` | bestanden |
| `npm --prefix simulation run test:world` | nicht abgeschlossen (Zeitlimit) |
| Echte Gemini-API | nicht geprüft (kein API-Key) |

Alle Prüfungen beziehen sich auf den isolierten, entpackten Projektstand. Kein realer Spielstand wurde verändert.

## Datenweitergabe

`ALW_AI_ENABLED=1` bedeutet ausdrücklich, dass die persönlichen, für den ausgewählten NPC freigegebenen Prompt-Daten zum gewählten externen Provider übermittelt werden. Im kostenlosen Gemini-API-Tarif können Eingaben und Ausgaben unter Googles geltenden Bedingungen zur Verbesserung von Produkten verwendet werden. Keine realen persönlichen Geheimnisse oder Zugangsdaten in NPC-Memories speichern. Die API-Preflight-Prüfung nutzt nur einen synthetischen, nicht weltbezogenen Prompt.
