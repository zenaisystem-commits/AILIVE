# AI Living World – Alpha 0.1 DEV.15 · Das erste Zuhause – Freier Lebenslauf

**NEU DEV.15: optionale isolierte Patch-Regression.** `Alpha_Entwickeln_Pruefen.command` aktiviert Vergleichstests in einem bereits vorhandenen lokalen Docker-Image. Einmalig bei vorhandenem kompatiblem Docker-Setup bewusst `docker pull node:22.16.0-bookworm-slim` ausführen. Ohne Docker `Alpha_Entwickeln.command` verwenden; keine Host-Ausführung und keine automatische Übernahme. Die tatsächliche Containerabnahme ist offen. [QA und Sicherheitsgrenzen](docs/QA_ALPHA_01_DEV15.md).

**DEV.14: Coding-Agent als Forschungsbegleiter.** `Alpha_Entwickeln.command` startet Gemini und den getrennten Radium-Entwicklerprozess. Er dokumentiert Auffälligkeiten und erstellt bei technischen Hinweisen überprüfbare Änderungsvorschläge. Keine Live-Codeänderung. [Details und QA](docs/QA_ALPHA_01_DEV14.md).

**NEU: Optionaler Gemini-Forschungsmodus.** `Alpha_Gemini.command` startet den beobachteten Hybridlauf ohne zusätzliche Vorabtest-Anfrage. Standard: Echtzeit, Gemini 3.1 Flash-Lite, persistent höchstens 60 HTTP-Anfragen pro Pacific-Tag und lokale Kostenschranken. Ohne Gemini bleibt der bisherige Offline-Start unverändert. Details, Grenzen und Startanleitung: [QA DEV.13](docs/QA_ALPHA_01_DEV13.md). Alle nachfolgenden Beschreibungen des unbeeinflussten Laufs beziehen sich auf `Alpha_Beobachten.command`.

**Testbare Beobachtungs-Alpha (Entwicklervorschau, formale Freigabe noch offen).** Der reguläre Spielstart bleibt unverändert. Dieses Paket ist der erste echte Alpha-Einstieg in die gemeinsame Welt mit sechs Bewohnern. Die lokale Regel-KI braucht keine API-Schlüssel und startet keine externe Modellanfrage.

DEV.7: Gemeinsame, lesende Aktivitätsreservierung für normale Wasserbeschaffung, Lebensmitteltransport und optionale Gegenstandsroutinen. Notversorgung und bereits begonnene Aufgaben bleiben vorrangig. Details: `docs/QA_ALPHA_01_DEV7.md`.

DEV.6: Freiwillige Ruhe V2 wartet bei ausstehender Energieabrechnung begrenzt auf den tatsächlichen Nachweis; ungeplante Besucherannäherungen dürfen die frische eigene Ruhebeobachtung nicht verdrängen. Keine zusätzliche Energie, keine Änderung der Grundbedürfnisse. Details: `docs/QA_ALPHA_01_DEV6.md`.

DEV.5: Bei fehlender zuvor gewählter Nahrung wird die alte Absicht an einer freien Entscheidungsgrenze beendet. Eine tatsächlich verfügbare Alternative kann sofort neu erwogen werden. Diese Host-Korrektur verändert zukünftige Entscheidungen; für einen vergleichbaren Forschungsdurchlauf eine frische Welt verwenden. Bestehende Spielstände niemals überschreiben. Details: `docs/QA_ALPHA_01_DEV5.md`.

DEV.8: Lebensansicht als Standard; Entwickleransicht blendet die erweiterten Verwaltungselemente ein. Der Beobachtungsmodus zeigt seine Schreibsperre deutlich an. Keine Änderung der Simulationsregeln. Aktuelle Prüfung: `docs/QA_ALPHA_01_DEV8.md`.

DEV.11: Dauerbeobachtung mit unabhängigem Laufstatus, Speicherplatz-Wächter, sichtbaren Warnungen und automatischem Abschlussbericht. Keine Änderung der Weltregeln. Details: `docs/QA_ALPHA_01_DEV11.md`.

