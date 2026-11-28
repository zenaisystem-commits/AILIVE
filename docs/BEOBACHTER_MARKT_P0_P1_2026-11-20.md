# AI Living World – Markt P0 / Beobachter P1 – 20.11.2026

## Ziel und Ergebnis

Ausgehend vom startbaren Mac-Paket: dieselbe kanonische SQLite-Welt, keine zweite Simulationsinstanz, kein Datenreset, keine schematische Migration. Weiterentwicklung der **lesenden** Beobachtbarkeit und gezielte Markt-Diagnose, ohne die Kauf- oder Buchungsregeln zu lockern.

- **Chronik** filtert öffentliche Ereignisse nach Bau, Versorgung, Handel und Aktivitäten (andere/unbekannte Ereignisse landen nur in Aktivitäten und „Alle“). Beim Wiederöffnen eines großen Journals startet der Feed bei den letzten 1.500 World-Versionen, statt beim allerersten Ereignis. Er bleibt ein Fenster und ist **kein** Ersatz für das vollständige Journal. Routinebewegungen lassen sich weiterhin optional zeigen. Ein Klick auf einen Eintrag selektiert die betroffene Person und/oder fokussiert den Marktstand, sofern die zugehörige ID noch vorhanden ist.
- **Kamera** kann einer ausgewählten Person folgen. „Gesamtkarte“ setzt Fokus, Zoom und Versatz zurück. Der bestehende Gebäudefokus bleibt erhalten, sofern nicht explizit umgeschaltet.
- **Bewohner-Inspector** enthält den letzten öffentlichen, tatsächlich im aktuellen Chronikfenster vorhandenen Nachweis; dies behauptet ausdrücklich keine lückenlose persönliche Erinnerung.
- **Markt-Kaufdiagnose** erklärt lesend den aktuellen Bestand, Bewohner mit ausreichendem Guthaben, Bewohner mit Hunger und ohne eigene Nahrung sowie aktuell laut Navigation erreichbare Käufer. „Kein sinnvoller Thekenweg“ fasst unter anderem blockierte/besetzte Wege, andere laufende Arbeit und den attraktiveren Gratis-Küchenweg zusammen. Es ist eine Momentaufnahme, **keine** neue Kaufaktion. Die gesamte Transaktion erfordert unverändert einen realen Käufer und Verkäufer an den vorgesehenen Kacheln.
- **Live-Diagnose** protokolliert zusätzlich die erreichte Simulationsrate (`simMinutesPerSecond`) sowie einen Hinweis `SIMULATION_SLOW`, wenn drei laufende Messungen unter 60 % des Solltempos liegen. Die Überwachung erzeugt weder neue Spielereignisse noch Private-Memory-Einträge.

## Tatsächlich ausgeführte Prüfungen

| Prüfung | Ergebnis | Einschränkung |
| --- | --- | --- |
| `npm --prefix simulation run test:local-market` | 6/6 bestanden | Kerntests, kein automatischer Vollhaushaltskauf |
| `node --test simulation/sandbox-web/local-market-policy.test.mjs dashboard/semantics.test.mjs` | 8/8 bestanden | Read-Model-/Wegfixture, kein Browser |
| `node --test tools/mac-live-start.test.mjs` | 2/2 bestanden | Linux/Node 22, nicht macOS/Safari |
| `node --check` auf veränderte JS-/MJS-Dateien | bestanden | Nur Syntax, keine Renderabnahme |
| Lange P07-Integration (getrennt) | **Nicht abgeschlossen** | Bei Minute 2018 nach erfolgreichem Bau, aber noch ohne Verkaufsschicht/Kauf aus Laufzeitgründen gestoppt. Kein Beleg für Sale oder Replay. |

Der optionale Langlauf wurde aus einem **isolierten** Testspielstand begonnen. Zum Prüfzeitpunkt war im Journal `ConstructionCompletedV2` belegt, `MarketShiftChangedV1` und `MarketSaleCompletedV1` noch nicht. Das ist keine negative Erfolgsaussage über spätere Simulationsminuten. Die bekannte Öffnung in einem anderen P07-Durchlauf bei Minute 2143 wird hier **nicht** als eigenes Ergebnis ausgegeben.

Ein Chromium-Screenshotlauf in der Testumgebung wurde wegen Timeout nicht abgeschlossen. Die macOS-Browser-Abnahme (Chrome/Safari bei 1280 px und schmaler Ansicht) bleibt offen.

## Betrieb und weitere Arbeiten

1. Auf macOS `Starten.command` im entpackten Projekt öffnen und die existierende Welt beobachten; die Datei `simulation/data/world.sqlite` **nicht** manuell auswechseln.
2. Bei Auffälligkeiten `Diagnose_Anzeigen.command` aufrufen. `logs/session-*.jsonl` zeigt Minute, Weltversion, Geschwindigkeit, Schicht, Ware und Warnungen. Vor Weitergabe auf private Pfade prüfen.
3. Für einen kurzen Regressionscheck `npm --prefix simulation run test:local-market` verwenden. Der lange, zeitintensive Lauf wurde auf `npm --prefix simulation run test:local-market:p07` ausgelagert.
4. P0 bleibt erst bestanden, wenn `MarketSaleCompletedV1` im **normalen** Haushalt bestätigt wird und derselbe Lager-, Inventar- und Geldzustand nach Cold-Reopen und vollständigem Replay nachgewiesen ist. Danach P2: ein weiterer Gebäudedienst nur bei **beobachtetem** Bedarf, kein künstliches Stadtwachstum.

**Nicht geändert:** Weltkennung, Wirtschaftspreise, Lieferkapazitäten, Marktverkaufsregeln, NPC-Entscheidungsrechte, Datenbankschema oder Providerkonfiguration.
