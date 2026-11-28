# Architekturregeln – eine Simulationswelt

## Verantwortlichkeiten

1. **Simulationsdomäne** `simulation/src/core`: autoritativer Zustand, Ressourcen, Folgen, Weltjournal, Kollisionen und Rechte. Kein Renderer und keine KI darf diese Tatsachen umgehen.
2. **Persistenzadapter** `simulation/adapters`: exakt eine SQLite-Quelle und Signatur-/Replay-Schutz. Keine zweite unabhängige Datenbank zur Weltwahrheit.
3. **Host** `simulation/sandbox-web`: validierte Handlungsangebote, Controller und öffentliche Projektionen. Keine eigenen konkurrierenden Ressourcenkonten.
4. **Mind** `mind`: optionale LLM-Entscheidungen und Eko A0–A8 Erfahrungsintegration. Eine Modellantwort ist ein Vorschlag, kein Schreibrecht.
5. **Dashboard / Renderer** `dashboard`, `render`: nur Projektion, kein autonomes Bauen durch Sprite-Erstellung.
6. **Tests und Tools**: Quellcode, Journal, Berechtigungen, A/B-Entscheidung, deterministische Neustarts. Test-Fixtures sind niemals alternative Produktionswelten.

## Begriffe

- **Welt**: der eine dauerhafte WorldStore, technische Welt-ID `ai-living-world-main`.
- **Grundriss/Schema**: interner Seed-/Layoutvertrag `P06` (historisch) oder `P07` (aktiver Erststart); kein Weltname.
- **Szenario**: austauschbare Start- und Umweltbedingungen, keine zweite Engine.
- **Stadtteil/Grundstück**: persistente Objekte innerhalb dieser Welt, keine getrennten Weltinstanzen.
- **Meilenstein**: Nachweis einer Fähigkeit, niemals produktive Identität einer Welt.
- **Entwurf**: nicht gebaute Planung; nur Weltjournal-Ereignisse machen Bau oder Bepflanzung real.

## Änderungen / Migrationen

- Bestehende Seeds, Layout-Hashes, `HOUSE_LAYOUT_REVISION`, IDs in Journal und Assetkatalog sowie Events und SQLite-Schemata unverändert lassen, außer bei expliziter, getesteter Migration.
- Der angezeigte Name darf freundlich sein; die gespeicherte ID muss stabil bleiben. **Keine** zusätzlichen Standard-Spielstände oder generierten Reservewelten.
- Ein Bauvorschlag ist nicht Genehmigung, eine Vermessung ist kein Eigentum, ein Sprite keine physische Struktur.
- Zugriffsrechte an der Domänenaktion verifizieren; nicht ausschließlich in UI-/Vorschlagsfiltern.
- Funktionsblöcke nach Zuständigkeit benennen und über schmale Schnittstellen verbinden, nicht durch gegenseitige direkte Statusmutation.
- Kein `PASS` ohne tatsächlich ausgeführte Tests. `TIMEOUT`, `PARTIAL` oder unvollständige Langläufe ausdrücklich benennen.

## Keine neuen Abzweigungen

Vor neuem Code jedes betroffene Feature auf bestehende Implementierung und aktiven Zustand prüfen. Priorität: Defekte vor Neufunktionen, Vereinheitlichung vor Generalisierung, belastbare Tests vor weiteren Features. Der in `docs/AKTUELLER_STAND.md` beschriebene Korridor ist vorläufig der einzige freigegebene Arbeitspfad.

## Stammbaum: geschützte Entscheidungszweige

Die statischen Paketgrenzen (`architecture/blocks.json`) sind verbindlich, aber innerhalb eines großen Pakets nicht ausreichend. Für registrierte aktive Entscheidungsfunktionen gilt zusätzlich `architecture/contracts/dispatcher-ownership.json`: ein konkreter Aufrufer und ein konkreter Owner. `tools/check-dispatcher-contract.mjs` ist daher ein Release-Gate. Weitere Verhaltensschalter stehen in `architecture/policies/activation.json`; die Minutenschleife nutzt `dispatch-policy.mjs`. Keine Policy-Änderung ohne Negativtests und Replay.

Interne APIs/Ports vermitteln Aufgaben und erlaubte Befehle; eine Rolle, Config oder Modellantwort darf keine Domainrechte überschreiben. Persönliche Interessen sind keine gesellschaftlichen Gesetze. Eine emergente Verantwortlichkeit muss durch gültige Welt-Ereignisse entstehen und darf nicht durch einen konstanten Rollennamen im Code ersetzt werden.

## Verbindliche Architektur-Balance (Entscheidung 22.11.2026)

**Ziel:** stabile, nachvollziehbare und erweiterbare Lebenssimulation; nicht maximale Anzahl von Ports, Richtlinien oder Paketen. Diese Entscheidung ist der aktuelle Architekturstandard, **keine** Sperre fuer sinnvolle Weiterentwicklung.

