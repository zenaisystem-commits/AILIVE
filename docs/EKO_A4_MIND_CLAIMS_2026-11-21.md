# AI Living World – Eko A4: belegte Überzeugungen in Entscheidungen

Stand: 21. November 2026 · technische Umsetzung auf Basis des A3-Projektpakets.

## Ziel und Grenzen

A4 verbindet die in A2 bereits abgesicherte Projektion `npc(personId).claims()` **optional** mit dem bereits vorhandenen, externen Mind-Entscheidungsweg. Der Mind erhält für die ausgewählte Person höchstens acht aktuelle, strukturierte, durch kanonische Ereignisse verifizierte Erkenntnisse. Er kann damit zwischen `SUPPORTED`, `REFUTED`, `HYPOTHESIS` und `DISPUTED` unterscheiden. Die Quelle bleibt das bestehende SQLite-Journal. Kein neues Weltmodell, keine zweiten Berechtigungen, kein Skill-Grant, keine automatische Rezept- oder Strategiefreischaltung.

**Nicht umgesetzt / nicht behauptet:** ein neu entdecktes Produktionsrezept, wissenschaftliche Experimente als physischer Weltmechanismus, ein erfahrungsbedingt höherer Produktionsertrag, automatische Neuwahl nach falschen Überzeugungen, ein Online-Provider-Erfolg oder ein 72-h-Systemnachweis. Ein solcher Erfolg setzt in der kanonischen Welt wirklich zulässige Alternativen und überprüfbare Ergebnisse voraus.

## Dateiveränderungen

- `simulation/sandbox-web/server.mjs`: authentifiziertes `GET /api/cognition/claims?personId=...&expectedVersion=...`, prüft Existenz und Versionsgleichheit, liest vom gebundenen NPC-Port (`npc.claims()`) und liefert maximal acht deterministisch gewählte jüngste Claims. Die gemeinsame Wahrnehmungsantwort bleibt ohne Claims.
- `mind/claim-evidence.mjs`: von Welt- und Promptcode unabhängige pure Validierung. Prüft Besitzer/Welt/Minute, A2-Vertragsversion, echte erlaubte Statuskombinationen, strukturierte Feldform, kanonisches ID-Format und Boundedness. Entfernt Text und gibt ausschließlich strukturierte Daten aus. Kein Wert aus einer solchen Quelle kann `AVAILABLE` erweitern.
- `mind/service.mjs`: liest die persönliche Claim-Projektion nur bei `enableBeliefEvidence=true`, validiert **vor** `spend()` und Provider-Aufruf. Der Prompt erhält neben vorhandenen eigenen Erinnerungen das neue Feld `MY_CLAIM_EVIDENCE`, mit strengen Hinweisen zum Beweiswert subjektiver Annahmen.
- `simulation/.env.example`: `ALW_MIND_CLAIMS=0`, mit Opt-in über `ALW_MIND_CLAIMS=1` und bereits konfiguriertem `ALW_AI_ENABLED=1`.
- `mind/claim-evidence.test.mjs`, `mind/claim-evidence.integration.test.mjs`: reine Evidenzprüfungen, authentifizierter Host-Vertrag, Testdaten für Mind-Lauf und falsifizierbarer A/B-Mock, der nur bestehende erlaubte Handlungs-IDs wählen kann.
- `simulation/package.json`: dauerhafter Testaufruf `test:mind-claims`, Einbindung in `test:learning` und `test:world-contracts`.
- `README.md`: Start- und Umfangshinweise.

## Sicherheits- und Architekturregeln

