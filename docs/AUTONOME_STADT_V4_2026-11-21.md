# Autonome Stadt V4 – Bewohnerinitiative und physisch nachgewiesener Stadtbau

**Stand:** 21. November 2026. **Basis:** ausschließlich die aktive, journalisierte Simulationswelt. Keine parallele zweite Welt, keine mutierten Spielstände im Release.

## 1. Was nun tatsächlich möglich ist

Ein bereits **kanonisch erschlossener und vermessener** Stadtteil stellt konkrete Baugrundstücke bereit. Die Bauplatz-Auswahl ist an Grundstück, Stadtteilkennung und reale Weltkoordinaten gebunden. Ein passender Bauplan, eine gültige externe Baustoffzusage und ein beobachteter Bedarf können zu einer **von einem Bewohner selbst initiierten** Bauvorlage führen. Die zustimmungsberechtigten Bewohner entscheiden weiterhin separat. Erst die nachgewiesene Zustimmung aktiviert den alten, geprüften Bauzyklus: Materialbestellung mit Geldbindung, verzögerte reale Lieferung, freiwillige Arbeitsübernahme, tatsächliche Wegfindung und überprüfbare Arbeitsminuten. Das fertige Bauwerk erzeugt Hindernisse, Tür und Dienste im Weltmodell. Jeder Schritt wird persistiert.

**Keine Bauaktion wird durch eine Zeichnung, einen Stadtatlas-Export oder eine Vermessung autorisiert.** Die vorhandene politische Zustimmung, das Ressourcenbudget und die Arbeit bleiben verbindlich. Eine Grundstücksvermessung vergibt ausdrücklich kein Eigentum.

### Zwei getrennte Abnahmen – nicht als ein Lauf ausgeben

- **Bewohnerinitiative (automatische Entscheidung):** Zunächst wurde ein tatsächlich passender Lieferantenkontakt unter kontrollierten Testbedingungen hergestellt. Anschließend lief die automatische Entwicklungslogik. Ohne vom Test injizierte Bauvorlage wählte ein Bewohner selbst einen registrierten Standort anhand des Gemeinschaftsbedarfs und schlug den Bau zur Abstimmung vor. Nach dem Vorschlag blieb der Status **PENDING**; es gab weder fingierte Ja-Stimmen noch sofortige Strukturen oder Baustoffe.
- **Vollständige physische Baukette (kontrollierter E2E-Lauf):** Im zweiten Lauf wurden Lieferantensuche, konkreter Bauvorschlag, einstimmige Abstimmung und die freiwillige Meldung zur Arbeit gezielt ausgelöst. Anschließend liefen Projektregistrierung, Bestellung, Lieferung, Bewegung zur Baustelle, **180 bestätigte Arbeitsminuten**, Fertigstellung und Kollisionsgeometrie real im Simulationskern. Nach SQLite-Neustart stimmten Snapshot und `world.verify()` überein. Das Dashboard-Projektionsmodell meldete dasselbe Grundstück als **BUILT**, während die historische Vermessung **NOT_BUILT** zum Zeitpunkt der Vermessung bleibt.

Diese beiden positiven Tests beweisen **noch nicht**, dass sämtliche Phasen ohne Eingriffe in *einem* freien Stadtentwicklungs-Langlauf durchlaufen werden. Ein freier Test ohne externe Eingriffe ist als eigene Abnahme nötig.

## 2. Architektur und Invarianten

| Bestandteil | Quelle der Wahrheit / Verantwortung |
|---|---|
| Gelände | bereits vorhandener versionierter `MAP_EXPAND`-Befehl und Kartengeometrie |
| Stadtteil und Grundstück | `CityDistrictSurveyedV1` in `domain-city-survey.ts`, ohne Eigentumsanspruch |
| Bauplatz und Bauvorlage | `city-construction.ts` führt beide **IDs gemeinsam** und prüft Maße/Mindestabstände; die Bauvorlagen-ID ist ein deterministischer Fingerabdruck, **kein Berechtigungsschlüssel** |
| Entscheidung und Zulassung | `domain-community-consent` und `settlement-decisions.mjs`; Zustimmung aus realen Bewohneraktionen |
| Nachweis von Material, Arbeit und Bau | bestehende `domain-construction.ts` mit Rezepten, Weltrouten und unveränderten Protokollpflichten |
| Anzeige | `city-realization.mjs` leitet Status ausschließlich aus echten Projekten und Abstimmungen ab; `dashboard.js` zeigt fertiggestellte Grundflächen und Baustellenkonturen separat vom Entwurf |

