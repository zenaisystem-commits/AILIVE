# Agenten-Eigeninitiative: bestehende Entscheidungswege vergleichen

**Stand:** 22. November 2026. **Änderung:** reproduzierbare Diagnostik, **keine Änderung des normalen Spielverhaltens**.

## Fragestellung

Im regulären Start bleiben automatische Siedlungsentwicklung und initiale Leitung aktiv. Der bereits implementierte persönliche Zielpilot (`resident-goal-pilot.mjs`) ist standardmäßig aus. Bevor wir daraus eine freie Lebenssimulation ableiten, müssen wir messen, welche Folgen die vorhandenen Schalter wirklich haben. Das MIT-Eko-/Erfahrungsmodell und der Simulationskern werden dabei **nicht** neu implementiert.

## Drei isolierte Vergleichsarme (gleicher Seed, gleiches Startinventar)

| Arm | Automatische Siedlungsentwicklung | Governance/Gründungsleitung | Bestehender persönlicher Zielpilot |
| --- | --- | --- | --- |
| `CURRENT_AUTO` | an | an | aus |
| `OPEN_NO_PILOT` | aus | aus | aus |
| `OPEN_WITH_EXISTING_PILOT` | aus | aus | für Lea und Mia; NOURISH |

Jeder Arm verwendet `createSandboxServer`, ein frisches, **temporäres** SQLite-Journal und einen echten Kaltstart. Der Spielstand unter `simulation/data/` wird niemals geöffnet. Alle Arme nutzen dieselbe feste Ziehung der Gründungsleitung (falls aktiv). `world.verify()`, Frame-Vergleich und erneut berechnete persönliche Ziele müssen vor und nach dem Neustart identisch sein.

**Wichtig:** Dieses Experiment schaltet in den offenen Armen *zwei* Automatismen gemeinsam ab. Die Differenz zeigt daher nicht isoliert, welchen Anteil einer der beiden hat. Das ist auch kein Beweis dafür, dass Bewohner kreativ oder frei neue gesellschaftliche Institutionen erfinden.

## Gemessener Ist-Zustand

1. **Drei Seeds (17, 41, 73), je drei Simulationsminuten:** 9/9 isolierte Weltläufe erfolgreich, jeweils mit überprüftem SQLite-Neustart. In den beiden Armen ohne Zielpilot wurden jeweils 0 Zielpilot-Intents registriert, im Arm mit Pilot jeweils 2. Alle Arme begannen mit 4 Broten und 4 Äpfeln in der gemeinsamen Vorratsstelle; keine Mahlzeit wurde in diesem kurzen Fenster abgeschlossen.
2. **Seed 17, 60 Minuten:** `CURRENT_AUTO` 1 dokumentierte Mahlzeit, `OPEN_NO_PILOT` 1 Mahlzeit, `OPEN_WITH_EXISTING_PILOT` 2 Mahlzeiten. Nur der Pilotarm registrierte 2 persönliche Intents; davon wurde 1 bestätigt und 1 blieb offen. Alle drei Journale überstanden den Kaltstart. Dieser Lauf belegt einen *begrenzten*, realen Einfluss der bereits existierenden Zielsteuerung auf Nahrungshandlungen – nicht eine neue Zielart oder offene Emergenz.
3. **60 Minuten x drei Seeds:** Der kombinierte Langvergleich wurde durch das Zeitlimit beendet, **kein PASS**. Für künftige Langvergleiche müssen Teilergebnisse begrenzt und robust persistiert werden. Den kurzen Test nicht als 30-Tage-Nachweis ausgeben.

## Schutzregeln

- Echte bestätigte Ziel-Mahlzeiten müssen einen passenden `life.history`-Eintrag derselben Person und Nahrung haben; das Journal-Receipt allein genügt nicht.
- Der Test darf keine Rechte/Handlungen erfinden und verwendet ausdrücklich dieselbe kanonische Engine.
- Neue Modi sind **nur Testkonfigurationen**, keine zweiten produktiven Welten oder zusätzlichen Starter-Szenarien.
- Keine Veränderung an Startbefehlen, persistierten Welt-IDs, Speicherschema, Entscheidungsbesitzern oder Architektur-Policies.

## Reproduzieren

```bash
npm --prefix simulation run test:agency:ablation
npm --prefix simulation run test:agency:compare
node simulation/scripts/verify-agency-ablation.mjs --minutes 60 --seeds 17
```

`test:agency:ablation` gehört zum regulären QUICK-Läufer. `test:agency:compare` ist ein separater kurzer Drei-Seed-Vergleich. Der 60-Minuten-Lauf ist optional, nicht Bestandteil von QUICK. Individuelle Daten im JSON sind **Test-Beobachtungen**, keine öffentliche API.

## Offene Abnahme – erst dann weiterschalten

- Mehrseitiger, nachweisbar gebundener Zusammenhang: **eigene Erfahrung → revidierte Priorität → andere gültige Entscheidung → ausgeführte Weltaktion → Neustart** unter Eko A0–A8 (aktuell nicht durch diese neue Prüfung bewiesen).
- Der persönliche Pilot kennt derzeit nur `NOURISH` und `CULTIVATE`; weitere Ziele nicht als bereits implementiert ausgeben.
- Die Wirkung von Governance und Siedlungsautomatik getrennt abtragen; danach 30-Tage-Mehrseed-Vergleich mit Kostenbegrenzung, ohne ungedeckte Erfolgsaussage.

**Fazit:** Messbare begrenzte Eigeninitiative existiert. Die Architektur für offene Lebensgestaltung ist noch nicht ausreichend kausal bewiesen, um die Aufbauschalter im produktiven Start einfach umzulegen.
