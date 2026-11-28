# DEV63 – Weltmechaniken, nutzbare Inhalte und Grenztests

## Ziel
Nicht mehr Gegenstände um ihrer selbst willen. Ein Objekt soll beobachtbare Handlungsmöglichkeiten eröffnen und die bestehende Welt herausfordern. Architektur bleibt ein modularer Monolith: eine kanonische Welt, ein Zeitmodell, bestehender Journal-/SQLite-Writer und dieselben Autoritätsgrenzen. Keine parallelen Inventare, keine zweite Physik, kein neuer Dienst für jedes Feature. Der Ausdruck „Mono Tech“ wird hier nicht als konkretes Produkt oder Framework vorausgesetzt.

## Bestandsaufnahme
- Eigentum, Lagerung, Transport, Handübernahme und Schenkung besitzen bereits einen kanonischen Property-Vertrag. Nahrung und Wasser sind getrennte etablierte Versorgungsledgers; keine doppelte Buchführung einführen.
- Der Einrichtungskatalog kennt geometrische Stellflächen und Absichten (`affordance`), aber die gekauften Möbel sind begehbar und ihre Funktionen inaktiv. Platzierung reserviert die Fläche, nicht den Navigationszugang.
- GardenState hat genau zwei Beete, einen globalen Arbeitsauftrag und einen generischen Saatgutzähler. Das begrenzt Parallelität und Wachstum.
- Kochaktionen verbrauchen konkrete Zutaten, aber Zubereitung und Essen bleiben ein atomarer Beleg. Keine fiktiven Kochminuten anzeigen.
- Der Renderer soll ausschließlich bestätigte Vorgänge darstellen. DEV63 ergänzt zwölf Rezepte insgesamt und sieben tatsächliche Inventarsprites; deren Verwendung für Hygiene/Reparatur ist noch nicht freigeschaltet.

## Zielvertrag für nutzbare Objekte (Entwurf, nicht implementiert)
1. **Definition**: stabile Objekt-ID, Kategorie, Asset, Anker, Footprint, Orientierung, Interaktionsslots, benötigte/angebotene Fähigkeiten, Ressourcenvoraussetzungen, Dauer und Effekte. Definitionen können nichts schreiben.
2. **Instanz**: kanonischer Standort, Eigentum und Zugriffsrecht, Zustand, Reservierung, Menge (bei Verbrauchsgütern) bzw. Kapazität (bei Stationen). Bestehende Lager-/Wirtschaftsverträge wiederverwenden; keine Schattenbestände.
3. **Ausführung**: Bewohner wählt eine Option, Route und Slot werden geprüft, Arbeit zählt nur bei tatsächlicher Anwesenheit. Abschluss ist atomar und wiederholsicher. Bei Abbruch verbleiben alle Ressourcen an belegten Orten; Freigabe oder Wiederaufnahme ist explizit.
4. **Darstellung**: separate transparente Sprite-Ebene, physische Geometrie, Zugangspunkt und Funktionsvertrag. Ein Bett hat dieselbe Schlafmechanik unabhängig vom Design. Eine Sägesprite verleiht keine Berechtigung.
5. **Wissen**: wahrgenommene Objekte und eigene Erlebnisse begründen Entscheidungen. Neue Fähigkeiten werden nicht aus einer Katalogbeschreibung erfunden.

