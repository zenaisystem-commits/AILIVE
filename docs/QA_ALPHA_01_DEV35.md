# DEV35 – Adaptive Studio Agent & Provider-Auswahl

Stand: 25. November 2026. Basis: DEV34 Studio Patch Workshop. Node 22.16.0, Linux.

## Implementierung
- Neue zentrale Provider-Adapter für Radium, Gemini, OpenAI, Anthropic, OpenRouter. Feste HTTPS-Ziele, Header-Authentifizierung, keine Weiterleitungen, Antwortgröße und Zeit begrenzt; kein automatischer Retry oder Studio-Provider-Fallback. OpenRouter kann intern routen; Modellkompatibilität ist anbieterseitig.
- Private Projekt-Schlüssel und dauerhaftes Agentenprofil (Anbieter, Modell-ID, Eingabe-/Ausgabepreis je Million Token, 2–3 Runden). Neue Schlüssel werden nicht an Welt-/Wartungsprozesse übergeben. Die vorhandene Gemini/Radium-Live-Bedingung bleibt bestehen.
- Adaptive Forschung: lokale Vorauswahl, begrenzter Abhängigkeitskatalog, je Zwischenrunde höchstens eine zusätzliche indexierte Quelle, abschließende Hypothese/Testplan/optionaler inaktiver Diff. Maximal fünf Quellen, 80 KiB kumulierte Quellen, 100000 Bytes Prompt. Budgetreservierung vor jeder Anfrage im gemeinsamen bestehenden Coding-Agent-Budget; keine garantierte reale Abrechnungsgrenze. Falsche Preise können zu fehlerhafter Kostenschätzung führen. Bei Unterbrechung keine automatische Wiederholung.
- Dauerhafte Berichte einschließlich Runden, Anbieter/Modell, Teilbefunden und Scope. Vorwissen desselben Auftrags und Anbieters nur bei unverändertem vollständigem Abhängigkeits-/Quellen-/Vertragsscope. Lokale Hinweise auf verwandte offene Aufträge, nicht an Provider übertragen.
- Neue Berichte in vorhandener Patch-Werkstatt; bei zwei konkurrierenden Vorschlägen derselben Revision blockiert Freigabe. Dieselbe isolierte QA, explizite Hash-Freigabe und Rücknahme; nur die drei bereits zugelassenen technischen Module.
- Studio-UI im vorhandenen Design: zusätzliche Schlüsselformulare, Metadaten-Tests, Profil, Rundenanzeige, verknüpfte Aufträge, Bestätigungsdialog mit Anbieter/Modell/Budget. Server vergleicht bestätigtes Profil und Budget mit aktuellen Werten. Keine Änderungen am Simulationskern, Mind, Memory, Renderer, Dashboard, öffentlichen API- oder automatischen Alpha-Agenten-Code.

## Tests
`node --test tools/studio/*.test.mjs tools/developer-agent/*.test.mjs tools/alpha-local-settings.test.mjs tools/alpha-release-manager.test.mjs`:
121/121 bestanden, 0 fehlgeschlagen, 0 übersprungen (9,53 s). Darunter 15 neue adaptive Tests und ein neuer Patch-Integrationstest. HTTP-Integration über echten lokalen Studio-Server; Modell-/Docker-Antworten simuliert. Abgedeckt: alle fünf Adapter, Budget vor und zwischen Runden, Quellenänderungen, unzulässige Pfade, fremde Schlüssel im Prompt, Profilkonflikte, gespeicherte Berichte, 2/3 Runden, Wiederverwendung, lokale Verknüpfung, Patch-Freigabe und Rollback an Testdatei. Die vorhandenen Studio-, Agenten- und Release-Tests bleiben grün.

`node tools/check-architecture.mjs`: 327 Produktionsdateien, 29 erlaubte Kanten, keine Verletzung.
`node tools/check-runtime-build.mjs`: 127 Module verifiziert.
`node --check tools/studio/menu.js`: bestanden.

## Grenzen
Keine echten Provider-Schlüssel oder kostenpflichtigen Anfragen benutzt. API-Vertragsprüfung mit Mock-Responses, keine Garantie für jede Modell-ID/Preis/Anbieterfunktion. Keine echte Docker-Ausführung und keine visuelle Browser-Abnahme. Vollständige Simulations-Quick-Suite und Langlauf nicht erneut ausgeführt. Neue Anbieter gelten nur für manuelle adaptive Studio-Forschung; die Bewohner-KI und automatische Alpha-Fehleranalyse bleiben unverändert bei Gemini/Radium. Teststrategien werden vorgeschlagen, nicht ungeprüft ausgeführt. Verwandtschaftshinweise sind einfache heuristische Vorschläge, kein automatisches Prioritäts-/Aufgabenmanagement. Private Projektdateien sind nicht verschlüsselt; offizielle Release-Verpackung schließt sie aus.
