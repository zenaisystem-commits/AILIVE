# AI Living World – P2c / Teil 1: erneuerbares externes Marktangebot

**Stand: 20.11.2026** · Basis: `AI_Living_World_P2b_Abschluss_2026-11-20.zip`. Dies ist eine **abgegrenzte erste Umsetzung**, kein Beleg für dauerhaftes Überleben oder bereits autonome gesellschaftliche Problemlösung.

## Nach Codeinspektion tatsächlich vorhandene Ausgangslage

- Der bisherige Haushaltsmarkt enthält je 96 Brot- und Apfeleinheiten. Der Haushalt kann über NPC-Aktionen bezahlte Bestellungen auslösen; Geld wird reserviert und erst nach 90 Simulationsminuten bei der bestätigten Lieferung als ausgegeben verbucht.
- Die Lieferung ergänzt ausschließlich das externe Lebensmitteldepot. Die Küche erhält Portionen nur durch die vorhandene reale Transportkette `ASSIGN -> PICKUP -> DEPOSIT`, Essen nur durch die bestehenden Eigentums-/Konsumaktionen.
- Die Arbeitsangebote (sechs Aufträge à 24 EUR) sind im gelieferten P2b-Stand endlich. Neue, wiederkehrende Erwerbsmöglichkeiten sind **hier noch nicht umgesetzt**.

## Implementiert

1. **Externe Angebotsregeneration:** `HOUSEHOLD_MARKET_SUPPLY` ist ausschließlich ein autorisiertes WorldStore-/Host-Kommando; `HouseholdMarketSuppliedV1` wird journalisiert, validiert und deterministisch wieder abgespielt. Der Host bietet höchstens einen Produktionsschritt je 1.440 Simulationsminuten an, sofern Lagerkapazität im Außenmarkt frei ist.
2. Pro Schritt höchstens **12 Brote und 12 Äpfel**; das jeweilige externe Marktangebot inklusive Reservierungen übersteigt nie 96 Einheiten. Der neue optionale `marketProduction`-Nachweis bilanziert die aufsummierte externe Nachproduktion. Bereits vorhandene Weltzustände/Journale behalten ihren alten Anfangszustand: **keine Bestandsmigration** und keine rückwirkende Änderung von `HouseholdOpenedV1`.
3. **Keine kostenlose Versorgung:** Nachproduktion erhöht nur das externe Marktsortiment, weder den Kühlschrank noch das Depot. Der bestehende NPC-Kauf kostet weiterhin **2,25 EUR pro Brot**, **1,20 EUR pro Apfel** und braucht nach wie vor **90 Minuten Lieferzeit** sowie physischen Transport in die Küche. Geld-/Liefer- und Lagerbilanzen bleiben verbindlich.
4. **Verdienst-/Ausgabenlimit korrigiert:** Die Haushaltsvalidierung akzeptiert Ausgaben/Reservierungen bis zum tatsächlich im Weltzustand dokumentierten Startkapital **plus verdienten Beträgen**, statt den Gesamtumsatz künstlich auf 600 EUR zu deckeln. Es wird kein Einkommen erzeugt.
5. **Versorgungsprüfskript korrigiert:** `simulation/scripts/food-supply-audit.mjs` berücksichtigt nun reale Haushaltslieferungen in der Außendepotbilanz und zeigt Marktproduktion/Geldzustand an. Die bisherige Prüfung meldete bei einem nachweislich gelieferten Paket zu Unrecht einen Bilanzfehler.

Die externe Produktion ist **ein explizit vereinfachtes, außerhalb der sichtbaren Spielwelt angenommenes Angebot**. Es gibt dort noch keine eigenen Arbeiter, Betriebskosten oder simulierte Lieferantenbiografien. Die Kosten für den Haushalt und die Lieferkette sind aber tatsächlich im kanonischen Zustand belegt. Dieses Modell soll den bestehenden Prototyp versorgbar halten, ohne einen Händler-NPC oder eine fremde zweite Welt vorzutäuschen.

