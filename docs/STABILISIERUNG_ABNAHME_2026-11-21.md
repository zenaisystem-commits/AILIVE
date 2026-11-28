# Stabilisierung und Bereinigung – Prüfprotokoll

**Quelle:** Arbeitskopie des vollständigen V8-Projekts. **Gegenstand:** Namens-/Layout-/Weltvertrags-Härtung und einheitlicher aktiver Projektstand. **Keine neue Simulation** und **keine V9-Behauptung**.

## Festgestellte Probleme

- Aktiv verwendete Wohnhaus-Geometrie hieß noch `house-layout-proposal.mjs` und behauptete in der Kopfzeile, inaktiv zu sein. Importpfade in Host, Tests und Renderer widersprachen damit der aktiven Rolle.
- Einstiegspunkte und Dashboard zeigten die persistierte Grundrisskennung `P07` als vermeintlichen Weltnamen. Historische QA-Dateien und überlange README/Übergabe lagen vermischt im Projektroot.
- `HANDOFF_MANIFEST.json` berichtete veraltet eine Grundstücksvermessungsphase und 280 Schnelltests als aktuellen Zustand, obwohl die aktuelle V8 bereits öffentliche Bauten und Begrünungsverträge enthält.
- Der Testläufer konnte bei einigen Testschritten mit `PASS` beendet werden, ohne ihre TAP-Zählung als notwendig zu prüfen. Die Liste der kontrollierten Schritte wurde erweitert. Der zuvor überlastete Controller-Block wurde außerdem in drei explizite, eigenständig begrenzte Gruppen mit jeweils eigenen TAP-Zählungen aufgeteilt.
- Eko A0–A8, Zielpilot und Governance-Automatismen existieren nebeneinander; eine vollständig geschlossene, freie Selbstorganisation ist nicht nachgewiesen. Ein vermeintlich neues Mind-System würde diesen Bestand verdoppeln.

## Geändert

- Aktives Grundriss-Modul funktional nach `settlement-layout.mjs` benannt, alle aktiven Imports korrigiert. **Unverändert:** internes Layoutrevision-String, Seed-Hash, `P06/P07`-Layout-IDs, Welt-ID, Journal und Assets.
- Layoutschema-IDs zentral in `layout-registry.mjs` definiert; ihre aktiven Laufzeitprüfungen laufen über die zentrale Konstante.
- Neue Startbefehle: `--create-world`, `--verify-world`, ebenso `Welt_Anlegen.command` und `Welt_Pruefen.command`. Alte CLI-Aliase bleiben zur Skriptkompatibilität akzeptiert. Alte verwirrende `.command`-Dateien sind aus dem Projektroot entfernt.
- Dashboard-Weltbezeichnung neutralisiert, die programmgesteuerte `layoutId`-API zur Kompatibilität bewusst behalten.
- Alte Berichte, veraltete Roadmap und frühere README/Übergabe nach `docs/archive/prior-reports/` verschoben. Aktuelle README, Übergabe, Architekturregeln und Status sind die einzigen verbindlichen Einstiegstexte.
- `HANDOFF_MANIFEST.json` korrigiert; offener Controller-/Langlauf-Nachweis bleibt ausdrücklich **OFFEN**.
- `tools/check-project-contract.mjs` prüft künftig einheitliche Weltidentität, persistierte Layoutcodes, CLI-Kompatibilität, aktive Dokumente und offene Eko-Abnahme. In Schnellprüfung aufgenommen.

## Abgeschlossene lokale Prüfungen

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| Vor Änderungen: unveränderte V8-Schnell-Baseline | **310/310 PASS**, 19/19 Schritte | `test-reports/2026-11-21T22-25-24-512Z-quick.json` |
| Nach Änderungen: isolierte Erststart-/Grundriss-/Renderer-Zieltests | **12/12 PASS** | `test-reports/stabilisierung-targeted.log` |
| Renderer komplett | **38/38 PASS** | `test-reports/stabilisierung-renderer.log` |
| Bedarfsregeln | **19/19 PASS** | `test-reports/stabilisierung-test-needs.log` |
| Versorgungsgrundlagen | **8/8 PASS** | `test-reports/stabilisierung-test-foundations.log` |
| Gedächtnis-/Beziehungs-/Planungsregression | **35/35 PASS** | `test-reports/stabilisierung-test-regression.log` |
| Eko-/Mind-Claims | **13/13 PASS** | `test-reports/stabilisierung-test-mind-claims.log` |
| Testprozess-Härtung | **4/4 PASS** | `node --test tools/test-process.test.mjs` |
| Controller, Mind, Grundregeln – begrenzte Testgruppe | **84/84 PASS** | `test-reports/controller-shard-unit.log` |
| Realer Zielpilot & Garten-Ziele | **7/7 PASS** | `test-reports/controller-shard-goals.log` |
| Mehrpersonenziele, Gartennachweis & Handlungsangebote | **11/11 PASS** | `test-reports/controller-shard-experiences.log` |
| Architektur, Build-Fingerprint, Weltgrenzen und Projektvertrag | **PASS** | Prüfkommandos im Root |

**Nicht bestanden / unvollständig:** Nach Änderungen endete der ursprüngliche Gesamt-Schnelllauf mit `INTERRUPTED` im Controller-Block: bis dahin 146 berichtete PASS-Prüfungen, von 19 Schritten nur 14 begonnen. Ein separat gestarteter Controller-Gesamtlauf erreichte 40 PASS-Teilprüfungen, wurde jedoch ebenfalls unterbrochen. Daraufhin wurden alle **102 Controller-Tests separat in drei Testgruppen vollständig bestanden** (84 + 7 + 11). Die übrigen noch fehlenden Komponenten (19 + 8 + 35 Prüfungen sowie Grenz- und Weltvertrag) wurden separat bestanden. Somit sind alle 310 Prüfungen des ursprünglichen Schnellprofils **als Einzelbausteine** nachgewiesen; die durchgehend gestartete neue 22-Schritt-Schnellprüfung wurde jedoch erneut mit `INTERRUPTED` abgebrochen (15/22 Schritte begonnen). **Das ist keine ununterbrochene 22/22-Freigabe.** Longrun/Live-Provider wurden nicht gestartet.

## Unveränderte funktionale Grenzen

Kein belegter allgemeiner, offener Eko-Zielzyklus über frei gewählte persönliche Vorhaben. Optionale Lern-/Mind-Schalter bleiben optional; die vorhandene automatische Leitung und Bedarfsliste wird durch diese reine Stabilisierung nicht heimlich entfernt. Echte Kartensektoren über 128×128 und ein autonomer Pflanz-/Pflege-Langlauf fehlen weiterhin.

## Freigabebewertung

**Gezielte Kompatibilitäts-/Namenshärtung und sämtliche Schnelltest-Komponenten separat: BESTANDEN.** **Ununterbrochene 22-Schritt-Schnellprüfung und Langlauf: OFFEN.** Vor Änderungen an autonomer Zielbildung oder Governance zuerst die verbliebenen Controller-Prüfungen in bounded Gruppen abschließen, anschließend vollständige Schnell- und Langzeitprüfung nachziehen. Keine neue Parallelarchitektur bauen.
