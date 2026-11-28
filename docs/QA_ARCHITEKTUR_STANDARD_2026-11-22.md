# QA – verbindlicher Architekturstandard (22. November 2026)

**Basis:** vollständiges letztes Markt-/Architektur-Projektpaket; eine aktive persistente Welt. Der Standard schützt **nur** die kritischen Grenzen, nicht jede einzelne interne Funktion.

## Was implementiert ist

- `tools/check-architecture.mjs`: explizite, eng gefasste Obergrenzen für Importrechte der Domain-, Readmodel-, Mind-, Renderer- und Dashboard-Schicht, für sieben vorhandene private Module und für direkte `node:sqlite`-Zugriffe. Ein Edit an `architecture/blocks.json` allein darf diese Obergrenzen nicht erweitern oder eine bestehende Privatsperre entfernen.
- `tools/check-architecture.test.mjs`: fünf neue Negativ-/Vertragstests: unerlaubte Domain-Imports, gelöschter Schutz für `world-writer`, zusätzlicher privilegierter Port-Aufrufer, neuer SQLite-Leser, bewusst verengte Rechte. Zusammen 13/13 Architekturtests.
- `tools/test-runner.mjs`: Der bestehende QUICK-/FULL-Läufer führt diese Tests automatisch aus; keine eigene neue Testpipeline.
- `docs/TECHNISCHE_REGELN.md`: risikoorientierter Standard, Nutzenkriterien und ausdrückliches Verfahren für berechtigte Ausnahmen.
- README/Übergabe: ein Verweis auf den Architekturstandard und den einzigen aktuellen Status, keine widersprechenden alten QA-Zahlen als Freigabe.

**Nicht geändert:** WorldStore-Transaktionslogik, Bewohnerentscheidungen, Default-Aktivierungen, Eko-Funktionen, Waren/Baupläne, LLM-Einstellungen, Layoutschemas, Eventschemas oder persistierte IDs. Kein neuer Port, keine neue Policy-Datei, keine zweite Simulationswelt.

## Ausgeführte Prüfungen dieser Fassung

| Prüfgruppe | Ergebnis |
| --- | --- |
| `node --test tools/check-architecture.test.mjs` | **13/13 PASS** |
| `node tools/check-architecture.mjs` | **PASS**, 275 Produktionsdateien, 29 erlaubte Abhängigkeitskanten |
| `node tools/test-runner.mjs --profile quick` | **368/368 PASS**, 32/32 Schritte, ca. 100 Sekunden |
| `npm --prefix simulation run build` | **PASS** |
| `node tools/check-runtime-build.mjs` | **PASS**, 125 Modulfingerabdrücke |
| `node tools/check-project-contract.mjs` | **PASS** |

## Grenzen und verbleibende Risiken

1. Der Checker analysiert statische Import-Strings, nicht sämtliche dynamischen JS-Abhängigkeiten oder Laufzeitprivilegien. Gegen bösartig ausführbaren Code im selben Node-Prozess bietet er **keine Sandbox**.
2. Die neue Härtung verhindert **unbeabsichtigte JSON-Rechteausweitungen**. Bewusste Änderungen am Checker selbst bleiben möglich und müssen durch Code-Review, negativen Regressionstest und aktuelle Release-Abnahme gerechtfertigt sein. Sie garantiert keine unveränderliche Architektur gegen absichtliche Codeänderungen.
3. Bestehende Port-Policies und Domänenautorisierung werden nicht ersetzt. Der autoritative WorldStore entscheidet weiterhin über erlaubte Weltmutationen.
4. FULL-Profil, Mehrseed-Langläufe, autonomer Eko-Gesellschaftsverlauf und weitere breite HTTP-/Lesezugriffe bleiben eigene, offene Nachweise. QUICK beweist nur sein Testprofil.

**Änderungsregel:** Zuerst Fachfehler und Grenzverletzung nachweisen, bestehende API prüfen, kleinstmögliche Änderung umsetzen, Gegenprobe hinzufügen, aktuelle Simulation/Replay testen. Reine Berechnungen bleiben direkte Funktionsaufrufe. Neue Spezialports, INI-Dateien und Registry-Zweige sind nicht automatisch erwünscht.
