# Autonome Stadt – V5: Freier Bauzyklus auf registriertem Stadtgrundstück

Stand: 21. November 2026. **Ein Simulationslauf ist nicht dasselbe wie ein API-gestützter Agentenlauf.** Dieses Prüfziel ist absichtlich vollständig offline. Die normale Sandbox entscheidet mit dem vorhandenen Bewohner- und Gemeinschaftsregelwerk; keine LLM-Anfrage, kein Test-Client-Votum, kein manuell gewählter Arbeiter und kein vom Test eingereichter Bauantrag.

## Ausgangslage und Fund

V4 besaß zwei getrennt belegte Bausteine: eine selbstständig aus einem Bedarf abgeleitete *Bauinitiative* auf Stadtgrundstücken sowie einen *kontrolliert angestoßenen* vollständigen Bau inklusive Lieferungen und SQLite-Neustart. Die ununterbrochene autonome Gesamtkette war ausdrücklich nicht belegt.

Ein beobachtender Freilauf von V4 mit `autoDevelopment: true` zeigte: Die Bewohner beantragen einen Materialkontakt, stimmen ab, suchen nach einer abgelehnten ersten Anfrage erneut, akzeptieren ein bestätigtes Angebot, stellen auf dem neuen Stadtgrundstück einen Bauantrag, stimmen einstimmig zu, bestellen und erhalten Material. Danach bleibt der Bau auf `MATERIALS_READY` stehen (im zuvor ausgeführten V4-Freilauf auch nach 2.100 weiteren Simulationsminuten). Der Ort ist mit rund 70 bis über 100 Wegkacheln vom Wohnbereich erreichbar, aber der freiwillige Bauentscheid bestraft *jeden* Zehnerweg linear mit einem ganzen Motivationspunkt. Auf einer neuen Stadtkante können deshalb auch engagierte Bewohner die Mindestbewertung kaum erreichen.

## Änderung (klein, lokal, kein neuer Simulationskern)

`simulation/sandbox-web/settlement-decisions.mjs` verwendet `rankConstructionVolunteers` zur Bewertung **bereits durch den kanonischen Bau- und Wegfindungskern angebotener** Freiwilligenmöglichkeiten. Unbekannte/ungültige `steps` werden nicht zu einem kostenlosen Nullweg. Entfernung bleibt eine Kostenkomponente, wird aber jetzt mit `min(4, steps/30)` auf vier Bewertungspunkte begrenzt. Initiative, Beharrlichkeit und belegte Berufserfahrung gewichten das Interesse weiterhin. Erst ab einem Schwellwert von fünf Punkten wird die gültige `CONSTRUCTION_VOLUNTEER`-Aktion über `world.npc(actor).submit(...)` ausgeführt.

Wichtig: Diese Änderung **erzeugt weder Routen noch Rechte**. Pflege, laufende Aufgaben, Belegung, Arbeiterbindung, Grundstück, Liefer- und Arbeitsschutz werden wie vorher im bestehenden Domänenkern geprüft. Sie setzt keinen Bewohner auf eine Baustelle und schreibt keine Arbeit ohne Position, Zeit und Aktion gut.

## Beobachteter freier Lauf nach der Korrektur

- Testwelt P07, initial `simMinute=480`, Startbestand 60.000 Cent, `seed=17`, `autoDevelopment=true`; bewusstes einmaliges Erschließen und Vermessen des neuen Südviertels (`extension-south-80-45`) als Setup.
- Erste vorgeschlagene Baustoffsuche wird demokratisch genehmigt, aber der Anbieter lehnt ab; das Regelwerk versucht erneut.
- Der zweite Kontakt liefert ein bestätigtes, begrenztes Angebot. Bewohnerin Mia bringt den Bauvorschlag selbst ein; alle sechs Bewohner stimmen freiwillig mit Ja.
- Der freigegebene Auftrag bestellt Material, Lieferung kommt tatsächlich an. Der Bau wird auf dem registrierten Grundstück ausgeführt. Mia übernimmt die Baustelle und sammelt 180 tatsächlich bestätigte Arbeitsminuten.
- Der freie Probelauf erreicht `COMPLETED` bei `simMinute=1126`, also nach **646 neu simulierten Minuten**. Bis zur Fertigstellung wurden keine Baubefehle, Stimmabgaben oder Arbeiterzuweisungen von außen abgesetzt.
- Die probeweise ausgeführte Laufdatei lag nur außerhalb des Projektarchivs unter `/tmp/alw_free_run.mjs` und ist kein Bestandteil des Releases. Der dauerhaft integrierte, strenger geprüfte Test ist `city-autonomy.freerun.integration.test.mjs`.

## Dauerhafte Regressionen

- **Schnelltest** `test:city-construction:volunteers`: lange erreichbare Wege bleiben möglich; unerreichbare Wege und niedrige Bereitschaft bleiben abgelehnt; Erfahrung wirkt deterministisch. Keine Änderungen an WorldStore, Autorisierung oder SQLite.
- **Schwerer End-to-End-Test** `test:city-autonomy:freerun`: beobachtet einen kompletten ungeführten Ablauf von Bedarf bis Bauabschluss auf einem Stadtgrundstück. Prüft Lieferangebot, einstimmige Zustimmung, Materiallieferung, echte Arbeitszeit, Kosten, kanonische Gebäudestruktur und abgeleitete Stadtübersicht. Schließt anschließend den Weltprozess und öffnet den bestehenden Spielstand mit signiertem Checkpoint erneut. Dieser Test gehört bewusst zur `full`-Suite und wird wegen seiner Dauer nicht als Schnelltest ausgegeben.
- Der bisherige kontrollierte Stadtbau-Abnahmetest sowie die älteren Stadtteil-, Bau-, Replay- und Architekturprüfungen bleiben bestehen.

## Noch nicht geleistet

- Die Erschließung und Vermessung des neuen Stadtteils wurden im Test **explizit vorbereitet**. Selbstständige Entscheidungen über neue Stadtgrenzen, Straßen und Genehmigungen sind noch nicht nachgewiesen.
- Das System kann nicht beliebig über 128×128 Kacheln wachsen; die gegenwärtige Weltkarte bleibt nach Osten und Süden begrenzt.
- Stadtmöbel, Ziergärten, Bäume und Fassadengestaltung als von Bewohnern gewählte, finanzierte und real ausgeführte Verschönerungsprojekte sind noch nicht implementiert.
- Ein LLM-/Provider-Live-Test, mehrere unabhängige Seeds und eine dauerhaft bewährte Stadtentwicklung über Wochen sind nicht durch diesen einen Freilauf belegt.

**Nächste technische Priorität:** Städtebauliche Vorschläge nicht auf ein bereits vorbereitetes Grundstück beschränken, sondern öffentliche Raumbedarfe als eigene, genehmigungspflichtige Bau- und Verschönerungsaufträge durch das bestehende Weltjournal, die Ressourcen und die Bauarbeit tragen. Erst danach die Kartenerweiterung von Bewohnern selbst zur Abstimmung bringen. Keine Abkürzung über den visuellen Asset-Generator.
