# RC15 — Host Port Closure V

**Status: Teilabschluss; Architektur-Freeze OFFEN.** Ausgangspunkt RC14. Keine Änderung an TypeScript-Domain, kompilierten Domain-Modulen, SQLite-Schema, Standardprofil oder Dispatch-Reihenfolge. Keine neuen Abhängigkeiten, kein Weltreset.

## Umsetzung

| Port | Zweck | Grenzen |
|---|---|---|
| furnishing | Einrichtung und Lieferung | Private Bestellung nur für eigenes Zimmer, im geschützten Profil nur Gründer mit gültigem PROCUREMENT-Mandat; öffentlicher Gestaltungsvorschlag nur durch bestellten Architekten; bestätigte eigene Abhol-/Platzieraufträge, fällige Lieferung mit aktueller Version |
| furnishingUse | Nutzung und Reparatur | Eigentümer, konkret zugängliche Möbelposition, passender Hammer, bestehende eigene Nutzungsreservierung, fällige Beobachtung; keine Bestellungen |
| residencyDiscussion | Aufnahmekontakt | Eigener bestätigter Besuch mit persönlicher Begegnung im bestehenden Zeitfenster; keine Abstimmung oder Mandate |
| residencyDecision | Abstimmung und Wohnraumangebot | Aktuelles interessiertes Aufnahmegesuch, registrierte Wahlberechtigte und nicht bereits abgegebene Stimme; bestätigte Sponsorrolle und vorhandene Wohneinheit; Gründer/ADMISSION-Mandat im geschützten Profil, keine anderen Mandate |

Die vier Ports werden ausschließlich vom vorhandenen Produktionshost erzeugt und an den jeweiligen Dispatcher übergeben. Die vorhandenen Fachregeln und Domain-Validierung bleiben verbindlich, einschließlich physischer Erreichbarkeit, tatsächlicher Liefer-/Verbrauchszeiten, Zustimmung, Versorgung und Aufnahme. Kein zweiter Weltzustand. `furnishingState({includeSpots:true})` ist nur im Einrichtungs-Port gestattet; andere Ports behalten ihren bisherigen engeren Leseargumentvertrag. Lesedaten sind detached snapshots. Neue Tests prüfen fremde Bestellungen, abgelaufene Mandate, falsche Reparaturmittel, unzulässige Stimmen und Cross-Port-Befehle. Die vier Produktionsbindungen sind in der statischen Wiring-Prüfung abgesichert.

Der Zugriffsinventar-Zähler (32/33) zählt ausschließlich erste Argumente der registrierten Dispatcher: 32 benannte Ports, 0 direkte WorldStore-Argumente, 1 gesonderter Kontext (`planResidentGoalPilot`). Er ist **kein Beweis einer vollständigen Host-Abschottung**. Allgemeine Host-Helfer, Read-only-Projektionen wie `projectHousingNeeds`, Systembefehle (z.B. `reviewRoomOffer` und `residencyProspectControl`), die Eligibility-Callbacks, Körperpflege, Mind-Intentionen und Bewegung bleiben zu prüfen. Bewegungsbefehle sind an bestehende Möbelaufträge/Reservierungen, aber noch nicht an jeden konkreten Wegzweck gebunden. Die Ports sind keine JavaScript-Sandbox. Die statische Prüfung ersetzt keine vollständige Datenflussanalyse; Leserechte sind teilweise ganze fachliche Snapshots.

## Abnahme auf Node 22.16.0

- 69/69 gezielte bestehende Tests (Port-Scopes, Wiring, Einrichtung, Möbelphysik, Nutzung, Gründergrenzen, Aufnahme-/Versorgungsevidenz). 20/20 abschließender gezielter Wiederholungslauf inklusive 5 neuer Port-Tests, 1 neuem Wiring-Test und kanonischem Möbelnutzungs-Fixture über den realen Port. Die Gruppen überlappen; nicht als 89 unterschiedliche Tests zu zählen.
- 1/1 SQLite-End-to-End-Test `furnishing-ports.integration.test.mjs`: zwei verdiente Aufträge, echte Sofalieferung über Port, Installation und Reservierung, 12 beobachtete Nutzungsminuten, SQLite-Kaltstart mitten in der Nutzung und nach Abschluss, identischer Journalbeleg und keine doppelte Buchung. Das vorhandene Verifikationsskript wurde zur Wiederverwendung des Fixtures mit optionalen Factory-Argumenten versehen. Ein direkter Import der privaten Port-Factories in das historische Skript wurde von der Architekturprüfung (und dadurch 4 Starttests) korrekt abgelehnt; anschließend Test-Factories ausschließlich im Test injiziert, private Produktionsgrenzen unverändert. 23/23 Start-/Betriebs-/Hardening-/Watchdog-/Mac-Launcher-Skripttests nach Korrektur erfolgreich (Linux, keine native macOS-Abnahme).
- 1/1 P07-Integrationsprüfung: echter Besuch, freiwillige Kandidatur, Bewohnerstimme, Verweigerung einer externen Stimme und SQLite-Wiederaufnahme. Kein Beweis einer autonomen vollständigen Aufnahme.
- 438 Produktionsdateien ohne Modulgrenzverletzung; 0 statische Runtime-Importzyklen. 155 unveränderte Runtime-Build-Fingerabdrücke (kein neuer TypeScript-Build ausgeführt).
- 240 Simulationsminuten Standardprofil ALPHA_HOME_V1, Seed 17, 1737 Journalereignisse, 17/17 identische Messpunkte, identischer Zustandshash und erfolgreicher Kaltstart. `RC15_OFFLINE_4H.json` unterscheidet sich von RC14 nur in `wallSeconds`.
- 3/3 Packer-Tests. Der Packer prüft 9 statische Release-Gates und die Dateihashes.
- Nicht abgenommen: vollständige autonome Neuaufnahme über mehrere Tage, vollständige Gesamtsuite, frischer 48h-Freilauf, Langlauf Grünflächen, längere Werkstatt-Praxis-V4, TypeScript 5.9.3, native Geräteprüfung, Live-LLM. Kein Beweis langfristiger Versorgung/Liveness allein durch den 4h-Vergleich.

## Nächste Reihenfolge

1. `planResidentGoalPilot`-Kontext, allgemeine Host-Hilfs-/Rückrufpfade, Körperpflege, Bewegung und Mind-Intentionen sowie Systemkontrollen prüfen. Explizite Zuständigkeit/zulässige Rechte dokumentieren; keine neuen Ports allein für eine kosmetische Zählung.
2. Historische Direktstarts und Betriebsarchitektur konsolidieren; Freeze-Review.
3. Abschließende Gesamtsuite, frischer 48h-Freilauf und praktische Abnahme.
