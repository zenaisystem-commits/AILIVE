# AI Living World – Härtung des Architektur-Stammbaums

**Stand:** 21. November 2026  
**Gegenstand:** Konsolidierter V8-Quellstand, keine neue Welt und keine Änderung persistierter Ereignisse.  
**Status:** Erster technisch durchgesetzter Härtungsschnitt; keine Behauptung, alle Module seien bereits vollständig entkoppelt.

## 1. Was im Code vor der Änderung tatsächlich existierte

- `architecture/blocks.json` erzwingt gerichtete statische Importbeziehungen zwischen Domäne, Read-Modellen, Persistenz, Host, Mind und Renderer. Privatzugriffe wie `world-writer.mjs` sind separat eingeschränkt.
- `simulation/sandbox-web/server.mjs` importierte direkt **51 Module**. Dort überlagerten sich Aktivierung von automatischem Siedlungsbau, Gründungsleitung und Pilot-Zielen in verstreuten Bedingungen.
- Die produktiven `.mjs`-Module im Host hatten im geprüften relativen Importgraphen **keine zyklischen Komponenten**; die hauptsächliche Last ist nicht ein Import-Zyklus, sondern das große, stark koppelnde Orchestrierungsmodul.
- Eko-Erfahrung, private Claims, offline Controller, optionale LLM-Entscheidungen und WorldStore bleiben unterschiedliche Verantwortungsbereiche. Es gibt keine Berechtigung, daraus eine zweite Simulation zu bauen.

## 2. Neu geschützte Zweige

| Zweig | Autoritativer Dispatcher | Regel | Schreibpfad |
|---|---|---|---|
| Gesellschaftliche Wahlen | `governance-policy.mjs` | Nur wenn persistierte Governance existiert | Vorhandener Governance-/NPC-Befehl |
| Siedlungsentscheidungen | `settlement-decisions.mjs` | Automatische Entwicklung + vorhandene Mind-Arbitration | Vorhandene NPC-/Gemeinschaftsaktionen |
| Persönlicher Zielpilot | `resident-goal-pilot.mjs` | Nur explizit ausgewählte Personen | Vorhandene NPC-Aktionen |
| Baufortschritt | `construction-policy.mjs` | Bestehende Bauaufträge und Domänenregeln | Vorhandene Domäne |
| Öffentliche Grünpflege | `civic-green-policy.mjs` | Bestätigte öffentliche Flächen | Vorhandene Domäne |
| Nahrung | `resident-food-policy.mjs` | Lebensbedürfnisse | Vorhandene Domäne |
| Externe Beschaffung | `household-procurement-policy.mjs` | Gültige Bestellungen | Vorhandene Domäne |
| Besuchereinladungen | `external-visitor-policy.mjs` | Kontakte und Einladungen | Vorhandene Domäne |
| Bewohneraufnahme | `residency-prospect-policy.mjs` | Freigegebene Entwicklung im aktiven Layout | Vorhandene Domäne |

Das **Quellcode-Besitzregister** ist `architecture/contracts/dispatcher-ownership.json`. Es bestimmt für die aufgeführten produktiven Funktionen jeweils genau einen zulässigen Orchestrator: `server.mjs`. `tools/check-dispatcher-contract.mjs` prüft Export, Aufrufer, doppelte Registrierung und unzulässige neue Importwege. Neue Aufrufer müssen die Registrierung ändern und die Negativtests bestehen. Neue Daten oder Aktionen erhalten dadurch keine Rechte.

Die **Aktivierungspolitik** ist `architecture/policies/activation.json`, über `dispatch-policy.mjs` an der tatsächlichen Minutenschleife angeschlossen. Sie bündelt die bereits vorhandenen Schalter für Governance, Siedlung, Zielpiloten, Aufnahme, Wassereinzugsgebiete und neue Bedarfsentscheidungen. Eine unbekannte oder falsch zugeordnete Regel wird abgewiesen. Das Ergebnis ist schreibfrei und unveränderlich.

**Bewusste Kompatibilitätsentscheidung:** Die aktivierten Standardmechanismen bleiben in diesem Härtungsschnitt unverändert. Insbesondere wird eine bisherige Gründungsleitung nicht aus alten Spielständen gelöscht oder stillschweigend durch eine andere Gesellschaftsordnung ersetzt. Die Profil- und A/B-Frage wird nach gesondertem Lauf entschieden.

