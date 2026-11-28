# DEV68f3b – Adaptive Action Planning: Transport und Auftragsstabilität

Ergänzung zur bestehenden Action-&-Reaction-Roadmap (DEV68f3a). Diese Stufe implementiert einen begrenzten Pilot für Lebensmitteltransporte, keine vollständige GOAP-Engine. Bestehende Domänenverträge, Journale und Eigentum bleiben unverändert.

## Implementiert
- Alpha: Lebensmittelversorgung nach unmittelbaren Bedürfnissen, vor neuen freiwilligen Aufträgen; bestehende Aufgaben, Pflege, Werkstatt, Wartung, Möbelnutzung und Kochsitzungen werden respektiert. Keine feste Zuständigkeit oder neue Warteschlange.
- Auswahl real erreichbarer Interaktionsplätze in Zielkontext und Reichweite des kanonischen Befehls. Reservierte Ziele, fremde Privaträume und gesperrte Bäder berücksichtigen; bei geschlossener zugänglicher Tür nächster gültiger Schritt statt unerreichbares Endziel. Der Domain-Befehl entscheidet endgültig.
- Nach freigegebener erfolgloser Abholung wird für 45 Minuten ein anderer erreichbarer freiwilliger Bewohner bevorzugt, sofern verfügbar. Kein dauerhafter Ausschluss. Abholfrist weiterhin 120 Minuten; transportierte Ware bleibt gebunden, wird nicht durch Ablauf freigegeben.
- Wege zu benachbarten Depotplätzen gelten in Alpha als Aufgabenwege und dürfen für tatsächlich erreichbare Nahrung/Pflege unterbrochen werden. Kein Hungerabbruch, wenn keine Mahlzeit erreichbar ist. Zwischenziele vor Türen sind noch nicht allgemein als Aufgabenwege markiert.
- Freilaufdiagnose erfasst aktive Transporte, jüngste belegte Transportereignisse sowie Depotbestand und gelieferte Menge. Keine zusätzliche persistente Struktur und keine behauptete subjektive Wahrnehmung.

## Folgende Brücken
1. Transportkapazität: aus bestätigten Abhol-/Ablieferzeiten tatsächliche Lieferleistung und Nachfrage pro Tag berechnen. Bei Unterdeckung Alternativen anbieten: früherer Transportbeginn, nahe Pufferlager, höhere physische Tragfähigkeit durch Korb/Wagen, weitere Transportaufträge. Jede Variante braucht Kosten, Platz, Eigentum, echte Route, reservierte Fracht und eindeutige Bilanz. Der bestehende Grenzwert 3 Einheiten je Sorte, maximal 4 Einheiten je Abholung und ein globaler Lebensmitteltransport begrenzen den Durchsatz. Änderungen daran sind ein versionierter Domain-Schritt, keine reine UI-Anpassung.
2. Allgemeine Auftragsstabilität: aus kanonischen Zuständen/Quittungen Phase, Alter, letzter Fortschritt, aktuelle Blockade und verfügbare Ausweichhandlungen ableiten. Zwischenziel-Provenienz (Auftrag/Bedarf, Zieltyp) im vorhandenen Bewegungs-/Intent-Vertrag verankern, wenn nötig versionieren. Bei wiederholtem Misserfolg und unverändertem Kontext begrenzt neu bewerten; kein globales Zwangsverhalten. Bei unterbrochener Arbeit unterscheiden, ob Material schon gebunden, abgeholt oder verarbeitet wurde. Nur autorisierte Freigabe/Übergabe.
3. Garten: bestehende Recovery- und Lease-Mechanik anhand freier Läufe analysieren. Prüfen, ob Pflege, Essenswege, Werkzeugbeschaffung oder konkurrierende Ziele den Fortschritt verhindern. Nicht einfach sämtliche Aufgabenprioritäten erhöhen.
4. Vitalphysiologie (DEV68f3c): kanonische Leistungsfähigkeit aus Hunger, Energie und Dauer der Belastung; kumulierter Mangel mit langsamer Regeneration statt reinem Status. Notfallhandlungen dürfen nicht grundsätzlich durch den Mangel selbst blockiert sein. Erst Durchsatz und Versorgung messen; künstliche Rettungsressourcen vermeiden. Versionierte Events, Replay, Schwellen/Hysterese, Abbruch mit Materialerhalt, Belastungstests. Keine irreversible Todesmechanik vor belastbarer Hilfe- und Versorgungsabnahme.
5. Finanzen und Sozialverhalten: Zeit, Kosten, Nutzen und Verpflichtungen in die Bewertung integrieren. Erfolg/Misserfolg aus tatsächlichen Ergebnissen, nicht aus bloßer Wahl, lernen. Eigene bzw. zugängliche Konten und Beobachtungen statt Allwissen. Langfristig individuell unterschiedliche Reserven und Prioritäten.

## Abnahmekriterien
- Kein doppelter Transport oder Ressourcenverlust; kein Einkauf bei ausreichend erreichbarem Bestand; reale Abholung und Einlagerung, gleiche Welt nach Neustart.
- Alternative Interaktionsplätze respektieren Zugangsrechte und Belegung; dringende Bedürfnisse unterbrechen nur dann, wenn ihre Befriedigung machbar ist.
- Messen: Wartezeit bis Aufgabenübernahme, Abhol-/Lieferdauer, Durchsatz pro Tag, ausgefallene Versuche, verfügbare Kühlschrankreichweite und tatsächliche unversorgte Personenminuten; mehrere Seeds und 24h/72h erst nach kurzen Regressionsläufen. Ein erfolgreicher Transport beweist keine dauerhafte Versorgung.


## DEV68f3b2 – geprüfter Teilcheckpoint
Auftragsschutz für Garten/Versorgung in lokaler Freizeitplanung und sozialer Annäherung ist für neue Alpha-Seeds integriert; historische Regeln unverändert. Bestehende Routenhilfe bewertet nun optional kürzere autorisierte Türwege mit Aktionskosten/Hysterese. Inspector zeigt kanonische Aufgabenlage. Seed17/6h: beide Beete ausgesät, vier Brote weiterhin 166 Minuten. Keine Durchsatz-/Langzeitabnahme; Punkte 1 und 3 oben bleiben P1. Details, Testgrenzen und Startbefehle ausschließlich in [DEVELOPMENT_HANDOVER.md](../DEVELOPMENT_HANDOVER.md). Keine neue Architektur-Hauptkomponente erforderlich.
