# Architekturverträge · AI Living World

**Geltung:** Aktive Mac-Anwendung ab 20.11.2026. Die maschinenlesbare Quelle ist `architecture/blocks.json`. Eine Grenze, die nicht im automatischen Check geprüft wird, ist eine Richtlinie, keine technische Zugriffsregel.

```mermaid
flowchart TD
  Launcher[Mac-Starter / Launcher] --> Host[Simulationshost / Takt / HTTP]
  Launcher --> Mind[Mind-Dienst / Provider]
  Host --> Port[Öffentliche Engine-Ports]
  Port --> Store[WorldStore / SQLite]
  Store --> Domain[Domänenkern]
  Domain --> Domain
  Host --> Domain
  Host --> Read[Lesemodelle]
  Read --> Domain
  Host --> Renderer[Renderer / Assets]
  Dashboard[Dashboard] --> Renderer
  Mind -. validierte HTTP-Intentionen .-> Host
  Store --> Journal[(Eine SQLite-Welt)]
```

Die Pfeile stellen zulässige Abhängigkeiten beziehungsweise eine explizite HTTP-Verbindung dar, **keine** automatisch erlaubten Schreibrechte. Welche statischen Imports erlaubt sind, steht ausschließlich im JSON-Manifest.

## Eigentümerschaft

| Block | Eigentum | Nicht erlaubt |
| --- | --- | --- |
| `domain` | Reine Weltregeln und Validierung | SQLite, Netzwerk, HTTP, Renderer, externe KI |
| `read-models` | Öffentliche, reduzierte Sicht | Weltzustand buchen oder persistieren |
| `contracts` | Anwendungsprotokolle | Direktzugriff auf Speicher und Server |
| `persistence` | Kanonischer WorldStore, Ereignisprüfung, lesende Startmetadaten | UI- und Mind-Steuerung |
| `public-api` | Öffentliche Host-/Engine-Ports | Geheime WorldStore-Instanz nach außen geben |
| `host` | Simulationsminute, Freiwilligenpriorisierung, HTTP und geprüfte Aktionen | Direkter WorldStore-Import und beliebiges SQLite; Ausnahme: lesender Metadaten-Port |
| `mind` | Tokenlimit, Modellanfrage, Vorschlag | Direktes Weltjournal / private Rootzustände |
| `renderer`, `dashboard` | Lesende Darstellung | Eigene persistente Spielwelt |
| `launcher`, `tools`, `verification`, `tests` | Start / Diagnose / explizite Prüfbefehle | Produktionszugang zu Testabkürzungen |

Die `privateModules` im Manifest listen einzelne **erlaubte Importaufrufer**. Der Scanner lehnt andere direkte Imports ab. Die SQLite-Zulassung ist eine präzise Ausnahmeliste, nicht eine allgemeine Freigabe für Host-Code. `world-writer.mjs` reserviert nur den exklusiven Schreibprozess; das tatsächliche Buchen bleibt dem WorldStore vorbehalten.

## Neue Features: Vertrag statt impliziter Zugriff

1. Die neue Fachfunktion besitzt ihren Zustand im kanonischen Domainmodell und ein autorisiertes Kommando; sie verändert kein fremdes Subsystem direkt.
2. Kommunikation nach außen erfolgt über definierte Ports/Read-Models oder bestätigte Eventtypen. Die UI darf den bestätigten Zustand **abbilden**, aber nicht erzeugen.
3. Zustandsänderung ist validiert, journalisiert und idempotent. Inventar-, Zeit-, Geld- und Positionsänderungen sind atomar.
4. Nur eine bestehende Funktion ändern, wenn das einen realen Vorteil bringt. Neue Dateien und Konfigurationen brauchen einen klaren Eigentümer.
5. Für jedes Feature mindestens Erfolg, Fehlschlag, Abbruch und SQLite-Wiederaufnahme gezielt prüfen. Langlauftests erst bei stabiler Kernlogik.
6. Jede erlaubte neue Querverbindung im Manifest braucht eine Code-Review-Begründung. Verbotene Zugriffe nicht durch großzügigere `mayImport`-Listen umgehen.

## Konfiguration statt INI-Wildwuchs

- `architecture/blocks.json`: statischer Source-Abhängigkeitsvertrag (wird beim Mac-Start und im Test geprüft; ändert keine Spielregeln).
- `simulation/.env.example` und lokale, **nicht veröffentlichte** `simulation/.env.local`: Betriebsparameter / Keys.
- `mind/providers.config.json`: existierender Provider- und Quota-Router, keine privaten Schlüssel.
- Die Spielmechanik wird weiterhin durch **versionierte kanonische Weltregeln** bestimmt. Baukosten, Verkaufsanteile und Hungergrenzen nicht parallel in frei editierbaren INIs spiegeln – das würde altes Replay und frische Welt auseinanderlaufen lassen.

## Bekannte Grenzen des Audits

Statische Prüfungen sind kein Laufzeitsandboxing: berechnete dynamische Imports, Python-Quellcode, Browser-HTTP-Anfragen und ein manipuliertes Manifest werden nicht vollständig verhindert. Nur registrierte Produktionsquellwurzeln werden geprüft. Das Core-Paket hat bestehende Importzyklen, die nicht pauschal per `rm` oder Verschieben zu beseitigen sind. Die Autorisierung und Bilanzierung müssen weiterhin *in der Domäne* und in echten Tests funktionieren.

**Für Entwicklung:** `node tools/check-architecture.mjs`, `node --test tools/check-architecture.test.mjs`. Bei Build-/Release-Arbeiten zusätzlich `node tools/check-runtime-build.mjs`. Der Paketbauer ruft beide Prüfungen fail-closed auf.