## 3. Der verbindliche Stammbaum – Arbeitsregel für künftige Erweiterungen

```text
WorldStore / Domain: Weltwahrheit, Zugriffsrechte, Ressourcen, Replay
    ↑ geprüfte Befehle / schmale Port-APIs
Host-Orchestrator: genau ein zulässiger Aufrufer pro registriertem Dispatcher
    ├── Lebensversorgung (Nahrung, Wasser, Ruhe)
    ├── persönliche Ziele / Erfahrungen (Eko und optionale Mind-Ergänzung)
    ├── Gemeinschaft (Vorschläge, Diskussion, Zustimmung, mögliche Mandate)
    ├── Wirtschaft (Geld, Handel, Lieferung, Inventar)
    └── Bau / öffentliche Gestaltung (Arbeit, Besitz, Freigabe, Geometrie)
Read-Models → UI / Atlas / Beobachter (ohne Welt-Schreibrecht)
```

**Unterschied technische Policy / gesellschaftliches Gesetz:** Technische Policies verbieten ungültige Aktionen auch dann, wenn eine Figur sie wünscht. Gesellschaftliche Gesetze, Rollen und Mandate sollen **innerhalb der Welt entstehen**, zeitlich und räumlich begrenzt sein und als normale Journaldaten gelten. Kein YAML/JSON/INI-Eintrag legt pauschal fest, dass beispielsweise Mia immer Dekoration kontrolliert.

**Vor jedem neuen Zweig:** bestehende Funktion suchen → einen Owner auswählen → Lese-/Schreib-Port dokumentieren → einzige autorisierte Befehlskette verwenden → positive und negative Tests → Replay/Neustart → erst dann an den Echtlauf anschließen. JSON/INI-Dateien dienen Versionierung und Konfiguration, niemals als Ersatz für durchgesetzte Rechte.

## 4. Nachweise dieses Härtungsschnitts

- `node tools/check-architecture.mjs`: **PASS**, 267 Produktionsdateien und keine gemeldeten statischen Importgrenzenverletzungen.
- `node tools/check-dispatcher-contract.mjs`: **PASS**, neun Eigentümer und 517 geprüfte Quelldateien.
- `node --test tools/check-dispatcher-contract.test.mjs`: **6/6 PASS** inklusive zweitem Aufrufer, Namespace-/Dynamic-Import und fehlender Implementierung.
- `node --test simulation/sandbox-web/dispatch-policy.test.mjs`: **6/6 PASS** inklusive falscher Gate-Zuordnung und ungültiger Eingaben.
- Separate laufzeitnahe Tests: Governance **2/2**, Zielpilot **7/7**, öffentliche Grünsicherheit **1/1**, Weltuhr **1/1**, Erststart **4/4 PASS**.
- `npm --prefix simulation run build`, Build-Fingerabdruck und Projektvertrag: **PASS**.

**Nicht als PASS ausgegeben:** `settlement-growth.test.mjs` und die kombinierte größere Simulationsprüfung wurden in dieser Ausführungsumgebung vor Abschluss abgebrochen. Der durchgängige Gesamtlauf und ein Multi-Seed-30-Tage-Test bleiben offen. Das ist keine Regressionsfreigabe des gesamten Entscheidungssystems.

## 5. Noch vorhandene Architektur-Risiken – ausdrücklich nicht verschwiegen

1. **Zentrales Orchestrierungsmodul:** `server.mjs` bleibt groß; registrierte Besitzer verhindern zusätzliche Direktzugriffe, extrahieren aber noch nicht sämtliche Module in getrennte Pakete.
2. **9 statt alle Aktionen:** Das Register schützt die wichtigsten autonomen Dispatch-Funktionen, nicht alle externen Endpunkte oder jeden Weltbefehl. Bei jeder Erweiterung das Register prüfen.
3. **Source-Scanner statt OS-Sandbox:** Die Architekturtests kontrollieren bekannte statische Importformen. Computed Imports, Reflection und absichtlich schädlicher Quellcode sind damit nicht vollständig isoliert. Die tatsächlichen Rechte liegen weiterhin im WorldStore.
4. **Legacy-Entscheidungsautomatismen:** Siedlungsentwicklung und Gründungsleitung sind weiterhin im regulären Start aktiv; ihre inhaltliche Priorität gegenüber personaler Initiative ist nicht gelöst.
5. **Eko-End-to-End-Wirkung:** Die echten Eko-/Ziel-Effekte über lange Zeit und bei unterschiedlichen Seeds sind noch nicht vollständig nachgewiesen.
6. **Die eine Welt:** Kein zusätzlicher Spielerstand, keine neuen P-Nummer-Welten, keine geänderten Event-IDs. Alte Layoutkennung ist nur Kompatibilität.

