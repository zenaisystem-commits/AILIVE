# RC9 — Verbindliche Alpha-Architekturbasis und Abnahmelücken

**Status: OPEN.** Keine Stable-Freigabe. Ziel ist eine einzige aktive Implementierung je Verantwortung, mit kontrollierten Erweiterungspunkten. Keine zweite Engine oder neues Plugin-System. RC8 ist unverändert erhalten. Historische Dokumente und Replay-Kompatibilität sind nicht aktuelle Produktvarianten.

## Aktives Produkt
- `ALPHA_HOME_V1`, sechs Gründer, offline, persistenter SQLite-Spielstand `simulation/data/alpha-home-v1/world.sqlite`. Profil und Save-Pfad werden über `alpha-home-profile.mjs` und `alpha-home-save.mjs` festgelegt. V2-Gründerentwicklung und Stadtforschung sind nicht Standard; historische Ereignisschemata bleiben lesbar.
- `Starten.command` → Studio → `tools/alpha-operation.mjs` → `tools/commands/operate-alpha.sh` → `launcher.mjs --alpha-observe`. Der alte Welt-Anlegen-Starter verweist auf diesen Einstieg. Alte direkte Launcher-Kommandos bleiben für Kompatibilität und isolierte Prüfung vorhanden, nicht als zweite normale Welt.
- `Starten_Web.sh` ist ein abgesicherter Hosting-Adapter, kein separates Produkt. Öffentlicher API-Zugang ist lesend. Dashboard und Renderer werden aus den kanonischen Verzeichnissen geladen. Der doppelte React-Vorschaubaum ist entfernt; im RC8-Archiv bleibt er nachvollziehbar.

## Verantwortlichkeiten und Erweiterungspunkte

| Block | Kanonische Verantwortung / Anschluss | Abnahme |
|---|---|---|
| Domain | `simulation/src/core`: Regeln, Zustandsübergänge und Ereignisse; neue Fähigkeit in vorhandenen Katalog und Domain-Handler | **OFFEN:** interne Importzyklen |
| Read models | `simulation/src/read-models`: abgeleitete Ansichten, kein zweiter Weltzustand | Grenze statisch geprüft |
| Contracts | `simulation/src/application`: validierte Anwendungs- und Domain-Verträge | Grenze statisch geprüft |
| Persistence | `simulation/adapters`: WorldStore, SQLite, Replay, Sicherung | Kanonischer Schreibweg, Regression geprüft |
| Public API | `simulation/index.mjs`: öffentlicher Anwendungseinstieg | Grenze statisch geprüft |
| Host | `simulation/sandbox-web`: Ablauf, Dispatcher, API, Autorisierung; Eigentümerregister 33 Funktionen | **OFFEN:** weitere schmale Entscheidungsports |
| Mind | `mind`: optionale Modellanbieter und Intent-Erzeugung, keine Weltwahrheit | Grenze geprüft; Live-LLM offen |
| Renderer | `render`: gemeinsame Weltgrafik, keine Zustandsautorität | Eine Quelle für lokal und Web |
| Dashboard | `dashboard`: Beobachtung, geschützte Dossiers und Forschungsübergabe | Eine Quelle; native Abnahme offen |
| Launcher | Studio/Launcher: kontrollierter Start, Stop, Recovery | Standardweg konsolidiert; Geräteprüfung offen |
| Tools | `tools`: Forschung, Betrieb, Entwicklungsagent | Isolierte Änderungen; manuelle Freigabe erforderlich |
| Verification | `simulation/scripts`: isolierte Prüfläufe | Kein alternativer Produktionsstart |
| Tests | Testdateien: Regression und Negativtests | Keine Produktimporte aus Tests |

Memory ist Teil der Domain (`domain-memory.ts`); das historische `memory/` ist keine zweite aktive Datenbank. Die separate subjektive Sicht bleibt von der objektiven Welt getrennt. Das Register `architecture/blocks.json` regelt die Modulgrenzen; `architecture/overview.json` verweist darauf, anstatt sie zu duplizieren. Dispatcher-Eigentümer, Aktivierung und Ports sind in den vorhandenen Architekturverträgen festgelegt.

## Strenge Abnahmelücke: interne Abhängigkeiten

Der statische Graph der 129 kompilierten JS-Module enthält 654 eindeutige relative Importkanten und vier zyklische Gruppen (9, 28, 2, 2 Module; insgesamt 41). Der Prüfer erkennt literale statische Importe, nicht dynamische berechnete Abhängigkeiten. `architecture/contracts/runtime-cycles.json` enthält die exakten Gruppen und Kanten. Die Architekturprüfung verweigert neue zyklische Kanten; bestehende Schulden werden ausdrücklich nicht als abgeschlossen gewertet.

