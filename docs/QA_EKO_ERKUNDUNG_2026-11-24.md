# QA – Persönliche Eigeninitiative: freiwillige Erkundung

**24. November 2026. Ausgangspunkt:** `AI_Living_World_Erfahrungslernen_2026-11-24.zip`. Architekturstandard und kanonischer WorldStore unverändert.

## Umsetzung

- `resident-goal-pilot.mjs`: vorhandene persönliche Zielprojektion `EXPLORE` kann nun über bereits autorisierte `ROAM`-Intents ausgeführt werden. `OPEN` berücksichtigt die bestehenden Prioritäten von `NOURISH`, `CULTIVATE` und `EXPLORE`; das frühere `AUTO` bleibt auf Nahrung und Garten begrenzt. Ein optionaler direkter `EXPLORE`-Modus dient Tests. Motivschwelle 30/100 (bei unverändertem Neugier-Score entspricht dies 5/10). Grundbedürfnisse und bestehende Aufgaben haben Vorrang. Keine neue Ausführungsqueue.
- `cognition-bridge.mjs`: optional angereicherte actor-scoped ROAM-Angebote; höchstens 16 nahe Koordinaten (Abstand 4/7 Kacheln in acht Richtungen), bestehender Route-Preview, maximal 20 Routenschritte, keine fremden privaten Räume, Sanitär- oder unzugewiesenen Zimmer als Erkundungsziele. Die eigene Wohnung und Gemeinschaftsbereiche bleiben möglich. `canStartElective` schützt laufende Aufgaben auch beim Anstoßen/Wiederholen des Pilot-ROAM. Die generelle ROAM-Registrierung und der Weltkern bleiben unverändert. Zielpunkte stammen aus der aktuellen Position und der vorhandenen Kartengeometrie, **nicht** aus neu erlerntem sensorischen Weltwissen.
- Eine persönliche bestätigte Ankunft mit gültiger Evidenzversion kann spätere Ziele im Umkreis von zwei Kacheln ausschließen; maximal 2880 Simulationsminuten, begrenzt durch die vorhandenen jüngsten 12 persönlichen Intents im globalen 60-Einträge-Ring. Nach bestätigter Erkundung 90 Minuten Pause, nach erfolglosen/abgebrochenen Intents 30 Minuten Pause; fehlgeschlagene Zielregionen werden bis 180 Minuten gemieden. Keine neue Langzeitgedächtnisstruktur; ein Eintrag kann durch Ringverdrängung früher verschwinden. Konkrete Auswahl: kürzeste verbleibende Route, stabile Koordinaten-Tie-Breaks. Kein Zufallsziel und keine unbeschränkte Handlungsfreiheit.
- `server.mjs`, `launcher.mjs`: vorhandener Zielpilot nutzt die Option nur bei `OPEN` oder `EXPLORE`. Freiwillige Aktivierung über `ALW_OPEN_GOAL_PEOPLE` mit bekannten Bewohner-IDs; Standardstart, bestehende `AUTO`-Semantik, Persistenz, Event-Schemas und Architekturpolicy bleiben unverändert. Der reguläre Launcher behält auch bei Opt-in seine vorhandene Siedlungsautomatik und Governance. Die isolierte Abnahme setzt beide bewusst auf aus.

## Nachweis und Grenzen

Gezielt **5/5 PASS**, Node 22.16.0. Vier reine Vertragstests: Legacy AUTO unverändert; eigene bestätigte Erfahrung verändert Zielwahl; fremde, zukünftige, unbelegte Erfahrung beeinflusst sie nicht; dringliche Bedürfnisse, geringe Neugier, offene Aufgaben, ungültige Ziele und fehlende Alternativen werden berücksichtigt. Die Kausalprobe der Zielwahl arbeitet mit Testdaten, nicht mit einem zweiten tatsächlich ausgeführten Erkundungsweg.

Ein realer Integrationstest mit sechs Bewohnern, Seed 17, kein LLM, keine externen Bewegungsbefehle oder Trainingsdaten: zunächst Nahrungsvorhaben, Nora registriert selbst ROAM bei Simulationsminute 549. Kalter SQLite-Neustart mitten in der Absicht, dann Ankunft Minute 553 auf Kachel (42,5), `ARRIVAL_VERIFIED`, Evidenzversion 648. Weltprüfung und zweiter Kaltstart nach Ankunft bestätigen identischen Weltzustand bzw. Intent-Ledger. Der Test endet nach der ersten bestätigten Erkundung; eine zweite freie Erkundung derselben Person mit kausal verändertem Ziel, Mehrseed und Mehrtageslauf sind noch nicht nachgewiesen. Keine neue Entdeckung von Fähigkeiten, Experimenten, freien Bauideen oder Eko A0–A8 Gesamtintegration. Keine visuelle Änderung. Kein Mac-Starttest; keine API verwendet.

Test: `npm --prefix simulation run test:exploration`; Rohbelege `test-reports/resident-exploration-targeted.tap`.

Die offenen Gates der vorherigen Ausgabe bleiben bestehen, insbesondere freier Erwerb von Mahlzeitenerfahrungen, gelernter tatsächlicher Marktkauf, freie Institutionen, FULL/Mehrseed und vollständige Eko-Wirkung.

## Gesamtabnahme

QUICK **376/376, 36/36 Schritte PASS**, ununterbrochen, 83,5 s; `test-reports/latest-quick.json`. TypeScript-Build (verfügbare Version 5.8.3, nicht die deklarierte 5.9.3) PASS mit unverändertem Fingerabdruck über alle 125 Laufzeitmodule, Architektur (276 Produktionsdateien) PASS. Node 22.16.0. FULL-Profil und Mehrseed bleiben offen.
