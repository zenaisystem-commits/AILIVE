# DEV36 – Simulationsforschung und Agenten-Leitstelle

## Ziel und Grenzen
Der Agent unterstützt die Erforschung einer autonomen Welt. Er ist kein Bewohner, kein Spielleiter und keine Instanz zur Optimierung von Lebensentscheidungen. Die aktive Alpha-Welt bleibt unverändert. Das kanonische SQLite-Journal ist die Autorität; Stichproben, Agentenhypothesen und menschliche Bewertungen sind getrennte Evidenzarten. Der Agent erhält niemals Schreibzugriff auf die aktive Welt oder eine Möglichkeit, Schutzmaßnahmen zu umgehen.

## Ausgangslage (DEV35)
`tools/alpha-observation.mjs` schreibt SAMPLE/WARNING/MIND und Lebenszyklusdatensätze. Erfasst werden u.a. Bedürfnisse, Ressourcen, kürzliche Intents, Prozessspeicher und Performance. `tools/alpha-observation-report.mjs` aggregiert Stichproben begrenzt; es liefert keine lückenlose Zeitrechnung. `tools/developer-agent/alpha-research-agent.mjs` bearbeitet technische Ereignisse mehrstufig mit Radium; Lebenssignale werden lokal protokolliert, nicht diagnostiziert. Pro Ereigniscode und Lauf erfolgt höchstens eine Untersuchung; pro Lauf maximal vier Modellanfragen. Die manuelle adaptive Studio-Untersuchung unterstützt bereits fünf Provider. Patch-Werkstatt und manuelle Freigabe bleiben unverändert.

## Entwicklungsreihenfolge
| Stufe | Fähigkeit | Abnahmekriterium |
|---|---|---|
| DEV36 umgesetzt | Lokale Triage in Auswertung: technische Verdachtsfälle, Lebenssignale, Nullbestände, Datenlücken; manuell übernehmbare Entwürfe | Keine API, keine Weltänderung, keine automatische Auftragsanlage; echte Quellenverweise, keine Folgerung aus fehlenden Daten |
| DEV37 geplant | Live-Evidenzfenster: fortlaufende lokale Projektion von Beobachtungen, nach Bewohner, Weltzeit, Journalversion und Ereignis gruppiert | Begrenzter Speicher und I/O, Deduplizierung, keine blockierende Arbeit auf Simulationspfad, Wiederaufnahme nach Neustart; Test mit beschädigten und fehlenden Daten |
| DEV38 geplant | Agenten-Leitstelle: Ziele, lokale Arbeitsplanung, persistente Teilaufgaben, Abbruch/Pause, Prioritäten, Status, geteilte Quota | Endliche Aufgabenbudgets, keine unbeschränkte Schleife, keine heimlichen Providerwechsel, Planung und Review ohne Schreibrechte; gemeinsame Budgets auch bei Parallelität |
| DEV39 geplant | Ursachenforschung: kanonische, begrenzte Journalabfragen über separaten Lesedienst, zeitliche Ereignisketten, Gegenhypothesen, Evidenzverweise | Jede Tatsachenbehauptung referenziert verifizierbare Ereignisse; Hypothesen separat; keine Behauptung von Kausalität allein aus Korrelation; Zugriff nur auf freigegebene Projektionen |
| DEV40 geplant | Isolierte Experimente: verifizierte konsistente Checkpoints, Kopien/Fixture, Baseline und Vergleich, wiederholte Seeds | Aktive Welt und Schlüssel bleiben unangetastet; keine automatischen Experimentänderungen oder externen Modellanfragen; Vergleichsbedingungen, Laufzeit und Abweichungen protokolliert |
| DEV41 geplant | Technisches und wissenschaftliches Gedächtnis: Erkenntnisse, Gegenbelege, Reproduktionsstatus, Daten-/Codeversion, Szenario und Modellprofil | Alte Erkenntnisse werden nicht als aktuell ausgegeben; Unterscheidung technischer Fehler, Lebensereignisse und Modellunsicherheit; menschliche Entscheidung über Abschluss |
| DEV42 geplant | Optionale Multi-Provider-Anbindung des automatischen Agenten mit expliziten Rollen für Planung, Analyse und Review | Gemeinsamer Kostenledger, konfigurierbare Limits, feste Endpunkte, explizite Zustimmung zu externen Daten, lokal als Standard, keine unbemerkte Veränderung der Bewohner-KI |

Die Nummern sind Arbeitsvorschläge, keine zugesagten Release-Termine. Vor einem größeren Lauf: echte Provider-/Docker-Abnahme, vollständige Regression und Langzeitbetrieb. Eine echte Alpha-Beobachtung kann die Reihenfolge ändern.

## Beispiel: Bewohner hungern trotz Vorräten
1. Stichproben zeigen Hunger; noch kein Fehlernachweis.
2. Journal prüfen: Hunger, Vorrat, Zugangsrechte, Aktivität, Entscheidungsversuche, fehlgeschlagene Intents; fehlende Daten markieren.
3. Konkurrierende Hypothesen: bewusste Priorisierung, unerreichbarer Vorrat, fehlerhafter Aktionsabschluss, zeitliche Verzögerung.
4. Falls technisch plausibel, mit isolierter Kopie reproduzieren. Gegenprobe mit unverändertem Code und denselben Anfangsbedingungen. Bei stochastischer KI mehrere Läufe und dokumentierte Provider-/Modellkonfiguration; keine bitgenaue Reproduzierbarkeit versprechen.
5. Nur belegte technische Ursache zum Bug/Entwicklungsauftrag machen. Lebensentscheidungen dürfen unangenehme Folgen haben, ohne dass der Agent diese verhindert.
6. Patch nach bestehender QA und ausdrücklicher menschlicher Freigabe. Neue Version als eigenes Experiment behandeln.

## Betriebsregeln
- Echtzeitbeobachtung lokal und asynchron, LLM nur bei begründetem Bedarf und ausdrücklich konfiguriertem Datenumfang. Keine API-Prompts mit Schlüsseln oder ungeprüften Logs.
- Erst lokale Evidenz sammeln; Unsicherheit, Stichprobendichte, Berichtslücken und Versionen anzeigen.
- Keine automatischen Änderungen am Bewohnerverhalten, keine automatischen Neustarts, keine automatischen Codeübernahmen.
- Kein personenbezogenes Persönlichkeitsurteil über reale Nutzer. Simulationsergebnisse nicht mit realer Psychologie gleichsetzen.
- Laufende Alpha nicht für Experimente pausieren oder beschleunigen. Testwelten strikt separat, Schreibrechte auf deren Arbeitsordner begrenzt.
- Keine allgemeine Freigabe von Pfaden oder Shellbefehlen durch Modellantworten.