DEV.10: Start-/Speicher-/Beobachtungskette auf Linux bestätigt. Neuer Offline-Export `Alpha_Auswerten.command` und strengere Protokollprüfung; Browser und Mac bleiben offen.

## Start auf dem Mac

1. ZIP vollständig in einen neuen, beschreibbaren Ordner entpacken. Nicht in ein vorhandenes Projekt mit alten Spielständen hinein entpacken.
2. Node.js 22.16 oder neuer muss bereits installiert und im Terminal verfügbar sein (`node -v`). Für diese Lieferung wurde Node.js 22.16.0 auf Linux verwendet; der tatsächliche Intel-iMac ist noch nicht abgenommen.
3. `Alpha_Starten.command` per Doppelklick starten. Alternativ im Terminal im Projektordner `bash Alpha_Starten.command` ausführen. Kein npm install und keine .env-Datei für die mitgelieferte Runtime erforderlich.
4. Die Oberfläche öffnet sich auf macOS im Standardbrowser. Falls nicht, die lokale Adresse aus dem Terminal öffnen. Der Operator-Zugang für Zeitsteuerung und persönliche Daten wird beim automatischen Browserstart lokal über ein URL-Fragment übergeben und aus der Adresszeile entfernt; beim manuellen Aufruf den im Terminal angezeigten Operator-Token unter „Operator“ eintragen. Token nicht weitergeben.
5. Die Welt läuft beim Start. Pause, 1×/2×/4×, Einzelschritt, Figuren auswählen, folgen und zoomen sind im vorhandenen Dashboard verfügbar. Im Bewohnerinspektor „Persönliche Entwicklung anzeigen“ anklicken: aktueller Zustand, persönliche Absicht, bestätigte Erinnerungen, Interessen-Einfluss, Energie, Praxisbelege, eigene Kontaktabschlüsse und gerichtete Beziehungseinschätzungen; der angezeigte Zeitstand wird nur auf erneuten Klick aktualisiert. Negative Werte bedeuten einen dämpfenden Einfluss, keine Diagnose.
6. Zum Beenden im Startterminal `Ctrl+C` drücken und den geordneten Abschluss abwarten. Beim nächsten Start wird dieselbe Welt geöffnet.

## Spielstand und Sicherung

- Alpha: `simulation/data/alpha-home-v1/`. Normaler alter Start: `simulation/data/world.sqlite`. Beide werden nicht automatisch zusammengeführt.
- In der Alpha gehören `world.sqlite`, `alpha-home-profile.json` und `.alw-world-checkpoint.key` zusammen. Nicht einzeln verschieben, die SQLite-Datei nicht im laufenden Betrieb kopieren. Der Schlüssel ist kein Verschlüsselungsschlüssel; die Daten sind privat.
- Bei **beendeter Simulation** `bash Alpha_Sichern.command` ausführen. Die Sicherung liegt unter `simulation/data/alpha-backups/backup-…/` und wird anhand einer separaten Kopie streng geprüft. Den ganzen Sicherungsordner sicher aufbewahren.
- Wiederherstellung nur bei beendetem Spiel: aktuellen Ordner `simulation/data/alpha-home-v1` vollständig und separat sichern bzw. umbenennen. Danach `node simulation/scripts/alpha-save-admin.mjs restore <Sicherungsname>` im Projektordner ausführen, wobei `<Sicherungsname>` exakt der beim Sichern ausgegebene Ordnername ist. Bestehende Zielordner werden niemals überschrieben. Anschließend Alpha starten.
- Bei einem Fehler im Erststart oder einer unterbrochenen Wiederherstellung kann ein unvollständiger Ordner verbleiben; er wird nicht automatisch gelöscht oder neu angelegt. Den gesamten Ordner separat sichern und den Fehler diagnostizieren. Keine Dateien blind löschen.
- Fehlerprotokolle: `logs/session-*.jsonl`. Sie können personenbezogene Simulationsdaten enthalten, deshalb vor Weitergabe prüfen.

