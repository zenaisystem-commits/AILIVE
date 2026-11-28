# V6 – Öffentlicher Aufenthaltsbereich aus Bewohnerentscheidungen

## Ziel und Grenze

Erstes vertikales Teilstück autonomer Stadtverschönerung: Nach tatsächlicher Besiedlung eines vermessenen Stadtteils können Bewohner einen **offenen öffentlichen Sitzplatz mit Holzbänken** beantragen, darüber abstimmen, Bretter beschaffen, freiwillig zur Baustelle gehen und den Platz aus realen Arbeitsminuten fertigstellen. Kein frei erfundenes Parkwachstum, keine LLM-Pflicht und keine zweite Städtebau-Datenbank.

Der Sitzplatz ist **noch kein vollständiger Park**: Er erhält keine kostenlosen Bäume, Blumen, Straßen, Bürgersteige, Beleuchtung oder soziale Nutzungswirkung ohne entsprechende Domänenregeln. Weitere Dekorationsarten benötigen eigene Materialien, Arbeits-/Pflegeregeln und eine klare visuelle Identität.

## Technischer Ablauf

1. `citySurveys`: Nur `park`-Parzellen sind Kandidaten. Das Grundstück gehört bereits zu einem kanonisch vermessenen Stadtteil. `PUBLIC_SPACE`-Rezepte sind keine Wohnung oder Werkstatt.
2. `civicSeatingDistricts`: Mindestens ein wirklich fertiggestellter Bau auf einer vermessenen Bauparzelle desselben Stadtteils ist nötig; ein bereits vorhandener gemeinschaftlicher Sitzplatz verhindert eine zweite Bedarfsinitiative für denselben Stadtteil.
3. `constructionNeeds`: Ein messbarer Gemeinschaftsbedarf erscheint unter den übrigen, konkurrierenden Bedürfnissen. Das ist eine einfache Offline-Heuristik, **keine** freie künstlerische Idee aus einem LLM. Die generelle Stadtgestaltung ist weiterhin offen.
4. `settlement-decisions` nutzt den vorhandenen Vorschlags-, Abstimmungs- und Lieferantenprozess. Auch für öffentliche Flächen ist die Zustimmung der Gemeinschaft Pflicht; weder Vermessung noch Vorschlag alleine erlauben Baubeginn.
5. `domain-construction` verwaltet 8 Bretter, Preis, Lieferung und 120 reale Arbeitsminuten. Das Modell verwendet denselben Arbeitsunterbrechungs- und Nachholmechanismus wie die übrigen Projekte.
6. Der fertige Sitzplatz besitzt einen dauerhaft journalisierten Baukörper mit **wenigen tatsächlichen Bank-Hindernissen** und einer funktionalen gemeinschaftlichen Materialtruhe (`SHARED_STORAGE`). Er **erzeugt keine Tür** und belegt die Freifläche nicht mit unsichtbaren Außenwänden.
7. Der Canvas-Renderer zeichnet ausschließlich fertige Strukturen aus dem Weltmodell. Die Stadtatelier-Dekorationen bleiben von diesem Renderpfad getrennte Entwürfe. `projectCityRealization` leitet den Bauzustand aus den normalen Journalprojektionsdaten ab.

## Zulässige Behauptungen

- Der öffentliche Bauplan ist in die gleiche Bau- und Ressourcenpipeline integriert wie bestehende Gebäude.
- Keine Genehmigung, Lieferung oder Materialerzeugung durch Design-Generator.
- Reine Terrain-/Grundstücksvermessung löst **keinen** öffentlichen Bau automatisch aus.
- Mehrere Bedürfnisse konkurrieren um Arbeitskraft und Geld; ein Sitzplatz muss nicht im ersten Beobachtungsfenster entstehen.

## Offene Grenzen

- Die Erschließung selbst ist weiterhin nicht autonom; maximal 128×128 Kacheln in der aktiven Welt.
- Die Ästhetik ist vorerst eine vordefinierte, wiederverwendbare Bauart, **keine** frei erfundene Objektform oder LLM-gestaltete Fassade.
- Es gibt noch keine autonome Straßenerschließung, Grünpflanzen-Produktion, Platzpflege, Eigentumsübertragung oder Planungsgespräche über konkrete gestalterische Varianten.
- Weitere Seeds, mehrtägige Wirtschaftsauswirkungen und Kosten unter LLM-Einsatz sind nicht nachgewiesen.

## Tests

```bash
npm --prefix simulation run build
node tools/check-runtime-build.mjs
node tools/check-architecture.mjs
npm --prefix simulation run test:city-civic:contracts
npm --prefix simulation run test:city-civic:freerun
node tools/test-runner.mjs --profile quick
```

Die letzte Abnahme gilt nur für tatsächlich erfolgreich abgeschlossene Tests, nicht für ein Zeitlimit oder eine unvollständige TAP-Ausgabe.

**Ergebnis:** Zweimal reproduzierter autonomer Fertigstellungs- und Neustarttest bei Seed 17, nach Minute 3453; 294/294 Schnelltests und 38/38 Renderertests bestanden. Die zweite vollständige Wiederholung wurde nach den endgültigen Sicherheitskorrekturen ausgeführt. Siehe `QA_AUTONOME_STADT_V6_2026-11-21.md`.
