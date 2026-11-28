# AI Living World · Vom externen Besuch zum ersten Einzug

**Planungsstand vor dem ersten Besuchs-Vertikalschnitt.** Die nachfolgende Architekturplanung beschreibt den Ausgangszustand. **Aktuell** sind Einladung, physischer Hofbesuch und Abreise in demselben WorldStore implementiert und im kontrollierten SQLite-End-to-End-Test geprüft; Gäste-Antwort, selbstbestimmtes Treffen und Einzug fehlen weiterhin. Siehe [aktuellen Implementierungsnachweis](ERSTER_EXTERNE_BESUCH_2026-11-20.md).

## Tatsächlich vorhandene Grundlagen

- Eine persistente Welt mit kanonischem SQLite-Journal, Personen-Ports und geprüfter Navigation.
- Sechs residente Personen mit privaten Zimmern, endlicher Versorgung, Haushaltskasse und persönlichen Guthaben.
- Ein freier Wohnraum im P07-Layout und eine bestehende Kapazitätsprojektion für Wasser, Mahlzeiten, Sanitärversorgung und Einkommen.
- Lokale Begegnungen und persönliche Erfahrungen **zwischen vorhandenen Bewohnern**; Händlerantworten sind bislang externe Angebote, keine physisch anwesenden Händler.
- `HIRE_OFFICE_NPC` aus `domain-recruitment.ts` ist **nur für die Bürowelt** freigegeben. Es ist kein zulässiger Shortcut für einen Besuch oder Einzug in P07.

## Neues Gate im Read-Model (umgesetzt)

`settlementCapacity.oneMoreResident.admissionPath` trennt `supplyStatus` (`UNKNOWN`, `MEASURING`, `BLOCKED`, `EVIDENCED`) von `status: NOT_IMPLEMENTED`. Auch bei `EVIDENCED` bleibt `admissionSupported: false`. Ein nachvollziehbarer Status im Dashboard verhindert, dass ein freies Bett oder ein Versorgungsnachweis als Einzug ausgegeben wird.

## Notwendige echte Kette (noch offen)

1. **Außenkontakt mit Herkunft:** Eine bereits belegte Person außerhalb des Haushalts ist ein wiederauffindbarer Kontakt – kein UI-Zufallscharakter oder automatischer Händler-Spawn. Erhält nur minimal notwendige Rechte.
2. **Besuchsabsicht, Einladung, Antwort:** Persönliche Präferenzen und Beziehungen begründen die Entscheidung. Einladung und Einwilligung sind kanonische, idempotente Aktionen; Ablehnung ist vollwertiges Ergebnis.
3. **Physischer Besuch:** Ein tatsächlich existierender, erreichbarer Eingang und ein Platz im Haus. Die Person wird nur als *Besucher* gezeigt; Ankunft, Aufenthaltsende und Abreise benötigen ein geprüftes Weltjournal-Ereignis.
4. **Gemeinsame Aufnahmeentscheidung:** Aufnahme und Wohnrecht nur bei positiver Entscheidung der Person UND des Haushalts sowie freiem, nicht reserviertem Wohnplatz und belegter Versorgung. Knappheit blockiert; kein verstecktes Auffüllen von Vorräten.
5. **Atomarer Statuswechsel:** Nach erfolgter Freigabe ein einziges validiertes Welt-Ereignisbündel für `people`, Scheduler, Position, Versorgung, Bedürfnisse, Eigentums-/Wohnrechte, Persönlichkeit, Gedächtnis und verfügbare Aktionen. Keine zweite Personen- oder Weltdatei.
6. **Mehrtagestest + Restart:** Der neu aufgenommene Bewohner muss eigenständig essen, schlafen, navigieren und Tätigkeiten ausüben, auch nach SQLite-Kaltstart und vollständigem Replay. Abreise, Ablehnung und ausgebuchtes Bett sind Negativfälle.

## Reihenfolge für die Implementierung

Zuerst ein kleines typisiertes **Besuchs-/Einwilligungsprotokoll mit Journalereignissen** und einer Person außerhalb des Haushalts, aber ohne Residentenrechte. Danach echte Ankunft und Besuchsende, dann atomare Aufnahme und erst danach die zweite Immobilie. Das verhindert, dass die allgemeine Simulationslogik voreilig auf jeden Besucher als siebten Bewohner ausgeweitet wird.

## Performancebefund dieses Schritts

Der P07-Profilinglauf zeigt den Hauptrechenaufwand nicht im einzelnen Marktkauf, sondern in wiederholter Zustands- und statischer Layoutvalidierung sowie Navigation. Die neue Frame-Projektion und der unveränderte Weltstore-Readcache reduzieren wiederholte CPU-Arbeit **ohne** das Prüfen der persistenten JSON-Zeile zu umgehen. Nicht reduziert wurden Integritätsprüfung beim erstmaligen Öffnen alter Spielstände, Navmesh-Suche und die vollständig validierten Domänenübergänge. Eine größere Änderung dort benötigt Replay- und Manipulations-Gegenproben.

## Abnahme der noch offenen Funktionsmeilensteine

- **Markt:** `MarketSaleCompletedV1` aus einem freiwilligen Alltag, mit Geld-/Inventarbilanz und identischem SQLite-Replay.
- **Besuch:** nicht bloß eine Einladung; mindestens ein selbstbestimmter, physisch bestätigter Besuch plus mögliche begründete Ablehnung.
- **Einzug:** siebte Person nach freiem Zimmer, Zustimmung und Versorgung, ohne zweite Welt; über mehrere Tage autonom und replayfähig.
- **Nachbarschaft:** zwei Haushalte, realer Weg und Dienstnutzung zwischen Grundstücken, gemeinsames Journal.

**Keiner der vier Funktionsmeilensteine wird durch diesen Performance-/Readiness-Release als erfüllt behauptet.**
