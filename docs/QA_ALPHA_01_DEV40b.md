# DEV40b – Experimentkatalog und Projekt-Cleanup

## Umsetzung
- Fester, erweiterbarer Katalog in `architecture/research-experiments.json`. Drei vertrauenswürdige Versuche: Wiederholung, Neustart, Lieferverzögerung. Studio liefert Katalog und lokale Schlüsselwortempfehlungen aus der aktuellen Auftragsrevision. Bei Gleichstand oder fehlenden Treffern keine Empfehlung. Keine autonomen Starts, keine externen Anfragen.
- Neuer A/B-Versuch: Nur in Wegwerfkopie B wird eine noch nicht fällige, bereits bestehende Bestellung mit dem kanonischen `HOUSEHOLD_DELAY_DELIVERY`-Vertrag einmalig um 60 Weltminuten verzögert. Vor dem Eingriff müssen Stichproben und Bestelldaten beider Zweige übereinstimmen. Bereits verzögerte oder fehlende Bestellungen sind nicht anwendbar; Unterschiede vor der Intervention verhindern den Eingriff. Keine direkte SQL-Manipulation.
- Zusätzliche Stichproben: soziale Bedürfnisse, Aktivität, Aufgabe und Bestell-/Lieferstatus. Historische Lab-Berichte bleiben lesbar. Das Studio kennzeichnet, ob die Intervention tatsächlich durchgeführt wurde. Unterschiedliche Journalversionen allein sind keine verhaltensbezogene Wirkung.
- Originalwelt bleibt geschützt durch Betriebssperre, Kopien und Prüfsummen. Nur abgeschlossene Originalwelt; maximal zehn Weltminuten je Testwelt, 64 MiB Quelldatenbank, 120 s Worker, 100 Berichte. Dateibasierte Prozessisolation, kein OS-Sandbox-Container.
- Aktuelle Einstiegstexte und Projektstatus korrigiert. 102 historische Dateien (681.946 Byte unkomprimiert) ohne wörtliche Dateinamenreferenz in Text-/Quellbestand aus dem aktiven Projekt ausgelagert; vollständiges separates Archiv mit SHA-256 und Originalpfaden. Siehe `HISTORICAL_ARCHIVE_INDEX.md`. Dynamische Referenzen nicht vollständig ausschließbar. Alle referenzierten Belege, Assets, Kompatibilitätsmodule und Tests erhalten.

## Reale Versuche
Frische Alpha-Testwelt mit sechs Bewohnern, kanonische Bestellung `household-order-37` (12 Äpfel, angelegt Minute 481). Bei Minute 482 Intervention in B. Fälligkeit A: 571, B: 631. Beide Zweige bis Minute 486; A Journalversion 88, B 89. Lebensmittel 8, Wasser 140 in beiden; gemessene Bewohnerzustände identisch. Originaldateien SHA-256 unverändert. Der Zeitraum endet vor beiden Lieferterminen: kein Nachweis über die späteren Folgen der Lieferverzögerung. Gegenprobe: bereits verzögerter Auftrag bleibt unverändert, Status `not-applicable`. A/A und Neustart ebenfalls getestet.

## QA
- 99/99 gezielte Studio-, Release-Manager- und Patch-Verifier-Tests bestanden (`node --test tools/studio/*.test.mjs tools/alpha-release-manager.test.mjs tools/developer-agent/alpha-patch-verifier.test.mjs`).
- Projektvertrag, Architektur (335 Produktionsdateien, 29 erlaubte Abhängigkeitskanten) und Runtime-Fingerprint (127 Module) bestanden.
- Vergleich der 979 Dateien in simulation/src, dist, adapters, sandbox-web, mind, memory, render, dashboard, web-preview mit dem DEV40-Archiv: keine Änderungen.
- Archivintegrität der ausgelagerten Rohdaten per SHA-256 geprüft.

## Offene Grenzen
Keine vollständige Quick-/Full-Suite, visuelle Browser-Abnahme, echte Provider-, Docker- oder Langzeitprüfung. Schlüsselwortempfehlungen sind heuristisch, keine freie Versuchsplanung. Soziale und persönlichkeitsbezogene Interventionen fehlen. Katalog-Erweiterung erfordert vertrauenswürdigen Worker-Code und Tests; kein frei ausführbarer Agentencode. Mehrtägige Wirkung von Lieferverzögerungen ist noch offen. Private Daten werden nicht migriert oder gelöscht. Historische Dokumente außerhalb der aktuellen Einstiege können alte Angaben enthalten.
