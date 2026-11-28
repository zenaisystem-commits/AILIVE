# RC13 — Host Port Closure III

**Status: Teilabschluss; Architektur-Freeze OFFEN.** Ausgangspunkt RC12. Keine Änderung an TypeScript-Domain, kompilierten Domain-Modulen, SQLite-Schema, Standardprofil oder Dispatch-Reihenfolge. Keine neuen Abhängigkeiten, kein Weltreset.

## Umsetzung

Fünf vorhandene Dispatcher erhalten je einen neuen Port innerhalb des bestehenden Operational-Port-Systems:

| Port | Zweck | Grenzen |
|---|---|---|
| residentMeal | Eigene Mahlzeit, Küchenweg, Gartenmahlzeit | Kein Marktkauf, keine soziale Übertragung, keine Arbeitsaufträge |
| foodNeeds | Wahl aus Eigenvorrat, Küche, Marktkauf | Keine Markt-Schicht, kein Transportauftrag, keine sozialen Übertragungen |
| cooking | Bestehende Kochsession fortsetzen | Nur aktueller Koch, ausschließlich GARDEN_COOK_STEP |
| socialFood | Freiwillige Angebote, lokale Hilfsanfragen, Vorrat holen | Kein Essen für fremden Akteur, keine Bestell-/Transportbefehle, keine Lieferverzugsanfragen |
| foodAid | Hilfe während Lieferverzug | Keine unabhängigen Angebote, keine lokalen Forschungsanfragen, keine Markt-/Transportbefehle |

Die Ports prüfen Befehlsform, Lebensmittel-/Rezeptkatalog, Akteur und bei bekannten Hilfsanfragen/Angeboten auch die Rolle. Der kanonische WorldStore entscheidet über gültige Position, Hunger, Besitz, Verfügbarkeit, Fristen, Zustimmung, Journaling und Buchung. Die beiden Produktions-Callbacks für soziale Lebensmittelhilfe sind an den jeweiligen Port gebunden. Port-Verletzungen werden nicht als erwartete Soft-Fehler unterdrückt. Beziehungsauskunft ist eine kopierte Abfrage eines anderen vorhandenen Bewohners. Statische Wiring-Prüfung prüft zusätzlich die beiden Callback-Bindungen und Argumentnamen.

Die Ports sind keine JavaScript-Sandbox und die Rollen-/Befehlsprüfung ersetzt keine fachliche Autorisierung. Insbesondere erlaubt MOVE_LOCAL weiterhin strukturell gültige Zielkoordinaten, ohne den konkreten Zweck vollständig zu beweisen. Read-only bedeutet eine begrenzte Methodenauswahl mit kopierten Snapshots, nicht feldgenaue Projektion. Die übrigen direkten Host-Helfer (z.B. Körperpflege, Bewegung/Unterbrechung, Mind-Intentionen) und der allgemeine submitSoft bleiben außerhalb dieses Teilabschlusses. Die Inventarzahl umfasst ausschließlich die 33 registrierten Aktionseinstiegspunkte und nicht alle Hostpfade. Statische Prüfung ist keine vollständige Datenflussanalyse.

## Abnahme auf Node 22.16.0

- 86/86 gezielte Tests (Ports, Markt, Mahlzeiten, Kochen, soziale Hilfe, Lieferverzug, Gartenpriorität, Aufgabenunterbrechung, Wiring). Tatsächliche SQLite-Läufe für freiwillige Hilfe, lokale Hilfsanfragen, zeitbegrenzte Angebote und Mahlzeitenlernen. Zusätzlich 17/17 fokussierter Nachlauf (15 Wiederholungen und 2 neue Tests: kanonischer 17-Minuten-Kochablauf über Port auf Domain-Fixture und Callback-/Wiring-Manipulationen). 88 unterschiedliche Tests in diesen Läufen; der Kochtest ist keine End-to-End-Ernte.
- 438 Produktionsdateien ohne Modulgrenzverletzung; 0 statische Runtime-Importzyklen. 155 unveränderte Runtime-Build-Fingerabdrücke (kein neuer TypeScript-Build ausgeführt).
- 240 Simulationsminuten Standardprofil ALPHA_HOME_V1, Seed 17, 1737 Journalereignisse, 17/17 identische Messpunkte, identischer Zustandshash und erfolgreicher Kaltstart. `RC13_OFFLINE_4H.json` unterscheidet sich von RC12 nur in `wallSeconds`.
- 11/11 Start-, Betriebs-, Hardening- und Wiederherstellungstests, inklusive echtem Prozessabsturz nach Commit, Beobachtungsmodus, Watchdog und Wiederanlauf. 3/3 Packer-Tests, 9 statische Release-Gates.
- Nicht abgenommen: vollständige Gesamtsuite, frischer 48h-Freilauf, Langlauf Grünflächen, TypeScript 5.9.3, native Geräteprüfung, Live-LLM. Kein Beweis langfristiger Versorgung oder Liveness allein durch den 4h-Vergleich.

## Nächste Reihenfolge

`RC13_HOST_ACCESS_INVENTORY.json`: 21 benannte Ports, 11 direkte Weltübergaben, 1 Kontextprüfung unter 33 registrierten Aktionseinstiegspunkten.

1. Erwerbsarbeit, Garten, Wartung, Werkstatt.
2. Einrichtung, Aufnahmeentscheidungen.
3. Kontextzugriffe und Host-Hilfs-/Rückrufpfade (Körperpflege, Bewegung und Mind-Intentionen prüfen).
4. Historische Direktstarts, Betriebsarchitektur, Freeze-Review.
5. Erneuter 48h-Freilauf und praktische Abnahme.
