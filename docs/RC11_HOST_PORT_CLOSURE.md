# RC11 — Host Port Closure I

**Status: Teilabschluss der Host-Schnittstellen; Architektur-Freeze OFFEN.** Ausgangspunkt ist RC10. Keine Änderung an TypeScript-Domain, kompilierten Domain-Modulen, SQLite-Schema, Standardprofil, Dispatch-Reihenfolge oder Aktivierung. Keine neuen Abhängigkeiten, kein Weltreset.

## Umsetzung

Die bestehenden Operational Ports in `simulation/sandbox-web/operational-world-ports.mjs` wurden erweitert: `createCivicGreenPort`, `createCottagePort`, `createVisitorPort`. Fünf bestehende Dispatcher bekommen im produktiven `server.mjs` nur noch ihren Port, nicht mehr das gesamte WorldStore-Objekt. Die Zustandsabfragen bleiben Kopien; Mutationen erfolgen weiterhin via kanonischer WorldStore-Validierung und Journal. Die bestehenden Entscheidungsregeln bleiben in ihren jeweiligen Policy-Modulen.

| Port | Zuständigkeit | Verbotene Beispiele |
|---|---|---|
| civicGreen | assign, step, release, Weg des zugewiesenen Arbeiters | fremde Arbeit, Beschaffung |
| cottage | Bewohneranfrage, Storno, Gründerfreigabe, Beschaffungsmandat, Cottage-Regen und -Lieferung | fremde Anfrage, ADMISSION-Mandat, Werkzeuglieferung |
| visitor | bekannte Kontakte, Admission-Mandat, Annäherung bei akzeptiertem Besuch, Peer-Begegnung | fremde Kontakt-ID, Procurement-Mandat, Bewegung ohne Besuch |

Die Ports prüfen Aktionsform, Akteur und relevante Referenzen. Bestehende Domain-Validierung ist weiterhin entscheidend für tatsächliche Berechtigung und Machbarkeit (z. B. Wege, Besuchsberechtigung, Geld, Saatgut). Der Besucherport erlaubt Navigation während eines akzeptierten Besuchs; er beweist selbst nicht, dass eine konkrete Zielkoordinate der optimale Besuchsweg ist. Der Host behält die bestehenden vertrauenswürdigen Eligibility-Callbacks. Die Ports sind keine Sandbox gegen beliebigen JavaScript-Code.

`architecture/policies/operational-port-scopes.json` dokumentiert die feste Obergrenze. Nach Validierung wird ausschließlich die modulinterne FIXED-Liste verwendet; nachträgliche Mutation eines übergebenen Konfigurationsobjekts kann die Rechte nicht erweitern. Der vorhandene statische Release-Gate `tools/check-operational-ports.mjs` prüft alle acht Operational-Dispatcher und ihre direkten Aufrufe, zusätzlich zu den bisherigen drei Governance-/Decision-Dispatchern. Er ist eine statische Quelltextprüfung, keine vollständige JS-Datenflussanalyse.

## Inventar und Restarbeiten

`RC11_HOST_ACCESS_INVENTORY.json` inventarisiert alle 33 Einträge des bestehenden Dispatcher-Ownership-Vertrags anhand der direkten ersten Aufrufargumente im Host. RC10: 6 benannte Ports, 26 direkte Weltübergaben, 1 Kontextübergabe. RC11: 11 benannte Ports, 21 direkte Weltübergaben, 1 Kontextübergabe. Das Inventar ist eine Dokumentation, keine neue Berechtigungsquelle und keine vollständige Erfassung sämtlicher Host-Hilfsfunktionen, HTTP-Routen oder Rückrufpfade.

Nächste Reihenfolge: (1) Wasser, Property und Versorgung; (2) Lebensbedürfnisse, Kochen und Nahrung/soziale Hilfe einschließlich submitSoft-Callbacks; (3) Erwerbsarbeit, Garten, Wartung und Werkstatt; (4) Einrichtung und Aufnahmeentscheidungen; (5) Kontext und verbleibende Host-Hilfs-/Rückrufpfade prüfen; (6) historische Direktstarts und Betriebswege konsolidieren; (7) Freeze-Review, frischer 48h-Freilauf und praktische Abnahme. Bestehende Ports erweitern statt zusätzliche alternative Koordinatoren einführen. Reihenfolge kann sich durch Abhängigkeiten der vorhandenen Helfer ändern.

## Prüfungen

- 37/37 gezielte Port-, Wiring-, Grünflächen-, Cottage- und Besuchervertragstests, darunter ein Cottage-Ablauf durch den neuen Port.
- 9/9 Besucher- und Gründer-Host-Tests, inklusive tatsächlicher Besuchsbewegung, Kaltstart und Replay.
- 10/10 Start-/Hardening-/Unified-Start-Tests.
- 438 Produktionsdateien ohne Modulgrenzverletzung; 0 statische Runtime-Zyklen. Alle 155 bestehenden TypeScript-Quell-/JS-Dateipaare stimmen mit dem bisherigen Build-Fingerprint überein; kein neuer TypeScript-Build in RC11 erforderlich oder behauptet. Exakter TypeScript-5.9.3-Build bleibt offen.
- 4h-Profilbeleg und Vergleich siehe `RC11_OFFLINE_4H.json`, RC10-Baseline `RC10_OFFLINE_4H.json`.
- Der separate lange Grünflächen-Freilauf ist nicht Voraussetzung der kurzen Standardprofilregression und muss vollständig abgeschlossen werden, bevor er als bestanden gilt. Ein neuer 48h-Standardprofil-Freilauf, native Geräteprüfung und Live-LLM bleiben offen.
