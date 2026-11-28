# Abnahme – gebundene Modulbefugnisse

**Prüfstand:** Konsolidierter AI-Living-World-Quellbaum mit portiertem Governance-Dispatcher. Keine zweite Welt, keine Änderungen an der TypeScript-Domäne und keine Migration der Weltjournale.

## Gegenstand

- Laufzeitport: `simulation/sandbox-web/scoped-world-port.mjs`
- Berechtigungsobergrenze: `architecture/policies/scoped-authority.json`
- Echter Host-Aufruf: `dispatchGovernance(governancePort)`
- Statische Zugriffsprüfung: `tools/check-scoped-authority.mjs`
- Privater Port-Import nur durch den Host: `architecture/blocks.json`

## Ergebnisse (frischer Arbeitsstand)

| Prüfung | Ergebnis | Nachweis |
|---|---|---|
| Volle benannte Schnellprüfung | **PASS 332/332, 27/27 Schritte** | `node tools/test-runner.mjs --profile quick` |
| Neue Scope-/Bypass-Tests | **PASS 10/10** | 6 Runtime-, 4 statische Tests |
| Bestehende Governance-, Weltuhr-, Erststart-, Gate-Tests | **PASS 13/13** | separater Node-Testlauf |
| TypeScript-Build | **PASS** | `npm --prefix simulation run build` |
| Runtime-Fingerabdruck | **PASS** | `node tools/check-runtime-build.mjs`, 125 Runtime-Module |
| Architekturgrenzen | **PASS** | `node tools/check-architecture.mjs`, 269 Produktionsdateien |
| Dispatcher-Eigentümer | **PASS** | `node tools/check-dispatcher-contract.mjs`, 9 Einstiege |
| Welt-/Projektnamen | **PASS** | `node tools/check-project-contract.mjs` |

### Explizite Negativtests

- Eigenmächtiger Zugriff auf ein anderes Weltmodul wird vom Port unmöglich gemacht beziehungsweise statisch erkannt.
- Fremde Wähler, fremde Kandidaten, abgelaufene Wahlperioden, unerlaubte Aktionen und überzählige Eingabefelder werden abgelehnt.
- Eine stillschweigende Erweiterung der JSON-Policy um Bau- oder Fremdbefehle wird abgelehnt.
- Abweichende Bezirke und Produktkategorien werden von der allgemeinen Scope-Prüfung abgelehnt (Testfall, **keine** neue reale Verkaufsfunktion).
- Ein direkter `dispatchGovernance(world)`-Bypass wird in der statischen Prüfung erkannt.

## Nicht abgenommen

- **Noch nicht alle Dispatcher:** Nach der Governance-Härtung bleiben weitere weltverändernde Zweige zu portieren.
- **Kein End-to-End-Freilauf über 30 Tage:** Das QUICK-Profil enthält ausgewählte Verträge/Integrationstests; FULL und MULTISEED sind nicht abgeschlossen.
- **Keine Kiosk-/Polizeigesetz-Simulation:** Die Beispiele illustrieren den allgemeinen Autorisierungsvertrag. Vorhandene Märkte und Grundstücke behalten ihren schon vorhandenen Domänenprüfpfad.
- **Keine OS-Sandbox:** Fehlerhafte oder feindlich programmierte JavaScript-Module innerhalb desselben Prozesses sind dadurch nicht vollständig gegeneinander isoliert.

## Freigabegrenze

**Struktureller Härtungsschritt für Governance: ja. Vollständige globale Entkopplung: nein.** Die Quelle bleibt in einer einzigen Welt und in der vorhandenen WorldStore-Ereigniskette. Bestehende Spielstände werden weder geändert noch neu erstellt. Bei der nächsten Iteration wird zuerst der nächste bereits vorhandene Dispatcher anhand seiner Weltmethoden und legitimen Aktionen inventarisiert, danach ebenso eng portiert und mit echten Freiläufen geprüft.
