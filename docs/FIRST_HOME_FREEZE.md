# Alpha 0.1 · First Home — verbindlicher Architektur-Freeze

## Entscheidung und Geltungsbereich

**Architektur eingefroren; Entwicklungsstand dieser Version abgeschlossen.** Freigegeben als eingefrorene Offline-Testbasis, ausdrücklich keine uneingeschränkte Stable-/Produktionsfreigabe. Die ursprüngliche strikte Abnahmematrix bleibt bestehen, offene Gates bleiben offen. Diese Entscheidung beendet die Architektur-Iteration auf ausdrücklichen Wunsch des Projektinhabers; sie fingiert keine bestandenen Tests.

Basis: unverändertes RC20 QA20, alle 2420 Dateien anhand des ursprünglichen ZIP-Manifestes verifiziert. Produktionscode, Tests, Abhängigkeiten, Build, DB-Schema, Weltgesetze und Startmechanik unverändert. Kein neuer Simulationsmechanismus. Die mitgelieferten Prüfnachweise gelten nur für die jeweils benannte Runtime.

Runtime-Fingerprint: `8658cb2abac3d5cf237a7d13ebdea37ebc69e08dcfaad286af987216c4605ab2`. Originalarchiv-Manifest-SHA256: `4d479973af4026a3e67c464025a6874a7a70ee69b706c113812134d8aacdf9f8`. Die [eingefrorenen Datei-Fingerabdrücke](FIRST_HOME_FREEZE_evidence/frozen-file-fingerprints.json) und der normale Release-Manifest sichern die Basis; sie sind keine neue Runtime-Konfiguration.

## Verbindliche Verantwortlichkeiten