## Aktueller Umfang

Gemeinsames Profil `ALPHA_HOME_V1` / Prüfläufer `open-interests`, P07, Seed 17, Memory V4, Autonomie V3, freiwillige Praxis V2, Haus-Werkbank, Interessen und Freizeit. Automatischer Stadtaufbau und Governance sind aus. Die bisherige Test- und Entwicklungsoberfläche bleibt vorhanden. Einige fortgeschrittene Aktionen benötigen den lokalen Operator-Token.

Die Beziehungseinschätzung zeigt die Perspektive der ausgewählten Person, nicht die Gefühle des Gegenübers. Die Abnahme umfasst zunächst die Engine, Start- und Speichersicherheit. Browser-E2E, Mac-Dauerbetrieb, 24/72h-Mehrseed-Läufe, FULL und der freie Mehrseed-Nachweis der Erholungskorrektur sind offene Freigabekriterien. Keine Garantie, dass ein bestimmter Bewohner innerhalb eines bestimmten Zeitraums ein Hobby entwickelt. Kein neues Weltmodell, keine neuen Gebäude, kein garantiertes Stadtwachstum.

Aktuelle Teilabnahme: `docs/QA_ALPHA_01_DEV13.md`. Praktische Prüfung: `docs/ALPHA_MAC_ABNAHME.md`.

## Freier Lebenslauf – Langzeitbeobachtung

- Für den unbeeinflussten ersten Lauf in einem frisch entpackten Projekt `Alpha_Beobachten.command` starten. Er verwendet denselben Alpha-Spielstand wie `Alpha_Starten.command`; ein vorhandener Stand wird fortgesetzt, niemals zurückgesetzt. Kein zusätzlicher Simulationskern, keine zusätzliche Welt.
- Standardtakt: eine simulierte Minute pro realer Sekunde (24 Simulationsstunden in idealerweise 24 realen Minuten). Für Echtzeit im Terminal `ALW_AUTO_TICK_MS=60000 bash Alpha_Beobachten.command`; reale Geschwindigkeit kann bei hoher Last niedriger sein. Für beschleunigte Diagnoseläufe `ALW_AUTO_TICK_MS=100 bash Alpha_Beobachten.command` (CPU-intensiv; nicht als Mac-Standard empfohlen).
- Der Server verweigert sämtliche HTTP-Schreibanfragen, auch manuelle Zeitschritte, Pausieren und KI-Eingriffe. Karte und Inspektor bleiben verfügbar. Der Beobachtungslauf endet nicht nach einer vorgegebenen Anzahl Tage. Bei einem Takt- oder Aufzeichnungsfehler wird der Launcher geordnet beendet, sofern der Prozess noch reagieren kann. Hunger, Ressourcenengpässe oder langsamer Fortschritt sind Warnsignale, keine automatischen Korrekturen.
- Lauf beenden: im Terminal `Ctrl+C`, Abschluss abwarten. Beim nächsten Start wird der Weltstand fortgesetzt; eine neue Diagnose-Sitzung entsteht. Der externe Beobachtungswächter überwacht den Server separat. Ein harter Abbruch kann eine unvollständige letzte Logzeile hinterlassen; der Wächter startet die Welt nicht automatisch neu.
- Vollständige kanonische Ereignishistorie: `simulation/data/alpha-home-v1/world.sqlite` (nicht bei laufender Welt kopieren). Beobachtungsdateien: `logs/alpha-observation/run-*/part-*.jsonl`, Aufteilung bei ca. 8 MiB, keine automatische Löschung. Jeder Datensatz wird auf die Datei synchronisiert; keine Garantie gegen Stromausfall/Dateisystemfehler. Standardmäßig eine Stichprobe alle 5 Sekunden, bei langsamerem Takt entsprechend seltener. Keine lückenlose Aufzeichnung aller nicht journalisierten Alternativentscheidungen.
- **Einfacher Export nach dem Beenden:** `Alpha_Auswerten.command` per Doppelklick oder `bash Alpha_Auswerten.command`. Alle Sitzungen bleiben getrennt, Ergebnisse in `logs/alpha-reports/export-*/index.json` und einzelnen JSON-Berichten. `PARTIAL_OR_ERROR` ist kein sauberer Abschluss; das Originalprotokoll wird nicht verändert.
- Beobachtungsbericht nach dem Lauf: `node tools/alpha-observation-report.mjs logs/alpha-observation/run-XXXXXX` (genauen Ordner aus dem Terminal einsetzen). `CLOSED` bedeutet ein geordnet geschlossenes Protokoll, nicht automatisch bestandene fachliche Langzeitabnahme. `PARTIAL_OR_ERROR` erfordert Untersuchung.
- Speicherplatz kontrollieren: Journal und Logs wachsen dauerhaft. Standby deaktivieren, wenn die Welt weiterlaufen soll. Das Beobachtungsprotokoll enthält private Simulationsdaten. Für spätere Ursachenanalyse die vollständige Sicherung (`Alpha_Sichern.command` bei beendetem Spiel) und alle Beobachtungsdateien zusammen aufbewahren. Kein API-Schlüssel erforderlich.
- Warnschwellen (Energie <=15, Hunger >=85, 30 beobachtete Ruheminuten ohne Energiezuwachs, drei langsame/stehende Stichproben) sind diagnostische Heuristiken, keine fachlichen Fehlerbeweise.

