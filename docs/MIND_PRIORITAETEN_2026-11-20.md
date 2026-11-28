# AI Living World – Abschnitt: persönliche Prioritäten für Mind (20.11.2026)

## Ziel und Umfang

Der bereits vorhandene Mind-Entscheidungsweg erhält eine **reine, begrenzte Prioritätsprojektion** aus den bestehenden autorisierten Handlungsmöglichkeiten, dem Hunger, Persönlichkeitsmerkmalen, dem Haushaltskontostand sowie **eigenen bestätigten Episoden und verifizierten vorherigen Absichtsausgängen**. Keine zweite Welt, kein zweiter Planer, keine neue Domäne, keine SQLite-Änderung und keine Migration.

## Umsetzung

- `mind/decision-priorities.mjs`: deterministische, schreibfreie `rankResidentChoices`. Jede bereits verfügbare Wahl erhält eine Punktezahl und verständliche Begründungen. Nur `EXPERIENCED`-`EPISODE`-Erinnerungen mit `sourceEventId` aus den vergangenen 2880 Minuten dürfen eine passende freiwillige Wahl (Garten, Arbeit; Essen) um maximal 8 Punkte stärken. Neuere bestätigte `FAILED`/`EXPIRED`-Ergebnisse derselben Handlungsart senken die Priorität für maximal 180 Minuten um 12 Punkte. Berichte/Inferenzen sind niemals Erfolgsbelege.
- Bei Hunger >= 75 und tatsächlich verfügbarer `EAT`-/`PANTRY`-Option werden andere freiwillige Mind-Optionen **nicht** angeboten. `NONE` bleibt erlaubt; die echte, physisch verifizierte Nahrungsversorgung verantwortet weiter die bestehende Welt-Policy. Ein Bewohner mit Blasenwert >= 73 wird für einen neuen freiwilligen Mind-Aufruf zunächst übersprungen; die etablierte Bad-Policy bleibt zuständig.
- `mind/service.mjs`: Auswahl/Rangfolge und `FOOD_FIRST` gelangen erst **nach** privatem, versioniertem Erinnerungsabruf und vor dem Modellaufruf in den Prompt. Nur die tatsächlich erlaubten Kandidaten können anschließend beim Weltserver registriert werden; der Server validiert sie weiterhin unabhängig.

**Nicht behauptet:** Das ist noch kein universeller Arbiter für Wasser, Garten, Arbeit, Care und Mind. Ohne aktive API steuert weiterhin die vorhandene deterministische Basissimulation. Ein Modell kann den angezeigten Prioritätswert ignorieren oder `NONE` wählen; ein Lerneffekt durch ein externes Modell ist nicht belegt.

## Gezielte Tests

`node --test mind/decision-priorities.test.mjs mind/memory-context.test.mjs mind/service.test.mjs`

**14/14 bestanden:** Erinnerung gegenüber Gerücht/Alterung; zeitlich abklingende Fehlschlagsgewichtung; Hungerpriorität; abgewiesener unzulässiger Modellvorschlag (kein Weltintent); bestehende private Recall-, Budget-, Provider- und Intent-Tests.

Vollständige Simulationssuite und 72h-Langlauf absichtlich **nicht** erneut gestartet.

## Mac-Start

Archiv entpacken und `Starten.command` öffnen. Node.js >= 22.13 notwendig. Bei Bedarf über Terminal starten: `cd /Pfad/zu/AI_Living_World && ./Starten.command`. Browseradresse: `http://127.0.0.1:4242`. Ohne API-Key vollständig lokale deterministische Simulation. Neue Weltdatei wird beim ersten Start in `simulation/data/world.sqlite` angelegt. Nicht notwendig, `npm install` oder `npm run build` auszuführen, solange der im Paket enthaltene Fingerprint zum unveränderten Quell-/Buildstand passt.
