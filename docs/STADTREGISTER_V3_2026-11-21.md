# V3 – Kanonische Stadtteilvermessung und Grundstücksregister

**Stand:** 21.11.2026 · **Welt:** unverändert eine aktive SQLite-Welt · **Status:** Vermessung; keine Baugenehmigung

## Ergebnis

Das frühere Stadtatelier entwarf nur eine Illustration. Die V2-Brücke kann tatsächliches Gelände nach Osten oder Süden über `MapBoundsExpandedV2` erschließen, innerhalb der bisherigen Weltgrenze von 128×128 Kacheln. V3 ergänzt dazu ein **optionales, versioniertes Journal-Register** mit Stadtteil-ID, globaler Rechteckgrenze, Designfingerabdruck und unterschiedlichen Grundstücks-Rechtecken (Nutzungsabsicht: `building`, `garden`, `park`). Es existiert kein neues Welt- oder Speichersystem.

Neue kanonische Aktion: `CITY_SURVEY` (ausschließlich `world`/Host). Neues Event: `CityDistrictSurveyedV1`, genau ein journalisierter Commit. Neues optionales `DomainStateV2.citySurveys` mit Schema-Version 1. Historische Spielstände ohne Register bleiben ohne Migration gültig; ein leeres Register wird nur lesend als leere Liste projiziert.

`simulation/sandbox-web/city-survey-bridge.mjs` vergleicht den vor der Erweiterung erzeugten Plan mit einem nachkonstruierten deterministischen Entwurf, prüft den SHA-256-Kurzfingerabdruck, die inzwischen offene Anschlusskachel und die vollständigen neuen Kartengrenzen. Der Survey-Commit muss direkt nach erfolgreichem Terrain-Commit und vor jeder weiteren Weltänderung erfolgen. Er ist **kein** Teil des Terrain-Commits; eine spätere Phase kann hier eine atomare Transaktionskette hinzufügen. Entwürfe dürfen keine fremden Zimmer überschreiben, Grundstücke dürfen einander oder bereits vermessene Stadtteile nicht überlappen. Der Domänenkern prüft Kachelgrenzen und vollständige Zugehörigkeit jedes Grundstücks zu bestehenden öffentlichen `park`-Zonen. Eine Parzelle kann nicht als Eigentum, gebauter Wohnraum oder Freigabe ausgegeben werden.

Relevante Dateien:

- `simulation/src/core/domain-city-survey.ts`: Schema, Domänenprüfung, optionale Journalprojektion
- `simulation/src/core/domain-v2.ts`: Event-Vorbereitung, Authentifizierung, Replay und Zustandsprüfung
- `simulation/adapters/living-core.mjs`: kanonisches Lesen und Trusted-Command
- `simulation/sandbox-web/city-survey-bridge.mjs`: deterministischer Geländeanbindungscheck
- `simulation/sandbox-web/server.mjs`: nur lesender Endpoint `GET /api/city/surveys`, intern `app.registerCityTerrainSurvey(proposal)`
- `dashboard/index.html`, `dashboard/dashboard.js`: separate Vermessungsübersicht mit realen, gespeicherten Grundstücksmaßen
- `simulation/sandbox-web/city-survey.integration.test.mjs`: isolierte WorldStore-/SQLite-/Sicherheitsprüfung

## Rechte und Status – bewusst noch nicht vorhanden

Alle neu eingetragenen Grundstücke haben unveränderlich `landRights: UNASSIGNED`, `approval: NOT_REQUESTED`, `buildings: NOT_BUILT`, `status: SURVEY_ONLY`. Dies sind **explizite Negativzustände**, keine implementierten Rechteverträge. Bestehende Zustimmungs-, Bau-, Material- und Bewohnerentscheidungen bleiben unverändert. Das Registry-Event platziert keine Häuser, sperrt keine Kacheln, ändert keine Wege, verbraucht keine Ressourcen und stößt keinen NPC-Bauauftrag an.

Der Schutz verhindert gerade, dass ein KI- oder Grafikplan als genehmigte Maßnahme ausgeführt wird. Die spätere Implementierung muss für jeden konkreten Grundstücksantrag das existierende Gemeinschafts- und Bauauftragsmodell mit nachweisbarer Zustimmung, Finanzierung, Ressourcen, realer Bauarbeit sowie geprüfter Navigation verbinden. Erst dann darf eine Änderung als gebaut veröffentlicht werden.

## Überprüfung

- `npm --prefix simulation run build`
- `npm --prefix simulation run test:city-survey`
- `npm --prefix simulation run test:city-terrain`
- `npm --prefix simulation run test:quick`

Der neue Test prüft unter anderem: leerer Weltzustand, explizite Geländeerweiterung, persistente Erstvermessung, unveränderte Konstruktion, unzulässige Grundstücke, manipulierte Pläne und Hashes, unzulässiges HTTP-Schreiben, den unveränderten SQLite-Wiederanlauf und zwei verschiedene Vermessungen nach jeweils getrennten Erweiterungen.

## Grenzen / Nächster Meilenstein

1. **Keine freie Sector-Engine:** Die kanonische Karte bleibt maximal 128×128 Kacheln, Erweiterungen bisher nur nach Süden/Osten. Der Atlas unterstützt größere und auch negative *Entwurfskoordinaten*, die reale Navigation noch nicht.
2. **Keine autonome Planungsentscheidung:** Das Register ist technisch vorhanden, wird aber nur durch einen expliziten Host-Aufruf befüllt. Das Dashboard zeigt nur Vermessungen, erzeugt sie nicht selbst. Keine stillschweigende Besiedlung.
3. **Keine Grundbuch-/Baugenehmigungssemantik:** Zuerst benötigen wir Grundstücksberechtigungen und abgestimmte Nutzungsanträge, getrennt von den tatsächlich errichteten Objekten.
4. **Praktischer nächster Schnitt:** Bewohner können einen begründeten Vorschlag für ein bereits vermessenes Grundstück einreichen → bestehende Regeln entscheiden über Zustimmung und Ressourcen → die kanonischen Bauaufträge prüfen Kollisionsflächen, Arbeitsminuten und Nachbarschaftswege → erst danach bauliche Veränderung.
