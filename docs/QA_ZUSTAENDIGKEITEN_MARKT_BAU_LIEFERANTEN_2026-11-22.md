# AI Living World – Qualitätsprüfung der operativen Port-Grenzen

Stand: 22. November 2026. Auslieferung baut auf dem letzten vollständigen Zuständigkeitsbaum-Projekt auf, ohne WorldStore-Datenmodell oder bestehende Spielstände zu migrieren.

## Umgesetzt

- `dispatchLocalMarket` erhält `marketPort` mit zweckgebundenen Markt- und Bewegungsaktionen.
- `dispatchConstruction` erhält `constructionPort` mit auf kanonische Projekt-IDs und zugewiesene Arbeiter begrenzten Operationen.
- `dispatchSupplierResponses` erhält `supplierPort` mit nur registrierten Lieferantensuchen.
- Alle reinen Projektionen werden vom WorldStore entkoppelt zurückgegeben; Konfiguration kann keine zusätzlichen Methoden einschalten.
- Static Checks und Negativtests sind in die reguläre Schnelltestsuite und Paketprüfung eingebaut.

## Gezielte Abnahme

- Port-Sicherheit und statische Verdrahtung: 9/9 Tests PASS (5 Runtime-, 4 Architekturgates).
- Gemeinsame gezielte Testgruppe mit bestehenden Markt- und Bau-Regeln: 30/30 PASS.
- Weltuhr: unterbrochener Simulationsschritt wird zurückgerollt und reproduzierbar wiederholt: PASS.
- Autonomer Vorschlag auf neuem Stadtgrundstück durch normalen Controller nach Wiederöffnung: PASS.
- Architekturcheck: 274 Produktionsquellen, keine gemeldeten Importgrenzen-Verletzungen.

## Nicht als abgeschlossen behaupten

- Vollständiger mehrtägiger Marktverkauf **über den neuen Port** einschließlich real aufgebautem Marktstand und Kaltstart.
- Durchgängiger autonomer Stadtbau vom ersten Vorschlag bis zur Fertigstellung **mit dieser finalen Fassung**.
- Langzeit-/Mehrseed-Abnahme und native macOS-Darstellung.
- Alle verbleibenden Dispatcher, alle API-Endpunkte und tatsächlich auf Stadtbezirke begrenzte Händlerlizenzen.

Die Freigabe für stärkere Versprechen erfordert separate End-to-End-Läufe. Dieser Stand ist ein überprüfbarer Architektur-Härtungsschritt; keine Aussage über allgemeine gesellschaftliche Emergenz.

## Ergänzte Abnahme mit der endgültigen aktiven Port-Verdrahtung

- `simulation/sandbox-web/city-construction.integration.test.mjs`: **1/1 PASS**, vollständige Materiallieferung, genehmigter Bau und realer Arbeitsnachweis auf einem registrierten Stadtgrundstück, veröffentlichte Struktur und kalter SQLite-Neustart inklusive Weltvergleich. Laufzeit ca. 97 Sekunden.
- Regulärer QUICK-Versuch: 23 vollständige Schritte und 187/187 darin gemeldete Prüfungen PASS. Anschließend **INTERRUPTED** im nächsten großen `controller-unit`-Block durch externes Signal; kein abgeschlossener Gesamt-Schnelllauf (Bericht unter `test-reports/`, nicht Bestandteil des Distributions-ZIP).
- `simulation/sandbox-web/house-clock.test.mjs`: **1/1 PASS**, einschließlich Rollback und Ergebnisgleichheit.
- `simulation/sandbox-web/city-autonomy.initiative.test.mjs`: **1/1 PASS** (Bewohneridee zu neuem Grundstück).
- `npm --prefix simulation run test:authority-scopes`: **9/9 PASS**, inklusive der statischen Prüfung.
- `npm --prefix simulation run build`: **PASS**; `tools/check-runtime-build.mjs`: **PASS** (125 Compiler-Module).

Diese Nachweise erlauben keine Behauptung, dass eine ungestörte mehrtägige freie Stadtentwicklung oder eine vollständige Ladenverkaufs-Kette mit den neuen Ports bereits abgenommen ist.