- Aktive Domain: 28 Module, u. a. Haushalt, Wasser, Garten, Erinnerungen, Recovery, Kontakte, Fähigkeiten. Gegenseitige Importe verbinden fachliche Regeln, die idealerweise nur über stabile gemeinsame Verträge zusammenhängen.
- Baukatalog / Stadtbau: 2 Module.
- Population / soziale Gelegenheit: 2 Module, historischer Pfad.
- Historischer Scheduler / ACAS / Hilfskoordination: 9 Module.

Kein Nachweis eines Laufzeitfehlers allein durch den Zyklus. Trotzdem ist die gewünschte unabhängige Erweiterbarkeit noch nicht nachgewiesen. Die vorhandenen engeren Ports decken nicht sämtliche vertrauenswürdigen Host-Dispatcher ab. Verbleibende breitere Zugriffe sind keine direkten SQLite-Zugriffe, aber eine echte Abgrenzungslücke.

## Ein einziger nächster Arbeitsstrang

1. Aktiven 28er-Verbund in kleine, unabhängige Lese- und Regelprimitive auflösen; vorhandene Regeln verschieben, nicht kopieren. Keine neuen fachlichen Features.
2. Verbleibende Host-Entscheidungszugriffe auf die bestehenden schmalen Port-Verträge führen. Orchestrator bleibt der einzige Entscheidungseinstieg.
3. Historische Scheduler-/Bauabhängigkeiten separieren, ohne Replay-Kompatibilität zu verlieren. Keine ungeprüfte Löschung.
4. Jede Änderung gegen bestehende Domain-, Port-, Replay- und Negativtests prüfen. Nach Änderungen der Engine den 48-Stunden-Nachweis neu ausführen. Erst danach vollständige Architekturabnahme; praktische Geräteabnahme separat.

Neue Features sollen den bestehenden Katalog, Domain-Übergang, Dispatcher, Port, Read Model und UI ergänzen. Registrierung und Verdrahtung sind weiterhin notwendig; keine Garantie, dass beliebige Features ohne jede bestehende Dateiänderung möglich sind. Keine zweite Datenbank, zweite Entscheidungsinstanz oder parallele Frontend-Architektur.

## Nachweisgrenzen

RC9 ändert keine produktiven Dateien in Simulation, Mind, Memory und Renderer (zwei Testdateien angepasst). Der 48-Stunden-Nachweis ist von RC1 übernommen, nicht erneut ausgeführt. Wochenlauf, native macOS/Safari/Windows-Abnahme und Live-LLM offen. Der alte Dispatcher-Test hatte eine veraltete feste Anzahl; der erste Web-Testlauf eine CORS-Fixture-Initialisierungsreihenfolge. Beide wurden korrigiert. Die statischen Gates sind kein Beweis vollständiger fachlicher Unabhängigkeit. Der ausführliche historische Open-Gate-Bestand im Handoff bleibt erhalten.

## Regressionsergebnisse dieses Audits

- Kern, Mind, Port- und Domain-Tests: 172/172 im ersten Lauf. Nach Ergänzung des Profilvertrags: 3 Profiltests gemeinsam mit 9 Dispatcher-Tests erfolgreich.
- Finaler breiter Lauf Architektur, Dispatcher, Studio, Dashboard, Start und Wiederherstellung: 210/210 (einschließlich der neuen Zyklus-Negativtests).
- Entwicklungsagent: 69/69; tatsächliches Docker-Experiment und externe Modelle nicht ausgeführt.
- Abgesicherter Webadapter: 117/117 einschließlich kanonischer Assets; lokaler Animationsprojektions-Test ebenfalls erfolgreich.
- Release-Packer: 3/3. Kein erneuter vollständiger Langlauf oder vollständiger Gesamttest aller historischen Forschungsvarianten.

Die verbleibenden historischen `tools/commands/Alpha_Starten.sh`, `Alpha_Beobachten.sh`, `Alpha_Gemini.sh` und Entwicklungsstarter sind direkte Kompatibilitätswege, keine reguläre Studio-Navigation. Ihre vollständige Stilllegung oder Umleitung gehört zur offenen Startpfad-Abnahme; keinesfalls als unabhängige zweite Alpha-Variante weiterentwickeln.
