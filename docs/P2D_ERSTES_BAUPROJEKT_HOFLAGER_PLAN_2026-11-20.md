# P2d – Erstes echtes Bauprojekt: gemeinschaftliches Hoflager

**Planungsbasis:** hochgeladenes `AI Living World.zip`, aktive Laufzeit-Topologie P06. 20.11.2026.
**Ziel:** Ein vollständiger, kleiner Bau-Vertikalschnitt im selben persistenten WorldStore. Kein neues Weltprofil, kein paralleler Bau-Simulator, keine automatische Stadt-Tech-Tree-Freischaltung.

## 1. Befund am tatsächlichen Projektstand

- `settlement-development.mjs` ist ein Read Model. Es zeigt `buildPermission: NONE` und `constructionLedger: NOT_IMPLEMENTED`.
- `market-projects.mjs` beschreibt bereits korrekt, dass eine Abstimmung noch keine Materialbestellung, Baugenehmigung oder Geometrieveröffentlichung ist.
- `domain-community-consent.ts` bietet ein journalisiertes einstimmiges Vorschlags-/Abstimmungsverfahren.
- `domain-supplier-directory.ts` hat bereits einen externen Baustofflieferanten mit einem nicht bindenden Angebot für bis zu 18 Bretter zu 1.200 Cent pro Stück, Antwort nach 45 Simulationsminuten und 720 Minuten Angebotsgültigkeit.
- `domain-household.ts` verwaltet das echte gemeinsame Geld. Die aktuelle Geldbilanz kennt Lebensmittel-Reservierungen und -Ausgaben sowie die Wasserinvestition, aber noch keine Projekt-Escrows.
- `domain-local-space.ts` verwaltet die kanonische begehbare Rastergeometrie und validiert Blockaden, Positionen, Ziele und Orientierungspunkte.
- `domain-property.ts` kennt Besitz und Lagerorte, aber seine Lager sind aktuell exakt an das Startprofil gebunden. Ein gebauter Schuppen muss deshalb einen validierten neuen Lagerort hinzufügen.
- `domain-world-geometry.ts` ist ein spezieller Office-Desk-Relokator und kein generischer Haus-Baukern. Ihn für den Hof umzudeuten wäre falsche Wiederverwendung.
- Das aktive Hauslayout ist P06. P07 ist im vorliegenden Archiv ein ausdrücklich nicht aktiver Entwurf und wird nicht stillschweigend aktiviert.

## 2. Recherche – übernommene Prinzipien, keine Fremdarchitektur

### Manyworld – Construction Rules

Das Repository trennt Vorschlag/Grundstücksrecht von verbindlichem Bau, legt Kosten, Kapazität und Dauer serverseitig fest, verwendet Projekt-Escrow, erlaubt idempotente Wiederholungen und prüft Rechte, Mittel und Zustand bei Ausführung erneut. Es dokumentiert Rückzahlung bei Abbruch und Replay-Prüfungen. Für ALW übernehmen wir die Lebenszyklus- und Belegprinzipien; nicht die Firmen-/Grundstücksökonomie oder 3D-Stadtarchitektur.

Quelle: https://github.com/alinojoumi8/manyworld/blob/main/docs/urban-development.md

### AgentCiv – Innovation/Umsetzungslücke

Das Repository berichtet, dass 7 von 12 vorgeschlagenen Innovationen nie gebaut wurden. Das ist kein unabhängiger Nachweis allgemeiner emergenter Intelligenz, aber eine passende Designwarnung: Ideen dürfen nicht als ausgeführte Weltveränderung gelten. Ein Bauvorschlag wird erst durch Bedarf, Zustimmung, reale Mittel, Arbeitsleistung und persistente Geometrie zu einem Bauwerk.

Quelle: https://github.com/agentciv/agentciv

### Event Sourcing – Process Manager und Idempotenz

