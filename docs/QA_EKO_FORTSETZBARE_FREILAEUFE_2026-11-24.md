# AP06.9b – Fortsetzbare freie Testwelten

## Ergebnis: geplanter Abschnittswechsel PASS, Crash-Abnahme offen

Ausschließlich Testwerkzeuge geändert. Keine Änderung an WorldStore, SQLite-Adapter, Host-Arbitration oder produktiver Runtime. Der Modus `open-interests` ist unverändert optional.

### Bedienung (Projektwurzel, Node >=22.13)

```sh
node simulation/scripts/verify-free-practice.mjs --segment-minutes 360 --minutes 4320 --seed 17 --mode open-interests
node simulation/scripts/verify-free-practice.mjs --resume-dir /tmp/alw-free-practice-XXXXXX --segment-minutes 360
# Wiederholen bis SIMULATION_COMPLETE_AUDIT_PENDING:
node simulation/scripts/verify-free-practice.mjs --audit-dir /tmp/alw-free-practice-XXXXXX
```

Den tatsächlich ausgegebenen Fixture-Pfad verwenden. Auf macOS kann das temporäre Verzeichnis anders heißen. Nur selbst erzeugte, direkt im OS-Temp-Verzeichnis liegende Test-Fixtures zulässig, keine Produktivdaten. Der Zufalls-Governance-Modus `auto-governed` ist in der segmentierten Variante bewusst nicht zugelassen. Zwischenberichte bleiben PARTIAL; OBSERVED erst nach vollständiger Verifikation und Kaltstart.

### Aufbau

- Ein geschlossenes SQLite-Generationsfile und ein JSON-Marker bilden den letzten abgeschlossenen Abschnitt. Der Marker wird per Rename ersetzt; weitere Simulation arbeitet auf einer neuen Kopie statt die vorherige Generation zu verändern.
- Runtime-/Node-Fingerprint, SHA-256-Prüfsummen von Markerinhalt und Datenbankdatei, Konfiguration, Uhr, Weltprojektion und Aktivitätsgrenze werden abgeglichen. Prüfsummen erkennen versehentliche Änderungen, keine kryptografische Authentisierung gegenüber einem Angreifer, der beide Dateien umschreibt.
- Zeitbudgetsegmente werden beim Laden aus ihren Grenzen erneut geprüft, Zähler rekonstruiert. Frühere Samples, Intent-Abschlüsse, Freizeitbelege, Abbruchkontexte und Bewegungsbereiche werden fortgesetzt; angrenzende gleiche Aktivitätssegmente werden zusammengeführt. Diagnostikzähler werden addiert; Zeitmessungen bleiben segmentweise, gerundete Summen sind approximativ. Top-level simulation phase ist bei segmentierten Berichten nur der letzte Abschnitt; simulationTotalMs aggregiert den Vorschub.
- Kein externer Mind-Dienst/HTTP-Input. Die relevanten laufenden Intents liegen im kanonischen Journal. Kein beliebiger Live-Host-Snapshot, keine Unterstützung beliebiger externer Hostzustände.
- `segment.lock` verhindert konkurrierende Fortsetzungen. Ein harter Prozessabbruch kann eine verwaiste Sperre und Arbeitskopie zurücklassen. Erst sicherstellen, dass kein Prozess mehr läuft; dann kann die leere Sperre manuell entfernt und der zuletzt publizierte Marker erneut benutzt werden. Dieser Crash-Fall wurde noch nicht praktisch erprobt. Keine Garantie gegen Stromverlust (kein zusätzlicher fsync-Vertrag für den Marker). Abbruch vor dem ersten publizierten Abschnitt erfordert neuen Lauf. Nicht abgeschlossene Minuten werden nicht garantiert erhalten.

### Nachweise

- 14/14 Tests aus verify-free-practice.test.mjs und activity-budget.test.mjs, darunter 5+4+3 Minuten mit neuen Instanzen, separater Abschlussaudit und frischer Direktlauf; negative Tests für veränderten Marker, DB und konkurrierende Sperre.
- 180 Minuten in drei CLI-Prozessen (65+62+53), danach separater strikter Audit/Kaltstart: 1366 Ereignisse, SHA-256 Zustand `620d86fceee3c721c6c28103a2f0cd6f5411b7af880c9abc9774f97d956e9e4a`. 11 Berichtsfelder und 5 diagnostische Zählergruppen identisch zum zuvor verifizierten AP06.9ab-Direktlauf. Ein zusätzlicher frischer 180-Minuten-Direktlauf erreichte das Zeitlimit und ist nicht als PASS gewertet. Der Rohbericht entstand vor der letzten Korrektur der aggregierten Laufzeitbeschriftung; der 12-Minuten-Test lief danach erfolgreich.
- Acht Architektur-/Runtime-/Vertragsgates PASS. Rohbelege unter `docs/verification/ap06-9b/`.

### Grenzen und nächste Schritte

QUICK/FULL nicht erneut vollständig ausgeführt. 72h/7 Tage, tatsächlicher Kill/Recovery-Test, weitere Seeds, Mac und externer Mind-Dienst offen. Abschnittsweise Kopien und striktes Öffnen kosten zusätzliche Zeit und temporären Speicher. Keine Performancebeschleunigung behauptet. Nächster Schritt AP06.9c: zunächst lokale, semantisch identische Indizes pro Validierungsaufruf untersuchen (z.B. blockierte Kacheln, Queue nach Akteur/Typ). Dauerhafte Geometriecaches erst bei abgesicherter Unveränderlichkeit/Invalidierung; keine Änderungen an Türen, privaten Räumen oder dynamischer Belegung. A/B mit gleicher Runtime, Proof und reproduzierbarer Baseline.