## Priorisierte Entwicklungsphasen (Plan, keine Fertigstellungsbehauptung)
| Phase | Mechanik und Inhalte | Abnahmekriterium |
|---|---|---|
| DEV64 | Geometrie und sichere Interaktionsslots; Sofa, Bett, Tisch, Regale, Türen; Rotation zunächst nach validierter Geometrie | Platzierung darf weder Tür noch Fluchtweg blockieren; zwei Bewohner können nicht denselben exklusiven Slot reservieren; Neustart bewahrt Instanzen |
| DEV65 | Wiederverwendbare Benutzungs-/Arbeitsverträge; Schlafen im gekauften Bett, Sitzen am Sofa, Aufbewahren im Regal | Tatsächlicher Nutzen entsteht erst nach Anwesenheit und bestätigter Arbeit; Verlassen/Abbruch gibt Slot frei; keine Nutzung fremder Privatobjekte ohne Recht |
| DEV66 | Küche als Arbeitsstation; Schneidebrett, Messer, Topf, Herd, Geschirr; mehrere Kochphasen, Zutaten reservieren, fertige Mahlzeit lagern und servieren | Keine doppelte Zutatenentnahme, keine Nahrung bei nicht abgeschlossener Arbeit, Kochende können unterbrechen und wiederaufnehmen; konkurrierende Bewohner werden sauber abgewickelt |
| DEV67 | Mehrere Beete, sortenspezifisches Saatgut, Saatgutkauf und Erntebehälter; Hochbeet/Urban Gardening | Zwei unabhängige Arbeiten gleichzeitig, Saatgut bleibt sortentreu, Erträge sind nachweisbar, Transport und Lager werden nicht doppelt gebucht |
| DEV68 | Werkzeuge, Materialverarbeitung und Instandhaltung; Werkzeugkiste, Schraubendreher, Werkbank, Ersatzteile, Seife, Waschmittel | Werkzeug wird genutzt, nicht versehentlich als Rohstoff vernichtet; Verbrauch nur bei bestätigtem Vorgang; beschädigte Station kann nicht einfach weiterproduzieren |
| DEV69 | Freizeit und Dienstleistungen; Bücher, Musik, PC, Fitnessgeräte, Gemeinschaftstisch | Unterschiedliche Vorlieben und Bedürfnisse führen zu Nutzung; Wartezeiten, Eigentum und Kapazitäten bleiben real; kein vorgeschriebenes Hobby |
| DEV70 | Generische Stadterweiterung; zusätzliche Wohnungen, Geschäfte, Lager, öffentliche Wege; wachsender Waren- und Personenverkehr | Tests mit mehreren Haushalten und unterschiedlichen Geometrien; keine fest verdrahtete Objekt-ID oder einzelne Stadtteil-Sonderlogik; Journal und Performance messbar |

## Reproduzierbare Grenzen und weitere Stressfälle
`node simulation/scripts/probe-world-limits.mjs` erstellt ausschließlich isolierte In-Memory-Fixtures und gibt JSON aus. CONFIRMED = getestetes Verhalten, LIMIT = nachgewiesene fehlende Mechanik, REVIEW/REGRESSION = abweichender Befund (Exitcode 1). Der Testlauf darf bekannte Grenzen nicht als bestandene Funktionen zählen. Keine echte API und kein produktiver Weltstand. Die vollständige Rezeptkombinatorik ist eine synthetische Abdeckung, keine Häufigkeitsprognose. Der Zutatenkonkurrenztest verwendet absichtlich einen direkt vorbereiteten Bestand; er ist kein vollständiger Replay-Test.

| Szenario | Erwartung / weiterer Test |
|---|---|
| Zwei Bewohner, ein Bett / letzter freier Sitz | Höchstens eine exklusive Reservierung, zweite Person wartet oder wählt Alternative |
| Sofa vor einziger Tür / Möbelkauf in engem Zimmer | Ablehnung vor Kauf oder sichere alternative Position, keine eingeschlossenen Bewohner |
| Zwei Personen, zwei Beete | Parallele unabhängige Aufträge, eindeutige Ernte- und Liefereigentümer |
| Letzte Zutaten, zwei Köche | Keine doppelte Entnahme, nachvollziehbare Ablehnung, Reserve bleibt erhalten |
| Hunger/Schlafbedarf während Arbeit | Unterbrechung ohne Warenverlust oder Phantomfortschritt |
| Lieferverzug, leeres Lager, knappe Haushaltskasse | Alternative Beschaffung oder dokumentierte Mangellage; kein gedrucktes Geld/Inventar |
| Prozessabbruch während Kochen, Transport oder Bau | Replay und Wiederanlauf mit identischen bestätigten Zuständen; keine doppelte Fertigstellung |
| Privatobjekt in Gemeinschaftsraum, Gäste, neuer Haushalt | Eigentum, Zugang und Berechtigungen getrennt; keine globale Übernahme |
| 6 → 12 → 24 → 48 Bewohner in isolierten Tests | Durchsatz, RAM, Journalgröße, Wartezeiten, Wegblockaden und tatsächliche Aufgabenabschlüsse vergleichen; keine Skalierungsbehauptung vor Messung |

## Arbeitsweise
Jede Phase enthält ein funktionsfähiges vertikales Beispiel, gegnerische Grenztests und anschließende Beobachtung. Neue Inhalte verwenden gemeinsame Kategorien statt Einzelregeln; Variationen werden primär als Daten und Grafik ergänzt. Änderungen an der kanonischen Welt bleiben versioniert und replay-stabil. Agent analysiert Belege, erstellt Hypothesen und Vorschläge; automatische Codeänderungen im laufenden Experiment bleiben aus. Studio bleibt einfach: Welt, Bewohner, Gegenstände, Probleme; detaillierte Traces erst auf Wunsch.