1. **Nur WorldStore:** Domain-V2-A2 `projectSubjectiveClaims()` prüft tatsächliche private Ereignisse und die originale Kontextkette; es ist nicht erlaubt, dem Mind eine beliebige LLM-generierte `claims`-JSON als Kanon zu liefern.
2. **Eigentümer und Weltversion:** Der Mind wählt genau eine Person vor dem privaten Abruf aus; die HTTP-API akzeptiert nur existierende Bewohner und eine nicht veraltete Weltversion. Nach einem zwischenzeitlichen Weltwechsel muss der neue Mind-Aufruf neu beginnen.
3. **Maximal acht Claims:** Host begrenzt das Abfrageergebnis, Mind prüft wiederum alle eingegangenen Felder und entfernt sämtliche freien Texte. Die alte Memory-Projektion bleibt unverändert.
4. **Nicht alle Behauptungen sind Fakten:** `REPORTED` und `INFERRED` bleiben unbestätigt; der Mind darf keinen abgeschlossenen Werkstattauftrag und keine neue Physikregel daraus ableiten. `REFUTED` ist eine widerlegte Alternative zum **gleichen** Ereignisanker. Ältere veränderliche Zustände sind lediglich `STALE`.
5. **Fehlschlag vor Zahlung:** Bei 409/Stale, falschem Besitzer, fremder Welt, gefälschtem Status, unpassendem Claim-Schlüssel oder unerlaubter Form wird weder eine KI-Quota verbraucht noch eine Handlungs-API aufgerufen.
6. **Ausführung weiterhin über vorhandene Grenzen:** Der Modell-Output wird exakt gegen die existierenden `AVAILABLE`-Choice-IDs geprüft. Die normalen Arbitrierungs-, Bedürfnisse-, Zugriffs-, Lager- und Journalregeln bleiben unverändert.
7. **Standard aus:** Offline-Fallback und bisheriges KI-Verhalten bleiben ohne `ALW_MIND_CLAIMS=1` bytegleich im relevanten Entscheidungsweg. Die KI muss separat mit einem verwendbaren Provider aktiviert sein.

## Abnahmemethodik

- **A2-Proof-Kette:** `npm --prefix simulation run test:learning` testet reale private Weltvorgänge, widerlegte Inferenzen, Berichte, andere Kontexte, ältere Snapshots und SQLite-Replay.
- **A4-HTTP-Kette:** Authentifizierung, ungültiger Bewohner, Versionskonflikt, read-only-Verhalten und Nichtexposition über das gemeinsame `perceive`-Bundle.
- **A4-Mind-Kette:** Opt-in, Maskierung freier Texte, Besitzer/Welt/Minute, Ablehnung von falscher Statuskombination, Verwerfung vor Modellaufruf und Budgetbuchung.
- **A/B mit kontrolliertem Modell-Mock:** Ein absichtlich einfacher Testanbieter entscheidet je nach enthaltenem `SUPPORTED`-Claim zwischen zwei **bereits vorhandenen** Aktionen. Diese Prüfung belegt die durchgehende Kopplung von Evidenz an die vorgeschlagene Wahl, **nicht** den realen Erkenntnisgewinn eines LLM oder einen Produktions-/Langlauferfolg. Der Mock-Vorschlag einer nicht angebotenen Aktion wird abgewiesen.

## Start und Prüfung

```sh
npm --prefix simulation run test:mind-claims
npm --prefix simulation run test:learning
npm --prefix simulation run test:world-contracts
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
```

Bei gültig eingerichteter API:

```sh
ALW_AI_ENABLED=1 ALW_MIND_CLAIMS=1 ./Starten.command
```

`ALW_MIND_CLAIMS=1` aktiviert die persönliche Leseprojektion und **keine** zusätzlichen bezahlten Modelle. Der vorhandene Mind-Budget- und Provider-Router regelt weiterhin API-Ausgaben. Bei deaktiviertem Mind findet kein Claim-Abruf statt.

## Weitere Schritte nach A4

A4 ist die Brücke, nicht das Ende. Für echtes Strategielernen braucht die Werkstatt oder ein anderer ausgewählter Bereich mindestens zwei bereits legal ausführbare Verfahren mit unterschiedlichen überprüfbaren Resultaten. Erst dann lassen sich Hypothese → kontrollierter Versuch → Beleg → Strategiewechsel → Gegenbeleg → Revision vollständig *in der realen fortlaufenden P07-Welt* validieren. Neue Fähigkeiten dürfen nicht allein in Mind-Text entstehen. Danach A/B und Gedächtnis-Ablation, mehrtägiger Freilauf, Kaltstart/Replays und konsistente Ressourcenbilanz prüfen.
