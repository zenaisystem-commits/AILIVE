# Architektur-Nutzen-Audit – gezielte Vereinfachung und Rechtehärtung

**Stand:** 22.11.2026 · **Ausgangsbasis:** `AI_Living_World_Stammbaum_Leserechte_2026-11-22.zip` (unveränderte Daten-/Event-Schemata)  
**Leitlinie:** Schutz an echten Zuständigkeitsgrenzen, einfache interne Berechnungen ohne künstliche Ports. **Eine** autoritative Welt, **kein** paralleler Agenten- oder Ressourcenapparat.

## 1. Geprüfter Ist-Zustand

- `simulation/sandbox-web/server.mjs`: zentraler Host und Orchestrator; nicht selbst der fachliche Besitzer aller Domänen.
- `simulation/sandbox-web/{scoped-world-port,decision-world-ports,operational-world-ports}.mjs`: sechs gebundene Zugänge: Führung, Siedlungsentscheidung, Beschaffung, Markt, Bauausführung, Lieferantenantwort.
- `architecture/policies/{scoped-authority,decision-port-scopes,operational-port-scopes}.json`: **deklarierte Rechte-Obergrenzen**. Änderungen dieser Dateien gewähren nie zusätzliche Rechte. Eine abweichende Policy muss als ungültig abgewiesen werden.
- `architecture/blocks.json`, `tools/check-{architecture,scoped-authority,decision-ports,operational-ports}.mjs`: statische Import-, Verdrahtungs- und Domänengrenzen. Das ersetzt keinen Laufzeitschutz.
- `simulation/src/core/*` sowie WorldStore: einzig zulässige Instanz für tatsächliche Transaktionen, Salden, Material-, Eigentums- und Journaländerungen.

## 2. Nutzenentscheidung pro Architekturmechanismus

| Mechanismus | Entscheidung | Begründung / Grenze |
| --- | --- | --- |
| Kanonischer WorldStore und Ereignisjournal | **Behalten** | Notwendig für Persistenz, Replay, Geld-/Materialkonsistenz. |
| Fähigkeitsbegrenzung für Wahl-, Markt-, Liefer- und Bauhandlungen | **Behalten** | Verhindert fachfremde Befehle und Personen-Impersonation vor dem Domänenkern. |
| Kopierte Leseprojektionen an Vertrauensgrenzen | **Behalten** | Mutationen an zurückgegebenen Objekten dürfen den Weltzustand nicht verändern. |
| Doppelte Argumentlogik für Entscheidung/Operation | **Zusammenführen** | Gleiche Abfragetypen wurden an zwei Stellen geprüft; eine gemeinsame Implementierung beseitigt Drift. |
| Zweig-spezifische Rechte-Obergrenzen | **Behalten** | Gemeinsame Abfragesyntax bedeutet nicht gemeinsame Berechtigung. Zweige sehen weiterhin nur freigegebene Methoden. |
| Zusätzlicher Port für jede reine Berechnung | **Nicht einführen** | Kein zusätzlicher Schutzwert bei reinen, seiteneffektfreien Funktionen. |
| Zusätzliche INI-/JSON-Policies pro Funktion | **Nicht einführen** | Mehrfache Konfiguration ist kein Sicherheitsgewinn; typisierte, zentrale Verträge sind vorzuziehen. |
| Kompletten `server.mjs` sofort aufspalten | **Nicht in diesem Schritt** | Hohe Regressionsgefahr ohne klaren Nachweis einer sichereren neuen Grenze. |
| Drei statische Policy-Gegenprüfungen | **Vorerst behalten, Review offen** | Sie wirken als unabhängige Änderungsbremse. Die Kopplungs-/Wartungskosten sind real, ein Zusammenlegen muss gleichwertige Fail-Closed-Tests beweisen. |

## 3. Konkrete Änderungen an dieser Codefassung