Das vorhandene `ConstructionProjectRegisteredV1`-Verhalten bleibt unverändert; Stadtgrundstücke benutzen die explizite zusätzliche `districtId`. Mehrere gleich benannte lokale Grundstücke in **unterschiedlichen** Stadtteilen dürfen sich weder bei der Abstimmung noch in der Anzeige überschreiben. Die neuen Verträge sichern genau diesen Fall ab.

Die Endpunkte `/api/city/surveys` und der zugehörige Dashboard-Abschnitt sind **nur lesend**. Sie besitzen keinen Weg zur Bauzulassung. Synthetische, veränderte oder nicht registrierte Grundstücke sowie fingierte Projektregistrierungen werden abgelehnt.

## 3. Testpfade

Vom Projektordner aus (Node >= 22 mit `node:sqlite`, Laufzeit-Build vorhanden):

```sh
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
npm --prefix simulation run test:city-construction:contracts
npm --prefix simulation run test:city-autonomy:initiative
npm --prefix simulation run test:city-construction:integration
npm --prefix simulation run test:quick
```

Alle Integrationstests verwenden isolierte SQLite-Welten und löschen sie bei Abschluss. Das letzte, zeitintensivere E2E-Szenario dauert hardwareabhängig deutlich länger als die isolierten Verträge. **Testkürzel oder TAP-Erfolg sind kein Ersatz für den realen Weltnachweis** – der E2E-Test prüft die Zustandsänderung bis ins Kollisionsmodell und in den gespeicherten Neustart.

## 4. Noch nicht erledigt – nächste Schwerpunkte

1. **Freier, nachweisbar zusammenhängender Ablauf:** Ohne Testeingriffe vom beobachteten Bedarf über Lieferanten, gemeinschaftliche Diskussion, Abstimmung und Arbeit bis zum fertigen Gebäude. Bei Ablehnung oder fehlendem Angebot darf nichts gebaut werden; auch dieser Zustand ist korrekt.
2. **Eigenständige, politisch legitimierte Erschließung:** Bewohner entdecken Flächenbedarf, schlagen eine neue Erweiterung vor und organisieren Vermessung, Wege und Erschließung. Momentan werden Gelände und Register noch durch vertrauenswürdige interne Host-Aufrufe angelegt.
3. **Reale freie Stadtarchitektur:** Die gebaut-verifizierten Baupläne sind weiterhin die existierenden kompakten Rechteckrezepte. L-/U-förmige Häuser und gestalterisch freie Stadtviertel existieren derzeit nur im Stadtatelier als Entwurf.
4. **Ästhetische Bürgerinitiative:** Öffentliche Plätze, Wege, Bepflanzung, Garten- und Fassadenpflege sind noch keine eigenständigen, begründeten und demokratisch geprüften Weltaufträge. Keine scheinbare Autonomie durch zufälliges Platzieren behaupten.
5. **Mehrere Sektoren und nachhaltige Skalierung:** Die aktive Realwelt kann derzeit höchstens **128×128 Kacheln** umfassen und nur nach Osten/Süden wachsen. Die Atlas-Vorschau ist größer, aber nicht mit einer unbegrenzten persistenten Welt gleichzusetzen.
6. **Eigentum, Regeln, Zuständigkeiten:** `landRights=UNASSIGNED` bleibt erhalten. Aus bauspezifischer einstimmiger Zustimmung folgt weder ein dauerhafter Eigentumstitel noch eine pauschale Erlaubnis für private oder öffentliche Folgeprojekte.

Die nächste Iteration sollte insbesondere **Beweisführung im freien Durchlauf** und danach **bewohnerinitiierte Erschließung und Gestaltung** priorisieren, nicht wieder rein dekorative Generatoren.
