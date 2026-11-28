# QA – Architektur-Nutzen-Audit vom 22. November 2026

## Ausgangsstand und Umfang

Quellbasis: `AI_Living_World_Stammbaum_Leserechte_2026-11-22.zip`. Eine aktive Welt; keine neue SQLite-Datenbank; keine Änderungen an Domänenereignissen, gespeicherten Identifikatoren, Startflag-Defaults, Bau-/Handelsentscheidungen oder Eko-Zielpolitik. Änderungen nur an gemeinsamer Read-Argumentprüfung, einer Widerrufsprüfung der Wählerberechtigung, Gegenproben und Dokumentation.

## Ausgeführte Prüfungen auf dem geänderten Stand

| Test / Prüfpfad | Tatsächliches Ergebnis | Aussage |
| --- | --- | --- |
| `node tools/test-runner.mjs --profile quick` | **PASS – 31/31 Schritte, 354/354 Tests, 0 Fehler; 93,0 s** | Gesamtes benanntes Schnellprofil wurde in einem Durchlauf abgeschlossen. |
| `node --test ...scoped-world-port.test.mjs ...decision-world-ports.test.mjs ...operational-world-ports.test.mjs` | **20/20 PASS** | Inklusive entzogener Wahlberechtigung und gemeinsamem Leseformat. |
| `node --test ...local-market.test.mjs ...local-market-policy.test.mjs ...operational-world-ports.test.mjs` | **26/26 PASS** | Markt- und Verkaufsverträge, keine vollwertige Verkaufs-Langsimulation. |
| `node --test render/*.test.mjs` | **38/38 PASS** | Rendering-Vertragssuite. |
| `npm --prefix simulation run test:initial-world` | **7/7 PASS** | Welt-Erststart-/Uhr-/Liefer-Integration. |
| `node tools/check-architecture.mjs` | **PASS: 275 Produktionsdateien / 29 erlaubte Modulbeziehungen** | Keine gemeldeten statischen Importverletzungen. |
| `node tools/check-scoped-authority.mjs`, `check-decision-ports.mjs`, `check-operational-ports.mjs`, `check-dispatcher-contract.mjs` | **PASS** | Port-Verdrahtung, exklusive Dispatcher-Besitzer und unveränderte Rechteobergrenzen. |
| `npm --prefix simulation run build` + `node tools/check-runtime-build.mjs` | **PASS** | TypeScript-Build, Runtime-Fingerabdruck, 125 verifizierte Module. |

**Zählweise:** Die einzelnen Suites überlappen teils mit QUICK und werden daher nicht zu den 354 addiert. PASS für QUICK bezieht sich ausschließlich auf das definierte Schnellprofil, nicht auf FULL oder mehrtägige Autonomieläufe.

## Negative Fälle, die mit dieser Änderung geprüft werden

1. Bereits erzeugter Wahl-Handle darf nach Entzug des aktiven Wahlrechts nicht mehr abstimmen.
2. Ein inzwischen nicht mehr wählbarer Kandidat darf auch bei gleichgebliebener Wahlperiode nicht mehr als Ziel einer Stimme akzeptiert werden.
3. Besondere Abfragen mit zwei Identifikatoren bleiben allein in der Entscheidungsschnittstelle; operative Schnittstellen dürfen sie nicht verwenden.
4. Unbekannte Zusatzparameter werden weder in operativen noch in Entscheidungsabfragen toleriert.
5. Bestehende rechtebegrenzte Weltaktionen und gültige Wahlabgaben funktionieren weiterhin.

## Absichtlich nicht als bestanden behauptet

- Vollständiger freier Marktverkaufszyklus mit neuer Lieferung, echtem Verkauf, allen Geld-/Warenbilanzen und kaltem SQLite-Replay: **OFFEN**.
- FULL-Profil, mehrtägige Multiseed-Simulation und vollständige autonome Eko-Pflanz-/Pflegezyklen: **OFFEN**.
- Sicherheit gegen bösartige Module im selben Node-Prozess, dynamische/verschleierte Quellcodeimporte und vollständig domänenspezifische Rollen-/Händlerlizenzen: **KEIN SICHERHEITSVERSPRECHEN**.
- Vollständige Entkopplung des Controllers und sämtliche externe Schnittstellen: **NICHT TEIL DIESER ÄNDERUNG**.

## Freigabe

Freigabestatus: **Gezielte Vereinfachung und Wahlscope-Härtung abgenommen**, nicht „gesamtes Projekt formal sicher“. Der vollständige Release wurde mit `tools/package_release.py` geprüft und vor Auslieferung erneut aus einer frischen ZIP-Entpackung kontrolliert. Siehe [Architektur-Nutzen-Audit](ARCHITEKTUR_NUTZEN_AUDIT_2026-11-22.md).