Mehrstufige Abläufe müssen aus einzelnen bestätigten Ereignissen bestehen. Externe Antworten/Callbacks können wiederholt eintreffen; daher müssen Aktionen idempotent und ihre Ergebnisse nachvollziehbar sein. ALW braucht dafür keinen externen Workflow-Dienst: ein kleiner, persistenter Prozesszustand und die vorhandene WorldStore-Journalspur reichen für den ersten Vertikalschnitt.

Quelle: https://eventsourcing.readthedocs.io/en/v8.2.3/topics/process.html

## 3. Auswahl des ersten Bauwerks

**Gemeinschaftliches Werkzeuglager / kleiner Holzschuppen** statt Stall oder Farm.

Begründung:
- Ein Lager ist mit dem bestehenden Besitz-/Lagerortsystem direkt nutzbar.
- Es benötigt keine neue Tier-, Futter-, Gesundheits- oder Reproduktionssimulation.
- Die vorhandene Baustoff-Supplier-Quote deckt Bretter bereits ab.
- Das Ergebnis ist sichtbar, navigierbar, dauerhaft und kann danach tatsächlich einen vorhandenen gemeinschaftlichen Gegenstand aufnehmen.

Erste feste Rezeptversion (nur dieser Test-Vertikalschnitt):
- Grundfläche: 4 × 3 Rasterkacheln.
- Standortvorschlag im bestehenden Gemeinschaftshof: Ursprung `(38,35)`.
- Wand-/Blockzellen: 10 Zellen mit offener Eingangszelle; Innenraum und Lagerzugang bleiben begehbar.
- Gemeinschaftslager-Anker: `(39,36)`.
- Arbeits-/Zugangsanker: `(39,38)`.
- Material: 12 Bretter.
- Lieferantenpreis laut vorhandener Angebotsregel: 1.200 Cent je Brett; Gesamtpreis 14.400 Cent.
- Bauarbeit: 180 tatsächlich bestätigte Simulations-Arbeitsminuten.

Die Kandidatengeometrie wurde gegen das aktive P06-Raster geprüft: keine vorhandenen Blockzellen, alle sechs Bewohner erreichen Arbeits-/Lageranker und alle bestehenden Orientierungspunkte bleiben erreichbar. Die endgültige Domain-Aktion prüft diese Bedingungen erneut gegen den aktuellen Zustand.

## 4. Geplanter Lebenszyklus

1. **Bedarf/Idee:** Ein Bewohner initiiert den konkreten Hoflager-Vorschlag. Im ersten Slice wird die Auslösung explizit getestet; eine generelle KI-Bedarfsentdeckung wird nicht vorgetäuscht.
2. **Gemeinschaftszustimmung:** Alle sechs Bewohner stimmen über den konkreten Standort, das Rezept und den verbindlichen Preis ab. Ein Nein stoppt das Vorhaben.
3. **Lieferantenbeleg:** Ein bereits bestätigtes, noch gültiges Baustoffangebot wird referenziert. Ein Angebot allein ist keine Bestellung.
4. **Escrow/Bestellung:** 14.400 Cent werden aus dem vorhandenen Haushaltsbudget reserviert. Die Haushaltsbilanz bleibt exakt ausgeglichen.
5. **Lieferung:** Nach der festgelegten Lieferzeit wird der Materialeingang als eigener Beleg bestätigt; erst dann stehen 12 Bretter im Konstruktionsbestand.
6. **Freiwillige Arbeit:** Ein Bewohner meldet sich als Arbeiter. Der Host routet ihn zum Hof. Grundbedürfnisse dürfen die Arbeit unterbrechen.
7. **Arbeitsleistung:** Pro Simulationsminute wird höchstens eine Arbeitsminute verbucht, wenn der Arbeiter nachweislich am Bauplatz steht und nicht gerade reist oder eine andere Aktion ausführt.
8. **Fertigstellung:** Nach 180 bestätigten Minuten wird der Bauplatz erneut geprüft. Erst eine erfolgreiche atomare Journalaktion publiziert die Wand-Blockzellen, das Gebäude und einen neuen gemeinschaftlichen Property-Lagerort.
9. **Nutzung:** Ein Bewohner kann mit dem bestehenden `PROPERTY_TAKE`/`PROPERTY_STORE`-Vertrag einen vorhandenen Gemeinschaftsgegenstand in das neue Lager bringen.
10. **Cold-Reopen:** Nach SQLite-Neuöffnung müssen Projektphase, Material-/Geldbilanz, Geometrie, Lagerort und Journal-Replay identisch sein.

