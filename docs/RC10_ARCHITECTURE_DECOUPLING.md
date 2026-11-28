# RC10 — Fachliche Entkopplung

**Status: statische Runtime-Importzyklen beseitigt; strenge Gesamtarchitekturabnahme weiterhin OFFEN.** RC9 bleibt der unveränderte Ausgangsstand. Keine neuen fachlichen Features, kein Weltreset, keine neue Datenbank oder Abhängigkeit. Engine-Quellcode und Build wurden in dieser Version geändert. Die zugrunde liegenden Regeln und Ereignisschemata wurden nicht absichtlich verändert.

## Kanonischer Ansatz

Die bisherige 13-Block-Architektur aus `architecture/blocks.json` bleibt maßgeblich; siehe RC9 für die Bestandsaufnahme und Verantwortlichkeiten. Innerhalb des Domain-Blocks wurden 26 fokussierte Module mit insgesamt 104 exakt übernommenen Top-Level-Deklarationen angelegt. Bestehende externe Importpfade werden als Reexports erhalten, nicht als zweite Implementierungen. Interne Verbraucher importieren den jeweiligen kanonischen Baustein direkt. Die typgebundene Übergabe der bestehenden Kontaktvorbereitung an die Terminlogik erfolgt ausschließlich durch `domain-v2.ts`; kein globaler Service-Locator, kein zweiter Dispatcher. Die interne Signatur von `nextScheduledMeetingInvitation` wurde entsprechend angepasst.

| Fachlicher Anschluss | Bausteine im bestehenden `simulation/src/core` |
|---|---|
| Wege und Sicht | `travel-routing`, `local-space-geometry`, `local-space-path` |
| Soziale Kontakte | `social-opportunity-kinds`, `domain-contact-activity`, `domain-visit-versions` |
| Persönlichkeit | `domain-effective-profile` |
| Haushalt, Nahrung, Finanzen | `domain-household-rules`, `domain-market-supply-rules`, `domain-cottage-state`, `domain-life-needs`, `domain-food-relief`, `domain-furnishing-finance` |
| Garten, Wasser, Arbeit | `domain-garden-state`, `domain-water-state`, `domain-water-rules`, `domain-workplace-state`, `domain-workshop-state` |
| Werkzeuge | `domain-tool-state` |
| Bau und Markt | `city-build-identity`, `domain-construction-worker-policy`, `domain-market-opening` |
| Aktionen und Nachweise | `domain-action-state`, `domain-action-history`, `domain-action-rules`, `domain-object-completion` |

Die Auslagerung von Zustandshilfen und Regeln bedeutet nicht, dass die Bausteine neue eigenständige Datenbanken oder Schreibautoritäten besitzen. Sie arbeiten weiterhin auf dem kanonischen DomainState unter Kontrolle der bisherigen Übergänge. Mutation bleibt bei den vorhandenen Domain-Übergängen. Typ-only-Imports dürfen die gemeinsame Zustandsform referenzieren; sie erzeugen keine Runtime-Kante. Erweiterung über die bestehenden Kataloge, Domain-Regeln, Dispatcher, Ports und Projektionen; keine Garantie, dass beliebige Features ohne Registrierung oder Änderung einer bestehenden Schnittstelle möglich sind.

## Verbindlicher Graph-Gate

| Messung | RC9 | RC10 |
|---|---:|---:|
| Kompilierte JS-Module | 129 | 155 |
| Eindeutige statische relative Importkanten | 654 | 719 |
| Zyklische Gruppen | 4 | 0 |
| Module in Zyklen | 41 | 0 |

Die zusätzlichen Kanten entstehen auch durch explizite gemeinsame Regelbausteine und Reexports. Der Anstieg der Modul-/Kantenzahl ist kein Zielwert und kein Beweis höherer Qualität; entscheidend ist die Richtung und Zuständigkeit. `architecture/contracts/runtime-cycles.json` verlangt nun `ACYCLIC_REQUIRED` und eine leere Liste. Der Architekturprüfer verwirft auch per JSON neu hinzugefügte Ausnahmen. Der Graph prüft literale statische relative JS-Imports/Reexports; keine formale Analyse beliebiger dynamischer Aufrufe, keine Garantie fachlicher Unabhängigkeit. Alle 438 Produktionsdateien in den statisch geprüften Blöcken entsprechen den Grenzen.

## Nachweis

- Erfolgreicher TypeScript-Build in dieser Umgebung mit 5.8.3 (Projektabhängigkeit weiterhin auf 5.9.3 fixiert; exakter Build mit dieser Version noch nicht ausgeführt). Node 22.16.0. Fingerabdruck für 155 Module neu erzeugt.
- 307/307 breite Domain-, Replay-, Welt-, Port-, Mind- und Architekturtests. Danach rein dokumentarische/Import-Aufräumarbeiten (17 Kommentare verschoben; 37 unbenutzte Importbindungen entfernt). Vergleich aller 155 ausgegebenen JS-Syntaxbäume ohne Kommentare mit dem getesteten Build: identisch. Anschließend 42/42 Architektur- und Aliasprüfungen (16 Architekturtests, 26 neue Aliasprüfungen für 76 Symbole). Die 16 Architekturtests sind bereits in den 307 enthalten; 26 zusätzliche Tests.
- Frischer 240-Minuten-Freilauf jeweils in RC9 und RC10, Alpha Home V1, Seed 17, offline, keine manuellen Befehle. Beide `PASS_INVARIANTS`, 17/17 Messpunkte gleich, beide 1737 Ereignisse, identischer Zustandshash `84e4ec1f1733812ea8456905f3adc555d7df3e0645b2b728cea53f8c2b5b9502`, je ein erfolgreicher SQLite-Kaltstart. Beide Berichte unterscheiden sich nur bei `wallSeconds`. Siehe `RC10_RC9_BASELINE_4H.json` und `RC10_OFFLINE_4H.json`. Kein Beweis gleicher Einzelereignisse über beliebig lange Zeit; der Hash ist der Zustandsnachweis, nicht eine separate Gegenüberstellung jeder Ereigniszeile.
- 10/10 Start-, Studio- und Wiederherstellungstests auf dem endgültigen Build, einschließlich Prozessabsturz nach Commit, authentifiziertem Inspektor, automatischem Freilauf, Sperre öffentlicher HTTP-Schreibzugriffe und verifiziertem Backup-Restore.
- Alle neun statischen Release-Gates werden beim Packer erneut geprüft. Die aktive Welt bleibt ALPHA_HOME_V1; keine automatische Save-Migration. Historische Nachweise sind unverändert erhalten. Private Testdatenbanken gehören nicht in das Release.

## Verbleibende Abnahme-Gates (kein Stable)

1. Restliche breite Host-Dispatcher-Zugriffe auf bestehende schmale World-Ports führen, keine neue Parallelkoordination. Vollständiges Inventar der Zugriffspunkte und gezielte Missbrauchsprüfungen.
2. Historische Direktstarts konsolidieren/abgrenzen, wobei kontrollierte Replay- und Forschungswerkzeuge weiter getrennt bleiben.
3. Nach Abschluss der produktiven Änderungen erneuter autonomer 48h-Freilauf, Replay/Kaltstart und Vergleich. Der RC1-48h-Beleg ist nur historisch; der Wochenlauf ist nicht neu ausgeführt. Live-LLM, native Geräteabnahme und exakter 5.9.3-Build bleiben offen.
4. Erst dann verbindlicher Architektur-Freeze für First Home. Das ist keine Garantie für jede spätere Fachanforderung, aber ein belastbarer Ausgangspunkt mit einem Besitzer je Regel und einem klaren Erweiterungsweg.
