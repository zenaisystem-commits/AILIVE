# Erster eigener Alpha-Test (RC10)

Ziel: dieselbe dauerhafte Alpha-Welt beobachten, geordnet beenden und wieder öffnen. Keine neue Experimentierwelt, keine KI-Kosten, keine Eingriffe in Ressourcen oder Entscheidungen.

## Start

1. ZIP in einen eigenen Ordner entpacken. Falls du bereits eine Welt hast: vorhandene Installation und private Daten separat sichern. Nicht darüber entpacken, nicht automatisch migrieren.
2. Node.js 22.16 oder neuer verwenden. Auf dem Mac `Starten.command` doppelklicken, unter Linux `bash Starten.command`. Das Startterminal offen lassen.
   Falls kein Browser öffnet, die private URL aus dem Startterminal im Browser desselben Rechners öffnen. URL mit Token nicht teilen. Bei blockiertem Doppelklick `bash Starten.command` im entpackten Projektordner ausführen. iOS ist kein nativer Host für das lokale Studio.
3. Im Studio `Hilfe & Sicherheit → Sicherheitsprüfung starten`. Nur wenn keine blockierenden Probleme vorliegen, weiter.
4. `Simulation → Ohne externe KI starten`. Danach `Welt öffnen`. Für einen ersten realen Tag kann unter `Einstellungen → Simulation: Tempo und Budgets → Offline · Dauerwelt` optional 6× oder 60× eingestellt werden; die erste Sichtprüfung möglichst in Echtzeit. Änderungen vor dem Start speichern. Kein externer Provider nötig.

## Beobachten, nicht steuern

In der Weltansicht: Karte für freie Sicht, Bewohner & Welt zur Auswahl, Details zum Inspektor und Auswertung für Haushalt, Chronik, Analyse und Verlauf. Das Hauptmenü ist direkt erreichbar; die Welt läuft dabei weiter.

- Anfang: sechs Bewohner, Uhrzeit, Haushaltsgeld und Wasser-/Lebensmittelvorräte notieren.
- Nach 1–2 Simulationsstunden: Bewegung, Bedürfnisse, Aufgaben und Erreichbarkeit prüfen.
- Nach 8 Stunden: Einkäufe/Transporte, Erwerbsarbeit und Gartenbeete anschauen.
- Nach 24 Stunden: Entwicklung der Vorräte, Schlaf/Erholung, Einnahmen und aufgeschobene Aufgaben betrachten.
- Bei einem Fehler: Zeitpunkt, betroffene Figur, sichtbare Tätigkeit und Symptom aufschreiben. Ein Screenshot ohne private Schlüssel ist hilfreich. Keine Ressourcen hinzufügen, nur um ein Symptom verschwinden zu lassen.

## Stoppen, sichern und wieder öffnen

Im Hauptmenü `Simulation beenden`, bis der Abschluss bestätigt ist. Ein geschlossener Browser-Tab beendet den Prozess nicht. Unter `Spielstände & Werkzeuge → Spielstände → Sicherung erstellen` sichern. Anschließend dieselbe Installation und `Ohne externe KI starten` nutzen; keine neue Welt anlegen. Uhrzeit, Bewohner und Ressourcen sollen plausibel fortgesetzt werden. Unter `Auswertung` stehen Beobachtungsberichte zur Verfügung. Keine privaten Ordner, Datenbanken oder API-Schlüssel öffentlich teilen.

## Was blockiert die Alpha?

- Start nicht möglich, Prozessabsturz, nicht wiederherstellbarer Spielstand, ungültige Buchung oder nachgewiesene permanente Aktionsblockade: kritische Fehler melden.
- Hunger, knappe Vorräte, finanzielle Verluste oder nicht sofort erledigte freiwillige Arbeiten sind zunächst Beobachtungen. Erst die Ursache entscheidet über einen Fix.
- V2-Gründerregeln, Stadtbau, vollständige Unternehmenssimulation, Live-LLM und langfristige Wirtschaft sind nicht Teil dieses ersten Freigabeziels.

## Kurze Meldung für den nächsten Durchgang

```text
Version: RC10
Gerät / Betriebssystem / Node-Version:
Profil: Alpha Home, offline
Tempo:
Simulationsminute / Uhrzeit:
Bewohner:
Erwartetes Verhalten:
Tatsächlich beobachtet:
Nach Neustart weiterhin vorhanden? (ja/nein/nicht geprüft)
```

## Testbericht für die Rückmeldung

Nach dem bestätigten Stoppen im Studio **Spielstände & Werkzeuge → Tests & Werkzeuge → Berichte → Testbericht zum Teilen erstellen** wählen. Der Speicherort erscheint im Protokoll. Alternativ im Projektordner `bash Starten.command --testbericht` ausführen. Nur die ausgegebene `ALPHA_TESTBERICHT.json` nach eigener Prüfung teilen. Der Bericht enthält numerische Stichproben, feste Warncodes und zusammengefasste Bewohnerwerte, keine Rohprotokolle, Freitexte oder Personen-IDs. Die Releaseangabe ist die Version des Exportwerkzeugs, nicht der Nachweis der Laufzeitversion jedes historischen Laufs. Laufreihenfolge ist nicht chronologisch garantiert. `CLOSED` bestätigt einen formal geschlossenen Beobachtungsstrom, nicht die kanonische Journalintegrität. Bei `PARTIAL_OR_ERROR` die Datei trotzdem als unvollständigen Befund verwenden; Exitcode 2. Bei einem noch aktiven Prozess ist der Export gesperrt. Keine automatische Reparatur oder Datenübertragung.

## Technischer Wochenlauf (optional)

Siehe [RC1_RELEASE.md](RC1_RELEASE.md). Der isolierte Testlauf ist nicht deine Studio-Welt.

## Architecture status
Strict architecture closure remains OPEN. See [RC10 decoupling](RC10_ARCHITECTURE_DECOUPLING.md). The RC10 engine refactor has a fresh matched 4-hour run; the RC1 48-hour proof is historical, not a proof of RC10.
