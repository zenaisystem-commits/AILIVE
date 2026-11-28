# RC14 — Host Port Closure IV

**Status: Teilabschluss; Architektur-Freeze OFFEN.** Ausgangspunkt RC13. Keine Änderung an TypeScript-Domain, kompilierten Domain-Modulen, SQLite-Schema, Standardprofil oder Dispatch-Reihenfolge. Keine neuen Abhängigkeiten, kein Weltreset.

## Umsetzung

| Port | Zweck | Grenzen |
|---|---|---|
| livelihood | Erwerbsarbeit | Nur externe Arbeitsmandate; aktiver Auftrag für Anfahrt, Beobachtung und Abbruch; konkrete Claim-ID |
| livelihoodOffers | Erneuern / Ablauf | Kein NPC-Port; nur fällige Verlängerung und abgelaufene Autorisierung, kanonische Control-Schlüssel |
| garden | Gartenarbeit | Aktueller Gartenjob für Fortschritt / Übergabe / Release; tatsächliche Beete; Werkzeuge nur passend zur Jobphase |
| gardenExport | Überschussverkauf | Gründer, externe Arbeitsmandate, Crop-Katalog, kanonische Mengenobergrenze |
| maintenance | Werkzeuge und Infrastruktur | Eigentumsbelege, Werkzeuge, Vertragsrollen, Wartungsaufträge, konkrete Wartungsvorlage und fällige Lieferungen |
| workContinuation | Fortsetzen bestehender Werkstattaufträge | Nur eigener registrierter Job, kein neuer Auftrag oder Materialeinkauf |
| workshop | Werkstattinitiative | Existierende Station/Recipe-ID, Rezeptmaterial, mengenbegrenzte Materialabholung mit versions-/akteur-/stationsgebundenem Beleg, Lieferung nur zum zugehörigen Standort, bestätigte Erfahrungsabfrage |

Alle sieben Ports verwenden das vorhandene Operational-Port-System. Der gemeinsame Garten-Werkzeughelfer bleibt kanonisch. `createWorkshopPort` verwendet den existierenden Produktionsstandort- und Rezeptkatalog, keine Kopie eines Warenkatalogs. `createWorkContinuationPort` verarbeitet nur bestehende Jobs. Alle fachlichen Bedingungen, Buchungen, Wege, Zugänglichkeit, Reservierungen, Autorisierung, Zeiten, Verbrauch und Journal bleiben im WorldStore. Kein zweiter Weltzustand.

Die sieben Produktionsbindungen sind im statischen Wiring-Check verankert; Test mutiert jede Bindung auf raw world. Rechte sind fest im Code verankert, nicht durch Policy-JSON erweiterbar. Auftrags- und Materialbelege sind keine eigenständige Autorisierung. Recall ist auf bestätigte Erfahrung und 32 Treffer begrenzt, nicht vollständig feld- oder themenisoliert. Maintenance darf eigene getragene Gegenstände im Hauskabinett verstauen (u.a. Freimachen von Kapazität für eine Servicerückgabe); die fachliche Freigabe bleibt kanonisch. Allgemeine MOVE_LOCAL-/Türzwecke sind weiterhin nicht abschließend gebunden. Die Ports sind keine JavaScript-Sandbox. Der statische Prüfer ist keine vollständige Datenflussanalyse; Host-Callbacks und optionale Helfer sind separat zu prüfen.

## Abnahme auf Node 22.16.0

- 127/127 gezielte Tests (Port-Scopes, Wiring, Erwerbsarbeit, Garten, Wartung, Werkstatt, bestehende Domain- und ausgewählte SQLite-Tests). 11/11 zusätzlicher Wiederholungslauf der bestehenden Werkstattinitiativ-Fixtures mit den tatsächlich begrenzten Ports: Materialabholung, Lieferung, sechs Arbeitsminuten, Produktionsbeleg, Wiederaufnahme aus serialisiertem Zustand, keine doppelte Produktion. Keine elf zusätzlichen unterschiedlichen Tests. Erwerbsarbeits- und Fortsetzungs-Fixtures laufen ebenfalls über die Ports; Erwerbsarbeit enthält einen echten WorldStore-Test.
- 438 Produktionsdateien ohne Modulgrenzverletzung; 0 statische Runtime-Importzyklen. 155 unveränderte Runtime-Build-Fingerabdrücke (kein neuer TypeScript-Build ausgeführt).
- 240 Simulationsminuten Standardprofil ALPHA_HOME_V1, Seed 17, 1737 Journalereignisse, 17/17 identische Messpunkte, identischer Zustandshash und erfolgreicher Kaltstart. `RC14_OFFLINE_4H.json` unterscheidet sich von RC13 nur in `wallSeconds`.
- 23/23 Start-, Betriebs-, Hardening-, Watchdog- und Mac-Launcher-Skripttests auf Linux; keine native macOS-Abnahme. 3/3 Packer-Tests. Der Packer prüft 9 statische Release-Gates und die Dateihashes.
- 1/1 langer P07-End-to-End-Test der Werkstattinitiative erfolgreich (realer Bau, Materialtransport, sechs Arbeitsminuten, Produktion, SQLite-Kaltstart und keine doppelte Ausgabe).
- Nicht abgenommen: der separate lange P07-Werkstatt-Praxis-V4-End-to-End-Test (nach rund 99 s wegen Zeitbudget beendet, kein abschließendes Testergebnis), vollständige Gesamtsuite, frischer 48h-Freilauf, Langlauf Grünflächen, TypeScript 5.9.3, native Geräteprüfung, Live-LLM. Kein Beweis langfristiger Versorgung oder Liveness allein durch den 4h-Vergleich.

## Nächste Reihenfolge

`RC14_HOST_ACCESS_INVENTORY.json`: 28 benannte Ports, 4 direkte Weltübergaben, 1 Kontextprüfung unter 33 registrierten Aktionseinstiegspunkten. Die vier direkten Dispatcher sind `dispatchResidencyDecisions`, `dispatchResidencyDiscussion`, `dispatchFurnishings`, `dispatchFurnishingUses`.

1. Einrichtung, Aufnahmeentscheidungen.
2. Kontextzugriffe und Host-Hilfs-/Rückrufpfade (Körperpflege, Bewegung und Mind-Intentionen prüfen).
3. Historische Direktstarts, Betriebsarchitektur, Freeze-Review.
4. Erneuter 48h-Freilauf und praktische Abnahme.
