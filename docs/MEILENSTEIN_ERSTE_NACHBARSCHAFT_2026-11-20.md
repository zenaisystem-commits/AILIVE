# Vom Mac-Erststart zur eigenständig wachsenden Nachbarschaft

**Entwicklungsgrundsatz:** Eine Welt, ein WorldStore, keine Zwangs-Einzüge, keine künstlichen Marktkäufe oder Gebäude. Diese Datei trennt nachgewiesene Umsetzung von offenen Produktzielen.

## Erreicht in diesem Paket

- Die freiwillige Marktschicht verlangt keine unrealistische Hungerreserve für garantierte 90 Minuten mehr. Entscheidend ist eine reale, bezahlbare Kundengelegenheit mit erreichbarer Theke und Zeit für die Anreise beider Personen. Die Schicht wird bei dringendem Hunger, Toilette oder Hygiene durch ein echtes `MARKET_END_SHIFT` beendet. **Kein autonomer Verkauf wird dadurch behauptet.**
- Die vorhandene signierte Checkpointtechnik ist jetzt im regulären Mac-Lebenszyklus angeschlossen. Ein nicht signierter Altstand wird vor dem ersten neuen Checkpoint streng geprüft. Bei jedem normalen Beenden wird aus dem geprüften alten Präfix und dem vollständig validierten Suffix ein neuer Checkpoint erstellt. Der Quellspielstand wird nicht ersetzt; ein beschädigter bereits vorhandener Beleg blockiert den Start. Der Secret-Key bleibt außerhalb der Datenbank und des Release-ZIPs. Die unabhängige strenge Journalprüfung bleibt manuell weiterhin verfügbar.
- Die Projektionsgeometrie für Gebäude wird nur nach bestätigtem `CONSTRUCTION_COMPLETE` statt jede Minute neu gebildet. Die dadurch geänderte Aufrufreihenfolge ist nicht Teil des Replay-Protokolls.

## Reproduktion und Risiken

1. `Starten.command`: eine Welt erzeugen oder dieselbe Welt wieder öffnen; pro Sitzung Diagnoseprotokoll.
2. `node --test simulation/sandbox-web/checkpoint-resume.test.mjs`: signierte Wiederaufnahme, Vergleich mit strengem Replay, Ablehnung manipulierter Vorgeschichte.
3. `node --test simulation/sandbox-web/local-market-policy.test.mjs`: kurzer Marktentscheid, dringende Bedürfnisse und Käuferweg.
4. `npm --prefix simulation run test:local-market:p07`: teurer vollständiger Akzeptanztest. **Er überschritt im aktuellen Durchgang ein 210-Sekunden-Zeitlimit, ohne einen bestätigten Verkauf zu melden**; ist nicht bestanden.
5. `node tools/check-runtime-build.mjs` und `node tools/check-architecture.mjs`: unveränderte Runtime-Integrität und Modulgrenzen.

## Weiterer Pfad (nicht als erledigt markieren)

| Ziel | Aktueller Nachweis | Fertig, wenn ... |
|---|---|---|
| P0: freiwilliger Handel | Kauf-Kerntest und Bedarf-/Schichtregeln | Zwei echte NPCs treffen sich freiwillig in P07; `MarketSaleCompletedV1`, Inventar/Geld/Journalevent und gleicher Zustand nach SQLite-Kaltstart sowie vollständigem Replay |
| P0: schnelle Wiederaufnahme | signierte Checkpoints mit Tamper-Test | realer großer 16k+-Spielstand wird in Linux und am Mac gemessen; Zeitgewinn und Fehlerfälle dokumentiert, ohne Journalblindflug |
| P1: beobachtbares Leben | Mac-Dashboard und JSONL-Diagnose | Live-Safari/Chrome-Session mit Beteiligten, Bewegungen, Ursachen und korrektem Objektfokus; keine Testdatenmaskerade |
| P2: neuer Gebäudedienst | Baukatalog und Markt | selbstgewählter, belegter Zusatzdienst beeinflusst Verhalten wiederholt; Ressourcen und Pause/Abbruch passen |
| P3: siebte Person | Kapazitätsprojektion | Besuch, freiwillige Zustimmung beider Seiten, tatsächlich belegter Wohnplatz, Versorgung über mehrere Tage und Replay |
| P4: zweiter Haushalt | Grundstücksparzellen und Baumechanik | zweiter echter Haushalt in **derselben** Datenbank mit Wegen, Beziehungen und mindestens einer gemeinsam genutzten Einrichtung |

## Engineering-Einschätzung

Die grundlegende Bewertung aus dem Architektur-Audit (**ca. 30 % Produktidee / 15 % bis zur ausgereiften Gesamtsimulation**) wird noch **nicht** erhöht: Ein schnellerer Start und bessere Marktchancen sind Fortschritte, aber kein Nachweis einer eigenständig wachsenden Nachbarschaft. Zielwert für die genannten akzeptierten Meilensteine bleibt grob **50 % der Gesamtidee / 30 % Reife**, nicht der gegenwärtige Stand.