### Externer Wächter (DEV.4)

- `Alpha_Beobachten.command` startet einen separaten Node-Prozess, der ausschließlich Lebenszeichen und Fortschritt beobachtet. Keine neuen Schreibrechte auf die Welt, kein automatischer Neustart. Die interne Beobachtung ist unverändert maßgeblich für Stichproben, SQLite für das kanonische Journal.
- Wächterprotokoll: `logs/alpha-watchdog/run-*/watchdog.jsonl`. `READY` enthält den zugehörigen Beobachtungsordner; `HEARTBEAT` die zuletzt tatsächlich aufgezeichnete Weltminute/Version. Diese kann hinter dem letzten Commit liegen. `END` enthält Grund und Exit-Status. Ohne `END` ist der Nachweis unvollständig.
- Richtwerte: 30 Minuten Startfrist; fehlendes Lebenszeichen nach max. 180 Sekunden oder vier Takten; keine fortschreitende Weltzeit nach max. 300 Sekunden oder sechs Takten; 15 Minuten geordneter Abschluss. `max.` bezeichnet hier jeweils den größeren der beiden Werte. Nach technischem Timeout SIGTERM, nach weiteren 30 Sekunden SIGKILL, sofern nötig. Beim manuellen Stop gilt die längere Abschlussfrist. Ein beobachteter langer Wächter-Pausenabstand wird protokolliert und nicht als Kindprozessfehler gewertet. Sehr langsame Hardware kann dennoch einen Timeout auslösen; die Fristen sind Heuristiken. Ein eingefrorener Rechner oder gekillter Wächter kann nicht zuverlässig überwacht werden.
- Hunger, Ressourcenknappheit und Stagnation der Bewohner sind keine technischen Stopkriterien, solange die Weltzeit voranschreitet. Die Offline-Auswertung unterscheidet Gesamtbestand, Bestand je Lebensmittel und Wasser. `PANTRY_EMPTY` steht für die fehlende ausgewählte Nahrung, nicht zwingend für komplett leere Vorräte.
- Nach technischem Abbruch zuerst sämtliche Protokolle erhalten und Spielstand bei beendetem Server sichern; vor Weitergabe private Daten/Schlüssel beachten. Kein automatisches Überschreiben oder Reparieren der Welt. Der Wächter schützt nicht vor vollem Datenträger, Stromausfall oder Dateisystemschäden. Speicherplatz regelmäßig kontrollieren.

