# RC12 — Host Port Closure II

**Status: Teilabschluss; Architektur-Freeze OFFEN.** Ausgangspunkt RC11. Keine Änderung an TypeScript-Domain, kompilierten Domain-Modulen, SQLite-Schema, Standardprofil oder Dispatch-Reihenfolge. Keine neuen Abhängigkeiten, kein Weltreset.

## Umsetzung

Die vier zusätzlichen Ports im vorhandenen `operational-world-ports.mjs` beschränken fünf Dispatcher. Keine neue Weltwahrheit; alle Entscheidungen bleiben in vorhandenen Policies und werden durch kanonischen WorldStore geprüft und journalisiert.

| Port | Erlaubter fachlicher Zweck | Nicht erlaubt |
|---|---|---|
| water | Wasserplan, Transport, Canister-Recovery, Pump-/Wassersteuerung | Catchment-Bestellung, fremde Gegenstände, fremder aktiver Arbeiter |
| catchment | Ausschließlich Regenwasserantrag, zugehörige Abstimmung und Beschaffung, Installation und Lieferung | beliebiger Antrag, Admission-Mandat, Wasser-Recharge |
| property | Seife/Kerze leihen und zuvor automatisch entliehene Gegenstände zurückgeben | Wasserkanister, Korb, Geschenk |
| foodSupply | Lebensmitteltransport inklusive Marktbelieferung und Gemeinschaftskorb | fremde aktive Transportaufgabe, Wasserkanister, Geschenk |

Befehle prüfen exakte Feldformen, Akteur, Befugnisse und relevante Referenzen. `furnishingState` ist nur mit `{includeSpots:false}` lesbar. Einzelfunktionen für Arbeitspflichten erhalten nur eine Actor-ID. Der experimentelle Routenberater (nur Verification-P07) erhält kopierte Routen, Depot, Frame und paginierte kopierte Journalereignisse (höchstens 500 je Anfrage). Er erhält weder den WorldStore noch einen schreibenden Port. Keine neue Entscheidungslogik, kein neuer Koordinator.

Begrenzung: Die Ports sind keine JavaScript-Sandbox und beweisen bei erlaubten `MOVE_LOCAL`-Befehlen nicht die Zweckmäßigkeit der konkreten Zielkoordinate. Property-/FoodSupply-Routen bleiben insbesondere für bestehende unabhängige Rückgabeabläufe möglich; die kanonischen Zugangs-, Besitz-, Reservierungs- und Ressourcenregeln bleiben maßgeblich. Statische Prüfung ist keine vollständige Datenflussanalyse; sie erfasst zusätzlich `w` als vorhandenen Parameteralias. Read-only bedeutet eine begrenzte Methodenauswahl mit kopierten Snapshots, nicht eine feldgenaue Projektion aller Weltinformationen.

## Inventar und nächste Reihenfolge

`RC12_HOST_ACCESS_INVENTORY.json`: 16 benannte Ports, 16 direkte Weltübergaben, 1 Kontextprüfung unter 33 registrierten Aktionseinstiegspunkten. Das Inventar ist keine vollständige Aufzählung aller Host-Helfer, HTTP-Routen oder Rückrufpfade.

1. Lebensbedürfnisse, Kochen, soziale Lebensmittelhilfe; submitSoft-Rückrufpfade.
2. Erwerbsarbeit, Garten, Wartung, Werkstatt.
3. Einrichtung, Aufnahmeentscheidungen.
4. Kontextzugriffe und Host-Hilfs-/Rückrufpfade.
5. Historische Direktstarts, Betriebsarchitektur, Freeze-Review.
6. Erneuter 48h-Freilauf und praktische Abnahme.

Die Reihenfolge kann sich durch bestehende Abhängigkeiten ändern. Keine weitere Feature-Entwicklung vor Abschluss der strukturellen Arbeiten.

## Abnahme auf Node 22.16.0

- 126/126 gezielte Schnittstellen-, Wasser-, Catchment-, Haushalts-, Korb-, Versorgungs- und Wiring-Tests in einem abschließenden Lauf. Inklusive echter Catchment-/Korbabläufe durch die Ports und gezielter Wasser-Recovery-Fixtures durch den Port. Verifikations-Routenberater separat auf begrenzte kopierte Abfragen geprüft.
- 10/10 Start-/Hardening-/Unified-Start-Tests; 3/3 Packer-Tests.
- 438 Produktionsdateien ohne Modulgrenzverletzung; 0 statische Runtime-Importzyklen. 155 unveränderte Runtime-Build-Fingerabdrücke (kein neuer TypeScript-Build ausgeführt).
- 240 Simulationsminuten Standardprofil ALPHA_HOME_V1, Seed 17, 1737 Journalereignisse, 17/17 identische Messpunkte, identischer Zustandshash und erfolgreicher Kaltstart. `RC12_OFFLINE_4H.json` unterscheidet sich von RC11 nur in `wallSeconds`.
- Nicht abgenommen: vollständige Gesamtsuite, frischer 48h-Freilauf, Langlauf Grünflächen, TypeScript 5.9.3, native Geräteprüfung, Live-LLM. Kein Beweis langfristiger Versorgung oder Liveness allein durch den 4h-Vergleich.
