# DEV38 – Agenten-Leitstelle / lokale Arbeitsplanung

Basis: frisch entpacktes DEV37-Release.

## Änderungen
- `tools/studio/research-planner.mjs`: deterministische, lesende Planungsprojektion aus maximal 20 Laufberichten, dem vorhandenen Live-Evidenzfenster des zuletzt aus dem Studio gestarteten Laufs und der Forschungsakte. Technische Verdachtsfälle zuerst; Lebenssignale bleiben Beobachtungen. Wiederholte Live-Signale erfordern mindestens drei Stichproben, unterschiedliche Weltminuten und keine bekannte Evidenzlücke für eine Untersuchungsempfehlung. Handlungsfehler werden nach Bewohner und Grund gruppiert, getrennte Trace-IDs gezählt; abgebrochene/abgelaufene Handlungen nicht als FAILED behandelt. Empfehlungen enthalten vorläufige Arbeitsschritte und bis zu sechs Quellenbeschreibungen je Gruppe. Ähnliche Berichtsfindings werden nach Art und Code/Titel gruppiert, nicht als gleiche Ursache betrachtet.
- Bestehende Forschungsaufträge mit Planungsmarker im Reproduktionstext werden verknüpft; manuelle Priorität und Status bleiben unverändert. Ein abgeschlossener Auftrag für einen alten Lauf schließt neue Laufbefunde nicht automatisch. Offene Forschungsaufträge erscheinen nach Priorität und Aktualität sortiert. Maximal 30 Vorschläge und 20 offene Einträge in der Antwort.
- `menu-server.mjs`: authentifizierter lokaler GET `/api/research-plan`, keine neue Schreibroute, keine Modellaufrufe oder Prozessstarts. Die gespeicherten Entwürfe verwenden unverändert die bestehende validierte Forschungs-API.
- `menu.html` / `menu.js`: eigener Navigationsbereich mit Empfehlungen, Quellen, Arbeitsschritten und offenen Aufgaben; automatische Aktualisierung alle zehn Sekunden bei sichtbarer Leitstelle, keine DOM-Neuerstellung bei identischen Daten.
- `test-runner.mjs`: neuer Quick-Schritt einschließlich TAP-Erfolgskontrolle.

## Abnahme
- `node --test tools/studio/*.test.mjs tools/developer-agent/alpha-research-agent.test.mjs tools/alpha-observation.test.mjs`: 78/78 bestanden, null fehlgeschlagen oder übersprungen, 8,8 Sekunden. Enthält sechs neue Planer-Tests, zusätzliche reale Studio-Alpha-Integration sowie Hintergrundleser-Gegenprobe. Geprüft: fehlende Evidenz, Prioritäten, Gruppierung, Deduplizierung, alte abgeschlossene Aufträge, Authentifizierung, keine automatische Mutation oder Provider-Aufrufe, manuelles Speichern, Wiedererkennung nach Neustart. Nach kleiner abschließender UI-/Textänderung: sechs Planer-Tests erneut bestanden; JS-Syntaxprüfung bestanden.
- `node tools/check-architecture.mjs`: 330 Produktionsdateien, 29 zulässige Kanten, keine Grenzverletzung.
- `node tools/check-runtime-build.mjs`: 127 Module verifiziert.
- Vergleich aller ausgelieferten Dateien in `simulation`, `mind`, `memory`, `render`, `dashboard`, `web-preview` gegen DEV37: bytegenau unverändert.
- Offizieller Release-Packer prüft sechs Release-Gates und sämtliche Archivprüfsummen.

## Grenzen / bewusst gewählte Entscheidungen
- DEV38 ist die erste regelbasierte Leitstelle, nicht der vollständige in DEV36 geplante autonome Orchestrator. Keine persistenten ausführbaren Teilaufgaben, Zielzerlegung per Modell, Pause/Abbruch eines Arbeitsplans, selbstständige Untersuchungen, parallelen Agentenjobs oder neuen Quota-Pfade. Arbeitsschritte sind unverbindliche Vorlagen, keine erledigten Prüfschritte. Provider und bestehende manuelle Patch-Werkstatt unverändert.
- Vorschläge werden bei Abruf berechnet, nicht eigenständig im Hintergrund ausgeführt. DEV37-Hintergrundleser bleibt aktiv. Nur der zuletzt im Studio gestartete Lauf wird als Live-Quelle betrachtet. Berichtsinventar wird beim Abruf synchron gelesen; Last bei vielen großen Berichten nicht vermessen. Live-Lesekonflikte können vorübergehend BUSY ergeben. Kein kanonischer Journalzugriff, keine kausale Diagnose. Gleiche Hinweise können in unterschiedlichen Szenarien unterschiedliche Ursachen haben.
- Gruppierung und Verknüpfung sind heuristisch; der Marker im manuell editierbaren Reproduktionstext ist kein separater unveränderlicher Fremdschlüssel und keine Sicherheitsgrenze. Bearbeitung des Markers kann Wiedererkennung aufheben. Quellen im Entwurf sind auf den bestehenden verifizierten Laufanker begrenzt; weitere Referenzen sind Text, kein bestätigter Journalnachweis. Kein globaler Schutz vor manueller Doppelerfassung. Ein offener verknüpfter Auftrag wird nicht automatisch verändert. Abgeschlossene Fälle können bei neuen Laufquellen wieder vorgeschlagen werden. Vorschläge können aus dem begrenzten Fenster herausfallen.
- Keine visuelle Browser-Abnahme, echte Provider-Anfragen, Docker-Prüfung, vollständige Quick-Suite oder Langzeittest ausgeführt. Keine Änderungen am automatischen Alpha-Agenten, Watchdog, Launcher, Bewohnerverhalten oder öffentlichen API-Vertrag.

## Nächste Schritte
DEV38b: persistenter, begrenzter Aufgabenlebenszyklus mit manuell autorisierten Zielen und Arbeitsbudgets, klare Pause-/Abbruchsemantik. DEV39: kanonische, beschränkte Journalprojektion als Grundlage evidenzbasierter Ursachenforschung. Keine weitere Autonomie ohne belastbare Belege und Sicherheitsgrenzen.
