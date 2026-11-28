# DEV36 – Simulationsforschung: erster lokaler Baustein
Basis: ausgeliefertes DEV35-ZIP, frisch entpackt.

## Änderungen
- `tools/studio/simulation-research.mjs`: reine lokale Triage-Funktion über vorhandene begrenzte Laufprojektion. Technische Verdachtsfälle von Lebenssignalen getrennt, bekannte Warncodes dedupliziert, fehlende Abdeckung nicht als Erfolg gewertet. Wiederkehrende Nullminima nur als Stichprobenfenster dargestellt.
- `tools/studio/run-inventory.mjs`: lokale Entwürfe in bestehender authentifizierter Laufübersicht, keine zusätzlichen Datei- oder Netzwerkzugriffe.
- `tools/studio/menu.{html,js}`: Anzeige unter Auswertung, manuelle Übernahme in den bestehenden Forschungseditor; keine automatische Speicherung. Versionsanzeige DEV36 und Korrektur des alten Hinweises zum Terminalverfahren.
- `tools/studio/simulation-research.test.mjs`: fünf Tests, einschließlich realer Dateiprojektion und expliziter Speicherung mit validierter Quellenverknüpfung.
- `docs/PLAN_SIMULATION_RESEARCH_DEV36.md`: weitere Entwicklungsplanung.

## Ausgeführt
- `node --test tools/studio/*.test.mjs tools/developer-agent/alpha-research-agent.test.mjs`: 59/59 bestanden, 0 Fehler (8,5 s).
- `node --check tools/studio/menu.js`: bestanden.
- `node tools/check-architecture.mjs`: 328 Produktionsdateien, 29 zulässige Abhängigkeitskanten, keine Grenzverletzungen.
- Release-Packer führt sechs Architektur-/Runtime-Gates und vollständige ZIP-Prüfsummenprüfung aus.

## Grenzen
Triage liest nur vorhandene projizierte Berichte (bis zu 20 Läufe, 40 aktuelle Warnungen und 30 Tagesfenster je Lauf; keine lückenlose Erfassung). Laufstatus kann bei einem abrupten Stopp veraltet sein. Die Auswertung zeigt jeweils den gespeicherten Stand, keine automatische Echtzeitüberwachung. Keine LLM-Anfragen, keine reale Docker-Prüfung, kein visueller Browser-Test und keine vollständige Quick-/Langlauf-Suite in dieser Version. Keine neue Agenten-Leitstelle oder automatischen Experimente implementiert. Provider-Auswahl und automatische Alpha-Anbindung unverändert. Simulationskern, Mind, Memory, Renderer, Dashboard, Watchdog und Coding-Agent-Runtime nicht verändert. Der lokale Hinweis ist kein Beleg einer Ursache. Der Benutzer muss Entwürfe selbst speichern; Duplikate über wiederholtes manuelles Speichern sind möglich.