## Durchgeführte minimale Nachweise

- `node --test --test-concurrency=1 simulation/sandbox-web/market-renewal.test.mjs simulation/sandbox-web/household-procurement.test.mjs` → **6/6 erfolgreich**. Darunter Begrenzung und Ablehnung doppelter Marktproduktion, realer Buchungsweg Einkauf → bezahlte Anlieferung → externe Wiederauffüllung, SQLite-Cold-Reopen/`verify`, Vorwärtskompatibilität des bisherigen Einkaufs und Haushaltsumsätze oberhalb des Startkapitals bei gegebenem Erwerbskonto.
- `npm run build` (im Ordner `simulation`), `node tools/check-runtime-build.mjs` → **106 Module OK**, `simulation/scripts/verify-boundary.mjs` und `verify-current-world.mjs` erfolgreich.
- **Begrenzte Messung am normalen Host**: `ALW_FOOD_HOURS=2 node simulation/scripts/food-supply-audit.mjs` mit Seed 17 und Host-Minutensteuerung bis Simulationsminute 600: **3 Brote gegessen**, **12 Äpfel nach bezahlter Lieferung am Depot eingetroffen** (noch **keine** Depot→Küche-Transportbelege). Haushaltsumsatz 14,40 EUR, verfügbares Guthaben 558,60 EUR, eine weitere Bestellung reserviert. **Beide Ressourcenbilanzen `true`**, `world.verify()` meldet Version/Ereignisse jeweils 867. Dieser Lauf endet vor dem ersten täglichen Nachproduktionsfenster – dessen positiver Beleg stammt aus dem gezielten SQLite-Fachtest, **nicht** aus einem autonom abgelaufenen Tag.
- Keine kompletten Projekttests, keine 72h-Multiseedläufe, keine Providerkostenversuche, keine Nutzer-Datenbank verändert.

## Offene fachliche P2c-Schritte (in dieser Reihenfolge)

1. **Depot→Küche im Engpass vollständig nachweisen:** Gerade die zweistündige Stichprobe lieferte einen aufschlussreichen Befund: 12 Äpfel liegen am Depot, aber keine einzige Transportquittung. Als Nächstes den vorhandenen Aufgaben-/Routenablauf unter kontrolliertem Hunger testen, Ursache ggf. gezielt korrigieren. Nicht über eine zweite Lebensmittelquelle kaschieren.
2. **Bedarf/Optionen gemeinsam bewerten:** Prognose aus tatsächlichem Verbrauch und erreichbaren Vorräten, statt zwei isolierte feste 52er-Nachbestellpunkte. Gartenproduktion, Beschaffung, Tragfähigkeit und individuelle Grundbedürfnisse konkurrieren anhand derselben Evidenz.
3. **Echtes wiederkehrendes Einkommen:** Erst bestehende Arbeitsabwicklung inkl. bestätigter 25 Arbeitsminuten nutzen; dann begrenzte, zeitlich erneuerbare Aufträge mit nachweisbarer Gegenleistung modellieren. Ohne Einkommen bleiben Einkäufe endlich.
4. **Haushalts-Historiengrenze:** Nach 512 Buchungseinträgen stoppt die aktuelle Bestellhistorie. Erst bei anstehendem echten Langlauf ein verlustfreies und replay-fähiges Haushaltsarchiv einführen.
5. **Erst danach 24h/72h und P3:** Eine autonome Knappheit→Erkennung→Optionen→Beschaffung→Transport→Essen- und Arbeits-/Finanzschleife im normalen Host messen; erst dann längere Mehrseedläufe. P3 muss Bewohnerentscheidungen öffnen, nicht Schwellenwerte nur mit Rollenspieltext dekorieren.

**Start/Tests:** siehe `README.md`; die bestehende Weltdatei darf nicht ersetzt oder zurückgesetzt werden. Der P2c-Stand wird in dieselbe Anwendung geladen; neue Market-Events erscheinen nur durch spätere reguläre Host-Minutenläufe und gelten erst nach ihrer kanonischen Bestätigung.