Aktuelle Abnahme: `docs/QA_ALPHA_01_DEV4.md`.

## DEV.9 – Tagesauswertung

Der Beobachtungsbericht enthält jetzt `dailySamples` mit 1440-Minuten-Fenstern ab der ersten Stichprobe. Fehlende Tage werden nicht erfunden. Für verifizierte Freilaufberichte: `node tools/alpha-life-assessment.mjs <Bericht.json>`. Die aktuelle Abnahme und Hinweise zum getrennten Testcheckpoint stehen in `docs/QA_ALPHA_01_DEV9.md`. Die Regeln und Startbefehle bleiben unverändert.

### DEV.11: Unbegrenzter Forschungsdurchlauf

**Für das Experiment ausschließlich `Alpha_Beobachten.command` öffnen.** In einem frisch entpackten Ordner entsteht die Startwelt automatisch. Bestehende Spielstände werden fortgesetzt. Keine automatische Heilung, Neustarts, Eingriffe oder künstlichen Erfolgsvorgaben. Die Zeit läuft standardmäßig beschleunigt (1 simulierte Minute/Sekunde); 24 reale Minuten pro simuliertem Tag sind nur ein Idealwert.

- Im Terminal erscheinen `[Alpha-Hinweis]`-Warnungen für Energie, Hunger, leeren Lebensmittelbestand, leeres Wasser, stockende Erholung und verlangsamte Weltzeit. Diese Signale sind Stichproben, keine bewiesenen Ursachen. Die Welt läuft bei inhaltlichen Warnungen weiter.
- `logs/alpha-watchdog/run-*/status.json`: unabhängig aktualisierter Status mit Phase, zuletzt beobachteter Weltminute, Version, Speicherplatz, Zeitstempel. Ein alter Zeitstempel bei laufender Phase kann einen Prozessabbruch anzeigen; die Datei selbst ist kein Lebenszeichen.
- Speicherplatz wird beim Start und während des Betriebs alle 30 Sekunden geprüft (Protokoll- und Datenpartition). Warnung bei 1 GiB, Schutzstopp bei 256 MiB freiem Platz. Dies sind konservative technische Schutzgrenzen, keine Garantie gegen plötzlich erschöpften Speicher. Keine automatische Löschung.
- Bei Prozessende erzeugt der Wächter `abschluss.json` im eigenen Laufordner, sofern ein Beobachtungsordner bekannt und lesbar ist. Enthält getrennt den Wächterbefund und den Stichprobenbericht. Bei Prozessabsturz bleibt der Bericht ausdrücklich unvollständig. Der Wächter muss selbst noch laufen und schreiben können. Bei Startfehlern ohne Beobachtungsdaten gibt es nur Wächterprotokoll/Status. Bei fehlendem Abschlussbericht nachträglich `Alpha_Auswerten.command` ausführen.
- `watchdog.jsonl` und das SQLite-Journal wachsen ohne feste Obergrenze, die Stichproben rotieren. Mac nicht in den Ruhezustand gehen lassen. Nach Fehler erst Daten sichern und den Grund untersuchen, nicht blind erneut starten.
- Im Abschluss unterscheiden: `OPERATOR_STOP` (manuell beendet), `HEARTBEAT_TIMEOUT` (keine Lebenszeichen), `NO_SIMULATION_PROGRESS` (Weltzeit steht trotz Lebenszeichen), `LOW_DISK_SPACE` (technischer Schutzstopp), `CHILD_EXIT_ERROR` (Prozessfehler; ggf. Grund im Beobachtungsbericht). Ein Exit 0 ohne Bereitschaft bzw. Shutdown-Handschlag gilt nicht als erfolgreicher Lauf.
- Aktueller Alpha-Umfang bleibt das erste Haus; Stadtbau und Governance sind deaktiviert. Die Welt nutzt lokale Regel-KI, keine externe Modell-KI. Keine Garantie, dass die Welt fachlich unbegrenzt lebensfähig ist.
