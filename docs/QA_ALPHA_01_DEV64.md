# DEV64 – Physical Objects / QA

Basis: veröffentlichtes DEV63-Archiv. Keine neuen Katalogprodukte. Die 48 Mehrkachelmöbel erhalten für neu erzeugte Alpha-Welten eine physische Stellfläche in privaten Räumen. Bestehende Welten behalten ihre im Seed gespeicherten Regeln; der Flag furnishingPhysics=1 ist Bestandteil der Weltidentität. Kleine Dekorationsobjekte bleiben begehbar. Größere Gemeinschaftsflächen sind in diesem Modus bewusst noch nicht zur Einrichtung freigegeben.

## Implementierung
- Reservierung der gesamten Fläche bei Bestellung; Kollisionsänderung erst bei bestätigter Platzierung im kanonischen localSpace.config.blocked, über bestehende Journalereignisse.
- Erhalt vorher erreichbarer freier Raumkacheln und mindestens eines Zugangs zu anderen großen Möbeln; Türen, Bewohnerpositionen und aktuelle Ziele schützen. Platzierung vom erreichbaren Nachbarplatz; Umstellung von gemeinsam erreichbarem Zugang und atomarer Austausch der blockierten Zellen.
- Weltprojektion, Wegvorschau und Dashboard verwenden die kanonischen Hindernisse bzw. angebotene Zugangskacheln. Aufbauanimation erkennt bestätigte benachbarte Position.
- Keine separate Physikengine oder neue persistente Kollisionsdatenbank.

## Tatsächlich ausgeführt
- TypeScript-Build und Runtime-Fingerprint: bestanden, 127 Module.
- Gezielte Regression: 32/32 (Furnishings, Navigation, Weltidentität, Animationen), 39.4 s; nach letzter Animationskorrektur zugehörige Suite separat 7/7. Dashboard JS Syntaxprüfung bestanden.
- Echter Alpha-Launcher-Test: 1/1, 17.1 s, inklusive Prozessabbruch, Neustart, Sicherung/Wiederherstellung.
- Architektur: 347 Produktionsdateien, 29 erlaubte Abhängigkeitskanten, keine Grenzverletzungen.
- Grenzdiagnose: 8 Prüfungen, 4 CONFIRMED, 4 LIMIT; Doppelbett-Zielweg nach Aufstellung nicht erreichbar. JSON separat.
- Kontrollierter SQLite-Integrationslauf: zwei tatsächlich abgerechnete Arbeitsaufträge, 1600 Cent persönliches Guthaben, Kauf eines loft-full-coffee für 900 Cent, Lieferung, Abholung, Platzierung bei Minute 1082. Journalversion 897, identischer Hash und Kollisionszustand nach kaltem Wiederöffnen. Versuch, in die Stellfläche zu laufen, abgelehnt. Skript simulation/scripts/verify-furnishing-physics.mjs. JSON separat.

## Einschränkungen / Entscheidungen
Der Integrationslauf ist eine gezielt gesteuerte Testwelt ohne konkurrierende Sozialtermine/Ruheplanung, kein autonomer Langzeitlauf. Frühere Testversuche scheiterten an konkurrierenden Bedürfnissen bzw. der erwarteten Fehlermeldung; das finale Skript nutzt einen tatsächlich bestätigten Brotverzehr vor dem Möbeltransport und korrigierte die Assertion. Es wurden keine Produktionsdaten verändert. Kein echter KI-Provider. Keine vollständige Quick/FULL-Suite, kein Live-Browser- oder Mac-Test. Kein Nachweis beliebiger Gebäudegeometrien oder großer Populationen. Physische Reservierungen sind konservativ, auch noch nicht gelieferte Möbel werden bei der Platzierungsprüfung berücksichtigt. Rotation, Möbelbenutzung, Nutzungsreservierungen, Gemeinschaftsräume und beliebige neue Gebäude bleiben offen. Im Dashboard kann ein inzwischen belegter Zugang einen erneuten Versuch erfordern. Zusätzlicher Aufwand für Erreichbarkeitsprüfung noch nicht unter Langzeitlast gemessen.

## Reproduzierbare nächste Grenzen
Gekaufte Möbel haben noch keine aktiven Nutzungsfunktionen; Gartenarbeit nutzt eine globale Arbeitszuweisung; Saatgut ist ein gemeinsamer Bestand; Kochen und Verzehr sind atomar. DEV65: allgemeiner Nutzungsvertrag mit Zugang, Berechtigung, exklusiver Reservierung und bestätigtem Arbeitsfortschritt. Erst danach weitere Produktmechaniken ausbauen.