## 6. Was als Nächstes *innerhalb desselben Härtungspfads* zu tun ist

1. Alle verbliebenen Dispatch-Funktionen inventarisieren, ihre Schreib- und Leserechte am tatsächlichen WorldStore prüfen und Besitzregister vollständig machen.
2. Die großen `server.mjs`-Verantwortlichkeiten entlang bestehender Funktionen extrahieren, zunächst ohne Semantikänderung; jede Verlagerung durch identische Journal- und Testbelege absichern.
3. Eine gesonderte, isolierte A/B-Abnahme zwischen bestehender Automatik und ungeskripteter Selbstorganisation durchführen; erst dann Standardverhalten migrieren.
4. Vollständige, ununterbrochene Schnellprüfung und anschließend repräsentative Langläufe freigeben. Ohne Nachweis bleibt das Release bewusst nur ein **strukturell getesteter Zwischenschnitt**.

## 7. Nachtrag: nachweislich eingeschränkter Governance-Port

**Stand:** Nach dem ersten Audit; siehe [ZUSTAENDIGKEITSGRENZEN.md](ZUSTAENDIGKEITSGRENZEN.md). Erstmals ist ein Dispatcher nicht mehr im Besitz des rohen Weltobjekts. Governance benutzt nur einen expliziten Port mit kopierten Lesemodellen, gegen die aktuelle Wahl geprüften Akteuren und eng benannten Wahlaktionen. `architecture/blocks.json` verbietet den Import des privilegierten Port-Erzeugers durch andere Produktionsmodule. `tools/check-scoped-authority.mjs` verhindert stilles Öffnen neuer Weltmethoden für Governance.

**Neue Abnahme:** 10/10 zusätzliche Scope-/Negativtests. **Vollständiges QUICK-Profil: 27/27 Schritte und 332/332 Tests PASS in einem ununterbrochenen Lauf.** Runtime-Fingerabdruck, Architektur- und Build-Prüfung ebenfalls PASS. Das beseitigt den oben dokumentierten *früheren* Quick-Blocker; die eigenständige FULL-Regression und der autonome Mehrtagelauf bleiben offen. Keine Aussage über alle übrigen Dispatcher ist damit belegt.

## Erweiterung DEV68f2 — Kausaler Stammbaum (Action & Reaction)
Verbindlicher Entwurf und Domänenmatrix: [ROADMAP_ACTION_REACTION.md](ROADMAP_ACTION_REACTION.md). Bestehende Rechte und Importregeln gelten weiter. `task-liveness.mjs`, `vital-reaction-policy.mjs` und `financial-reaction-policy.mjs` sind schreibfreie Host-Helfer. `garden-policy.mjs` und `resident-task-arbiter.mjs` bleiben Verantwortliche für Gartenaufträge; `furnishing-policy.mjs` für autonome Einrichtung. Neue persistierte Ereignisse sind in f2 nicht eingeführt. Der Entwurf erweitert die Architektur, nicht die Berechtigungen. Weltbeobachtung und individuelles Wissen sind getrennt zu halten.

## DEV68f3a – Ressourcenwahrnehmung
World Core → Ressourcenbestände/Transport/Verpflichtungen → `resource-awareness.mjs` (read-only) → `household-procurement-policy.mjs` (Alpha) → bestehender Procurement-Port → Domain. Wirtschaft → `financial-reaction-policy.mjs` → `task-policy-values.mjs` → vorhandener Arbiter, Livelihood und Mind-Angebote. Keine neue Authority. Diagnose der Logistik ist noch kein automatischer Ersatzplan; siehe Action-&-Reaction-Roadmap.
