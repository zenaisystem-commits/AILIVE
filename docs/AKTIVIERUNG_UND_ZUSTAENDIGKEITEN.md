# Aktive Abläufe und optionale Agentenfähigkeiten

**Code-Stand:** konsolidierte V8-Quelle, 21.11.2026. Abgleich: `launcher.mjs`, `simulation/sandbox-web/server.mjs`, `simulation/sandbox-web/resident-goals.mjs`, `mind/service.mjs`. Dies ist eine Bestandsaufnahme, **keine** Freigabe einer neuen autonomen Agentenintelligenz.

| Mechanismus | Regulärer `Starten.command` | Codequelle / Bedeutung |
|---|---|---|
| Einzelner Weltjournal-Kern | **aktiv** | `house-fixture.mjs` / `WORLD_ID`, `server.mjs` / `createLivingCore` |
| Aktiver Erststart-Grundriss | **aktiv** | `layout-registry.mjs` / `ACTIVE_LAYOUT_ID`, kompatibel zu alten Seeds |
| Grundbedürfnisse, Versorgung, Weltzeit und Raumlogik | **aktiv** | `server.mjs` / `dispatchMinute` und Domainaktionen |
| Automatische Siedlungsentwicklung | **aktiv** | `launcher.mjs`: `autoDevelopment: !verification ...`; `server.mjs`: `dispatchSettlementDecisions` |
| Gründungsleitung + Governance | **aktiv** | `launcher.mjs`: `enableGovernance: !verification ...`; `server.mjs`: bei neuem Grundriss wird eine Gründungsleitung ausgelost, die Wahlmechanik wird eingesetzt |
| Neuer Bedarf-Entscheidungspfad | **standardmäßig AUS** | `server.mjs`: `enableNeedDecisions=false`, wird vom regulären Launcher nicht überschrieben |
| Persönliche Ziele als lesende Projektion | **vorhanden / lesen** | `resident-goals.mjs`, an vorhandene Handlungsangebote gebunden; keine allgemeinen frei generierten Aktionsrechte |
| Ziel-Pilot mit realer Handlung | **standardmäßig AUS** | `server.mjs`: `goalPilotPersonId=null`, `goalPilotPersonIds=null`; explizit gewählte Testpersonen und begrenzte Zielarten |
| Persönliche Erkundung | **standardmäßig AUS** | `ALW_OPEN_GOAL_PEOPLE=lea,mia,tim,jonas,sarah,nora` nutzt den vorhandenen Zielpilot mit konkurrierenden Motiven `NOURISH`, `CULTIVATE`, `EXPLORE`; Governance-/Siedlungsdefaults unverändert (24.11.2026) |
| Werkstatt-Pilotpersonen | **standardmäßig AUS** | `launcher.mjs`: `ALW_WORKSHOP_PILOT_PEOPLE` standardmäßig leer |
| Aus eigener Arbeit lernen | **standardmäßig AUS** | `ALW_WORK_LEARNING=1` aktiviert begrenzte A3-Erfahrungswertung |
| Aus eigenen Mahlzeiten lernen | **standardmäßig AUS** | `ALW_MEAL_LEARNING=1` aktiviert A5-Strategiepräferenzen in Küche und beiden Markt-Entscheidungspfaden; OFF lässt beide auf ihrer Basiswahl (24.11.2026) |
| KI-Mind allgemein | **nur mit Opt-in + Provider** | `mind/service.mjs`: `ALW_AI_ENABLED=1` und mindestens ein tatsächliches Ziel; ohne Mind bleiben Offline-Regeln aktiv |
| Eigene überprüfbare Überzeugungen im Mind | **standardmäßig AUS** | `ALW_MIND_CLAIMS=1` im Mindservice, nur actor-scoped; allein dadurch keine freien Weltaktionen |
| KI-Sozialdialog | **standardmäßig AUS** | `ALW_SOCIAL_DIALOGUE=1` + aktivierter Mind; gesprochene Aussagen journalisiert und separat begrenzt |
| Öffentliche Grünflächen | **im Handlungsapparat vorhanden** | `server.mjs`: `dispatchCivicGreen`; nur zugelassene Möglichkeiten nach echten Bau-/Ressourcenvoraussetzungen; vollständiger freier Lebenszyklus noch offen |

## Architekturkonflikt – derzeit **nicht** ohne neue Abnahme umstellen

Die aktive Siedlungsentwicklung und die automatisch ausgeloste Gründungsleitung liefern verlässlich Fortschritt, können aber das Ziel einer *ohne vorgegebene Institutionen und Aufbaupflicht* entstehenden Gemeinschaft übersteuern. **Das ist kein kosmetischer Fehler und darf nicht mit einer ungeprüften Flag-Änderung an bestehenden Saves korrigiert werden.**

Nächste Abnahme sollte auf einem isolierten, neuen Welt-Seed zwei echte Varianten vergleichen: (A) aktuell kontrollierte Standardlogik, (B) dieselben Fähigkeiten und Ressourcen, jedoch ohne automatische Siedlungsentscheidung und Gründungsleitung. Beide Welten im **Test**, niemals zwei parallele Produktionswelten. Bewertet werden Grundversorgung, selbstständige Zielinitiation, gültige Rechte, Ablaufjournal, Rückschläge und Neustart.

Eko A0–A8 ist kein neues paralleles Subsystem, das wir noch einmal einführen sollten. Erfahrung und Reflexion sollen zunächst in der vorhandenen Entscheidungskette als ursächlicher Unterschied durch Tests nachgewiesen werden. Bis dahin sind die vielen bereits vorhandenen Verträge nützlich, aber keine bewiesene generalisierte Emergenz.