Die maschinenlesbaren Autoritäten bleiben `architecture/blocks.json`, `architecture/contracts/` und `architecture/policies/`. Die [Erweiterungsverträge](RC19_ARCHITECTURE_FREEZE_CANDIDATE.md#extension-contract-use-existing-owners-not-a-new-framework) bleiben gültig; deren damaliger Freigabestatus ist historisch.

| Bereich | Kanonischer Ort / Regel |
|---|---|
| Weltgesetze, Ressourcen, Wirtschaft | `simulation/src/core`; validierte Befehle und tatsächliche Journalereignisse |
| Leseprojektionen | `simulation/src/read-models`, öffentliche Verträge in `simulation/src/application`; keine Mutation |
| Autonome Entscheidungen | Bestehende Policies und Dispatcher in `simulation/sandbox-web`, orchestriert durch `server.mjs`; schmale Ports |
| Mind, Lernen, Erfahrung | Bestehende Planner und `mind/`; Ergebnisse nur anhand tatsächlicher Weltereignisse |
| Bewegung | Vorhandene Routen- und Zugangsvorschau, kanonische physische Prüfung; keine zweite Navigation |
| Stadtbau, Produktion | Vorhandene Domain-Kataloge, Auftrags- und Logistikverträge |
| Journal, Speicherung | `simulation/adapters` via kanonischer API; Replay, Idempotenz, Wiederaufnahme |
| UI, Grafik | `dashboard`, `render`; keine konkurrierende Weltwahrheit |
| Betrieb und Forschung | Studio und interne Werkzeuge; eine öffentliche Startdatei `Starten.command`; isolierte Testwelten |

## Änderungsregel ab diesem Stand

1. Das veröffentlichte ZIP bleibt unverändert. Neue Features gehören in eine neue Entwicklungsversion, nicht in dieses Archiv.
2. Keine alternative Welt, keine zweite Datenbank, kein paralleles Entscheidungs-/Auftragssystem, kein zweiter öffentlicher Start. Bestehende Eigentümer und Verträge zuerst nutzen.
3. Änderungen an Modulgrenzen, Journal, Weltgesetzen oder Berechtigungen benötigen konkreten Grund, kompatiblen Replay-Nachweis und positive/negative Regression. Nur bestätigte kritische Fehler rechtfertigen eine neue Wartungsversion dieser Basis.
4. Jede Verhaltensänderung erhält eine eigene Runtime-Kennung und passende Nachweise. Alte Nachweise bleiben historisch; keine Übertragung auf geänderten Code ohne Prüfung.
5. Freiwilliges Verhalten nicht durch Tests künstlich erzwingen. Tatsächlich blockierte legitime Aktionen, Doppelbuchungen und gebrochene Invarianten reproduzieren und beheben.

## Tatsächlicher Abschlussnachweis

| Prüfkriterium | Ergebnis |
|---|---|
| Originalarchiv | 2420/2420 verifiziert |
| Statische Release-Gates | 9/9; 441 Produktionsdateien; 0 Runtime-Importzyklen; 33 registrierte Aktionseinstiege |
| Build-Fingerabdrücke | 155/155 |
| Release-Packer | 3/3 |
| Reguläre Gesamtregression | 126/127 Gruppen; 1727 bestandene Testausführungen (Überschneidungen möglich) |
| Aktueller Offline-Freilauf | 40 Std. 00 Min. / 48 Std.; 15892 Journalereignisse; 10 verifizierte SQLite-Kaltstarts |
| Vergleich QA16 | identische Stichproben: True; identische Checkpoint-Zustandshashes: True |
| Öffentliches Grün auf aktueller Runtime | OFFEN |
| Bewohneraufnahme und 48h Alltag auf aktueller Runtime | OFFEN |
| Werkstatt/Handel | PASS auf aktueller Runtime |
| Reproduzierbarer Build | 5.8.3 bytegenau; gepinntes 5.9.3 nicht geprüft (DNS-Fehler) |
| Native Geräte / Live-LLM | NICHT GETESTET |

Der Stadtplatz-Freilauf ist nicht vollständig bestanden; Zeitgrenzen sind kein Erfolg. Die vollständige QA16-Regression, 48h-Freilauf, Grünflächen- und Bewohneraufnahmebelege sind historische Referenzen, keine vollständigen Nachweise der aktuellen Runtime. Die aktuelle [Regressionsliste](FIRST_HOME_FREEZE_evidence/combined-regression.json) und [verifizierten Langlaufdaten](FIRST_HOME_FREEZE_evidence/offline-verified.json) dokumentieren nur belegte Ergebnisse.

Restgrenzen: interne Ports sind keine JavaScript-/OS-Sandbox; Wartungsvorbereitung bleibt auf Zielfamilien begrenzt, soziale Wegunterbrechung und seltene Phasen-/Türkombinationen nicht erschöpfend geprüft. Native Geräte und Live-Provider werden separat abgenommen. Die gepinnte Compiler-Version bleibt unverändert; Offline-Betrieb nutzt den mitgelieferten Build.

## Nächster Schritt

Eigener Offline-Praxistest gemäß [First Home Test](FIRST_HOME_TEST.md). Keine neuen QA-Versionsnummern ohne neuen Release-Inhalt. Danach gezielte Wartung bei reproduzierbaren Blockern und neue Inhalte in einer separaten Entwicklungsversion.

### Letzter Prüfabschnitt
Die Stadtplatz- und Grünflächentests wurden mit SIGTERM am Zeitlimit beendet (Node meldet deshalb Exit 1; kein nachgewiesener Assertionsfehler). Pergola fertig: Weltminute 3630, Journalereignis 22545; abschließender Replay offen. Emil wurde auf der aktuellen Runtime in Minute 3395 aufgenommen (alle sechs Stimmen, Bett zugewiesen); Lebensprotokoll bis Minute 4200, 805 Minuten nach Einzug; Zweitagesprüfung offen. Der Offline-Langlauf wurde nach dem vollständig verifizierten 40-Stunden-Punkt unterbrochen; spätere unbestätigte Daten zählen nicht. Es wird keine sauber fortsetzbare Testdatenbank mitgeliefert. Alle in dieser Runde gestarteten Prüfprozesse wurden beendet.