## 5. Architekturgrenzen

- Ein neues, enges `domain-construction.ts` kapselt nur Bauprojekt, Materialauftrag, Arbeitsfortschritt und fertige Strukturen.
- `communityConsent` bleibt die Autorität für Zustimmung; `supplierResponses` bleibt Quelle des Lieferantenangebots; `household` bleibt die Geldautorität; `localSpace` bleibt die Navigations-/Kollisionsautorität; `property` bleibt die Besitz-/Lagerautorität.
- Ein atomarer Konstruktionsbefehl koordiniert die erforderlichen Änderungen im selben WorldStore-Event. Keine zweite Datenbank, kein zweiter Eventbus, kein generischer Plugin-Executor.
- Alte Seeds und gespeicherte Welten bleiben ohne `construction`-Feld gültig. Das neue Feld entsteht erst beim ersten bestätigten Bauereignis. Keine Seed-/Layout-Migration.
- Der P06-Layout-Hash bleibt die Starttopologie. Gebaute Geometrie wird als journalisierte dynamische Erweiterung gespeichert, nicht in das Startlayout hineingeschrieben.
- Der erste Slice unterstützt nur ein fest versioniertes Rezept und einen geprüften Standort. Freie Platzierung, beliebige Rezepte, Tiere, Abriss, mehrere parallele Baustellen und Händler-NPCs sind ausdrücklich nicht Teil dieses ersten Nachweises.

## 6. Abnahmekriterien

**Domain-/Sicherheitsprüfungen**
- Falscher/abgelaufener Lieferantenbeleg, ungenügende Mittel, fehlende Zustimmung, doppelter Auftrag, falsche Menge und veraltete Weltversion werden abgewiesen.
- Jede Wiederholung mit gleichem Idempotenzschlüssel erzeugt keine zweite Zahlung, Lieferung oder Arbeitsminute.
- Abbruch vor Lieferung gibt die Reservierung zurück; nach Lieferung bleiben bereits bezahlte Materialien als Gemeinschaftsbestand erhalten.
- Kein Bau, wenn Standort, Tür, Bewohnerposition, Ziel oder bestehende Route blockiert wäre.
- Keine Arbeitsminute ohne Worker am Arbeitsanker.
- Kein Bauwerk vor Erreichen der bestätigten Arbeitszeit.

**Vertikale Integration**
- NPC-Vorschlag → sechs Ja-Stimmen → echtes Lieferantenangebot → bezahlte Bestellung → bestätigte Lieferung → NPC-Freiwilliger → reale Route → 180 bestätigte Arbeitsminuten → fertige Struktur → neue begehbare Lagerposition → vorhandenes Property-Item eingelagert.
- `world.verify()`, SQLite-Cold-Reopen und vollständiger Replay liefern denselben Zustand.
- API-Projektion und Browserkarte zeigen den Schuppen erst nach `COMPLETED`.

## 7. Nicht-Ziele und nächster Ausbau

Dieser Slice beweist noch keine autonome Stadtentwicklung. Er beweist, dass eine Idee mit echten sozialen, wirtschaftlichen, räumlichen und arbeitsbezogenen Konsequenzen zur dauerhaften Weltveränderung werden kann. Danach wird die Bedarfserkennung mit dem Mind-/Planungssystem verbunden und erst anschließend werden weitere Rezepte (z. B. Stall, Werkstatt, Marktstand) freigegeben.
