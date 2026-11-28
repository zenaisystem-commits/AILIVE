# DEV59 – Food & Cultivation

Basis: DEV58 Modular Furniture. Neue Alpha-Welten erhalten zwei deterministische Sortenfolgen (Salat → Karotte → Paprika; Radieschen → Tomate → Kartoffel). Bereits eröffnete Beete ohne cropCycle behalten ihre bisherige V1-Semantik. Saatgut und Küchenbestand bleiben gemeinsame, generische Einheiten; keine sortenreine Lagerhaltung. Pflege ist ein bestätigter Arbeitsgang, kein Feuchte-, Wetter- oder Düngermodell. Werte sind Spielbalance, keine realen Anbauratschläge. Die Pflanzenwahl erfolgt noch nicht frei durch Bewohner. Historische V1-Ereignisse ohne Sortenkennung bleiben unverändert; neue Belege tragen Sortenkennungen. Ausbau bestehender Domain- und Work-Rezepte, keine zweite Engine.

## Geprüft
- TypeScript-Build erfolgreich.
- 58/58 bestehende Garten-, Saatgut-, Übergabe-, Archiv-, Evidenz-, Bedarfs- und Arbeitsvertragstests.
- 3/3 neue Sortentests: vollständige sechs physisch bestätigte Arbeitsketten in isoliertem Domain-Fixture, 33 Portionen, verfrühte Ernte/Pflege abgelehnt, Rezeptkonsistenz, visuelle Zustände.
- 1/1 echter Alpha-Starttest: Anfangssorten, Renderer-HTTP-Datei, 10 Minuten, Prozessabbruch, Journalprüfung, Neustart, Sicherung und Wiederherstellung.
- Chromium: 24 transparente, pro Sorte unterschiedliche Entwicklungsbilder, sechs unterschiedliche reife Pflanzenbilder. Synthetische Testzustände, keine Aufnahmen eines autonomen Dauerlaufs.
- Architektur: 344 Produktionsdateien, 29 erlaubte Kanten, keine Grenzverletzung. Runtime-Fingerprint 127 Module.

## Grenzen
Keine vollständige Quick-/FULL-Suite, keine mehrtägige freie Alpha-Ernte, keine Live-Browser- oder Mac-Abnahme. Neue Tests prüfen echte Domainaktionen mit gezielt vorgestellten Zeitpunkten, nicht autonome Entscheidungen. Kein sortenbezogener Nährwert, Verderb, Bewässerungsbedarf, Kauf verschiedener Saatgutpackungen oder freie Flächenerweiterung. Öffentliche Web-Preview nicht separat aktualisiert/geprüft. Neue Sorten nur bei frischem Garten; keine stille Migration alter Journale. Die Möbelbibliothek und Einwohnerlogik wurden nicht absichtlich geändert. Exportgrafik zeigt die Pflanzenebene auf Beispielboden; keine separaten PNG-Pflanzendateien im Release.