1. `port-read-contract.mjs`: Ein gemeinsames, transportunabhängiges Eingabeformat für lesende Abfragen. `permittedDecisionRead` und `permittedOperationalRead` delegieren an dieselbe intern geprüfte Regel. Die zweistellige `assessHousingPosition`-Abfrage bleibt **ausschließlich für Entscheidung-Ports** zulässig.
2. `operational-world-ports.mjs`: Doppelte Argumentregel entfernt; verwendet den gemeinsamen Vertrag. Rollen-/Befehl-Allowlists und WorldStore-Domänenprüfung bleiben unberührt.
3. `scoped-world-port.mjs`: Bei jeder Stimmabgabe erneute Prüfung der **aktuellen** Wählerschaft und der aktuellen Kandidatenberechtigung. Ein zwischengespeicherter NPC-Port behält keine entzogenen Rechte.
4. Regressionstests ergänzen direkte Gegenproben für entzogene Wahlrechte und die identischen, aber rollenabhängig freigeschalteten Leseformate.

**Keine Änderung:** Startflag-Defaults, verfügbare Baupläne, Warenangebote, LLM-/Eko-Steuerung, gespeicherte Event-Versionen, persistierte IDs oder Weltlayout. Bestehende Erfolge anderer Builds sind nicht automatisch Erfolge dieser Codefassung.

## 4. Sicherheitsmodell – bewusst begrenzte Zusagen

- Ports isolieren **vertrauenswürdige** interne Module im selben Node.js-Prozess. Sie sind keine Sicherheits-Sandbox für fremden oder bösartig injizierten JavaScript-Code.
- Import- und Verdrahtungstests verwenden zum Teil Quelltextmuster. Dynamische Imports, Aliase und berechnete Methodenzugriffe werden dadurch nicht vollständig analysiert. Die eigentliche Schreibautorisierung muss deshalb **immer** in der aktiven Laufzeit und im WorldStore stattfinden.
- Der Port für einen Marktstand ist noch **keine** universelle Händlerlizenz pro Gewerbe/Stadtbezirk. Keine pauschale Behauptung einer bereits implementierten Polizeirevier- oder Ladenlizenz-Engine.
- Breite read-only Projektionen können Performance- oder Datenschutzrisiken darstellen, auch wenn sie keinen Schreibzugriff gewähren. Für echte externe Plugins/API-Aufrufe wären separate authentifizierte, datensparsame Verträge notwendig.
- Fehler bei finanziellen Buchungen, Marktbeständen, Datenschutz oder API-Zugangsdaten werden durch dieses begrenzte Audit **nicht** insgesamt ausgeschlossen.

## 5. Abnahme und messbare Grenzen

Verpflichtend für die Freigabe: spezifische Rechte- und Read-Tests, Governance-Regression, statische Architektur-/Besitzprüfungen, TypeScript-Build und Runtime-Fingerabdruck, Paketprüfung aus frischer Entpackung. Aktuelle Ergebnisse siehe `docs/QA_ARCHITEKTUR_NUTZEN_AUDIT_2026-11-22.md` und `test-reports/latest-quick.json` (nur nach abgeschlossenem Lauf).

**Weiter offen:** Mehrtagessimulation, vollständiger Marktverkauf mit Kaltstart/Replay, Eko-Langlauf, operative Berechtigungen an weiteren Host-Einstiegspunkten, echte externe Händler- und Bezirksmandate. Diese Punkte werden nicht durch eine neue Port-Fabrik „erledigt“.

## 6. Prinzip für zukünftige Änderungen

1. Zuerst den tatsächlichen Fehler oder eine echte Domänengrenze nachweisen.
2. Nur dann einen weiteren Port/Vertrag hinzufügen, wenn eine bereits existierende Schnittstelle den Fall nicht fachlich abdeckt.
3. Minimalen Code bevorzugen; jede neue Abstraktion muss Komplexität oder Fehlerrisiko **messbar** senken.
4. Negativtest, bestehende Arbeitskette und Replay prüfen; kein PASS durch bloße Dokumentation.
