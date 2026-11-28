# DEV71 · lokaler Spielmodus

First Home ist in dieser Entwicklungsfassung direkt im Studio steuerbar. Die Welt öffnet an der gespeicherten Minute und wartet. Mit **Fortsetzen** oder der Leertaste läuft die Uhr. Die Tasten **1**, **2** und **3** wählen 1×, 2× und 4×. Bei Pause rücken **N** und **+ 1 Min** um genau eine Simulationsminute vor. Die Bewohner entscheiden während jeder dieser Minuten selbst, was sie tun.

Das Grundtempo für neue Studio-Profile beträgt bei 1× eine Simulationsminute pro Sekunde. Gespeicherte Werte werden weiterverwendet. Die Wahl zwischen 1×, 2× und 4× gilt für die laufende Sitzung. Über das Hauptmenü kannst du die Welt geordnet beenden. Beim erneuten Öffnen beginnt die Sitzung bei 1× und pausiert auf dem gespeicherten Stand.

## Einen vorhandenen RC20-Spielstand übernehmen

1. Beende die Welt in RC20 und warte auf den Abschluss.
2. Entpacke DEV71 in einen eigenen Projektordner.
3. Kopiere vor dem ersten Weltstart den vollständigen Ordner `simulation/data/alpha-home-v1/` aus RC20 an denselben relativen Pfad in DEV71. Er enthält die Datenbank, das Profilkennzeichen und den Schlüssel für den lokalen Spielstand.
4. Öffne im Studio **Simulation → Ohne externe KI starten → Welt öffnen**.

## Umsetzung

- Die lokale Studio-Sitzung verwendet den bestehenden Journal- und SQLite-Pfad des Profils `ALPHA_HOME_V1`. Einzelschritte prüfen den angezeigten Journalstand. Zwei Anfragen mit demselben Stand können die Welt dadurch nur einmal vorrücken.
- Der Schreibzugriff des lokalen Operators beschränkt sich auf die Zeitsteuerung. Die öffentliche Ansicht und der Live-KI-Betrieb verwenden den Beobachtungsmodus.
- Der Watchdog prüft die Erreichbarkeit auch während einer Pause. Eine absichtliche Pause löst keine Stillstandsmeldung aus. Wiederholte Stichproben desselben pausierten Zustands werden übersprungen.
- Die Auswertung zeigt nach dem geordneten Beenden den verifizierten Abschlussstand des Weltjournals. Der Fall wurde sichtbar, als ein kurzer Spiellauf zwischen zwei Beobachtungsstichproben beendet wurde.

## Geprüft

| Prüfung | Ergebnis |
|---|---|
| Schnellregression | 103 von 103 Gruppen, 1.429 bestandene Testausführungen |
| Gezielt zu Zeitsteuerung, Zugriff und Betrieb | 66 Tests bestanden. Dazu zählen Start über das echte Studio, Pause, konkurrierende Einzelschritte, Tempo, Neustart, Sicherung und Wiederherstellung. |
| Spielstand der eingefrorenen Release-Basis | In RC20 erzeugt und geordnet gespeichert. DEV71 öffnete dieselbe Minute und denselben Journalstand. Ein neuer Schritt wurde gespeichert und exakt wieder geöffnet. |
| Oberfläche | Zustände und Aufrufe der Zeitsteuerung im JavaScript-Test geprüft. Der Klicktest im Browser bleibt offen. |
| Architektur und Build | Neun statische Freigabeprüfungen, 155 Build-Fingerabdrücke und drei Packer-Tests bestanden. |
| Autonomer Offline-Freilauf | 24 simulierte Stunden. Seed 17. 10.660 Journalereignisse und sechs verifizierte SQLite-Kaltstarts. Alle 97 Stichproben und sechs Zustandshashes stimmen mit der eingefrorenen Basis überein. |

Offen für die Beta-Abnahme bleiben unter anderem der Klicktest auf nativen Geräten, Live-KI, der 48-Stunden-Freilauf und die vollständige Regression inklusive der langen Stadtintegrationen. Die [Abnahmematrix](RC20_ACCEPTANCE_MATRIX.md) und die [eingefrorene Basis](FIRST_HOME_FREEZE.md) dokumentieren die ursprünglichen Kriterien und Nachweise.