| Risiko / Aufgabe | Bevorzugte Loesung | Kein Selbstzweck |
| --- | --- | --- |
| Geld, Bestand, Eigentum, Bau, Wahlen, Schreiboperationen | WorldStore-Domaenenvalidierung plus genau dort benoetigte Autorisierung | Keine Rechte allein aus Config oder Mind-Antwort |
| Entscheidungen an bestehenden Vertrauensgrenzen | Vorhandene schmale Ports und actor-scoped Projektionen | Neue Ports nur nach belegter Luecke |
| Reine Funktionen, Bewertungen, lokale interne Hilfen | Direkter Aufruf und normale Tests | Keine pro-Funktion-Policy/INI/Registry |
| Gemeinsame Daten mehrerer Zweige | Explizites, minimales Eingabe-/Ausgabeformat | Keine globale mutable Weltkopie |
| Neue Szenarien, Orte oder Waren | Bestehende Fachdomaenen und validierte Kataloge erweitern | Keine zweite Welt oder Zweitbuchhaltung |

**Release-Grenzen:** `tools/check-architecture.mjs` verankert besonders kritische Import-, SQLite- und private Modulrechte zusaetzlich zum JSON-Vertrag. Eine versehentliche Erweiterung nur durch Aendern von `architecture/blocks.json` wird abgewiesen. Schrumpfende Rechte bleiben erlaubt. Die Tests (`tools/check-architecture.test.mjs`) enthalten aktive Negativproben und laufen im QUICK-Profil und beim Packer ueber den Architekturcheck.

**Aenderung an Schutzgrenzen nur mit begruendeter Ausnahme:** (1) konkrete Fehlerklasse oder nachweisbarer Wartungsgewinn, (2) existierende Schnittstelle zuerst pruefen, (3) kleinstmoegliche Aenderung, (4) neue Negativ- und Regressionstests, (5) aktuellen Status und Replay-Nachweis dokumentieren. Keinen Automatismus einbauen, der fuer jedes neue Modul einen Port verlangt. Wenn ein zusaetzlicher Zugriff wirklich noetig ist, werden Kernvertrag und Tests gemeinsam explizit geaendert; normale Featureentwicklung benoetigt dies nicht.

**Wichtig:** Ein automatisierter Architekturpruefer kann unbedachte Konfigurationsaenderungen blockieren. Er kann weder saemtliche dynamischen JavaScript-Zugriffe kontrollieren noch gute Architektur ohne menschliches Code-Review garantieren. Der kanonische Weltkern bleibt die letzte Schreib-/Berechtigungsinstanz.

## RC10: Zyklusfreier Runtime-Importgraph als verpflichtendes Gate

Verbindlich ist `docs/RC10_ARCHITECTURE_DECOUPLING.md`; RC9 dokumentiert die frühere Schuld. `architecture/contracts/runtime-cycles.json` verlangt null zyklische Gruppen. Der Prüfer lehnt auch einen Versuch ab, zyklische Gruppen per JSON zu erlauben. Die bestehenden fachlichen Regeln werden nur einmal in ihrem zuständigen Baustein implementiert. Kompatibilitäts-Reexports sind keine zweite Implementierung. Typimporte sind ausdrücklich vom Runtime-Graph zu unterscheiden. Neue Features sind bis zur vollständigen Abnahme zurückgestellt; Host-Port-Abgrenzung, Direktstarts und erneuter Langlauf bleiben offen.


## RC16: private Ausführungsgrenzen des Hosts
- Der registrierte Goal-Pilot erhält detached, actor- und versionsgebundene Planungseingaben. Sein optionaler Erfahrungsleser liefert ausschließlich die eigene soziale Evidenz, keine allgemeine NPC- oder WorldStore-Referenz.
- Körperpflege, Wegunterbrechung und Mind-Befehle nutzen die private `host-action-boundaries.mjs`. Ein allgemeiner Host-Submit-Callback darf nicht wieder eingeführt werden; der Architekturcheck prüft die konkreten Produktionsbindungen.
- Ein Mind-Befehl benötigt eine aktuelle registrierte Intention, passende Identität und Zweckbindung; ein Pflegeweg führt zur eigenen gültigen Reservierung. Die Domain bleibt letzte Autorität. Kein genereller Nachweis aller Bewegungsports.
- Lebenszyklus-, Archiv- und fällige Systemkontrollen bleiben bewusst zentrale Host-Verantwortung. Siehe `RC16_HOST_ACCESS_INVENTORY.json`; die verbleibenden HTTP-/API- und Startpfade sind vor Freeze zu prüfen.

## RC17: Ein öffentlicher Einstieg

- `Starten.command` öffnet das Studio. Keine weiteren Startskripte im Projektstamm, kein zusätzlicher npm-Start und keine historischen Shell-Aliase. Der Projektvertrag erzwingt diese Grenze.
- Betriebsoptionen im Studio; technische CLI-Parameter gehören zur Betriebs-/Testintegration. Die Hosting-Option verwendet dieselbe Welt und dieselbe Betriebssperre.
- Persistenter Launcher, Watchdog, Host und Spielstandverwaltung müssen die gemeinsame Betriebssperre besitzen oder legitim übernehmen. Eine zurückgebliebene Sperre darf erst nach Prozessprüfung entfernt werden.
- Historische Forschungs-Fixtures sind keine regulären Produktionsstarts. Sie bleiben ausschließlich explizite interne Entwicklungswerkzeuge.
