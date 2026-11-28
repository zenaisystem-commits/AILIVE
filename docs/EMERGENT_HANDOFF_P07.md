# Übergabe für Emergent – 20.11.2026

## Welche Version ist in diesem Archiv?

**Aktiv im startbaren Code:** der Projektstand mit Grafikpaket 05 und den aktiven P06-Grundrissänderungen. Seine aktive Quelle heißt `simulation/sandbox-web/house-layout.mjs`.

**Noch nicht integriert:** P07 als neuer struktureller Grundrissentwurf in `simulation/sandbox-web/house-layout-proposal.mjs`. Sein Test liegt nebenan in `layout-proposal.test.mjs`. Die Datei wird vom Server NICHT importiert und ändert deshalb beim normalen Start NICHT die Architektur der laufenden Welt.

**Art Direction:** `docs/assets/STYLE_REFERENZ_TOPDOWN.jpeg`. Die Referenzgrafik ist keine tatsächliche Simulation. Weitere Vergleichs- und Entwurfsbilder befinden sich in `docs/assets/`.

**Auftrag:** `docs/EMERGENT_IMPLEMENTIERUNGSPROMPT_P07.md`.

## Wichtigste technischen Dateien

- Start: `Starten.command` → `launcher.mjs` → `simulation/sandbox-web/server.mjs`.
- Autoritative Welt/Topologie: `simulation/sandbox-web/house-layout.mjs` und `simulation/src/`; Journal in einer evtl. schon vorhandenen `simulation/data/world.sqlite`.
- Vorschlag: `simulation/sandbox-web/house-layout-proposal.mjs`.
- Rendering der startbaren Karte: `dashboard/dashboard.js`, `render/architecture.mjs`, `render/sprite-assets.mjs`, `render/surface-detail.mjs`, `render/lighting-fx.mjs`, `render/figures.mjs`.
- Bilddaten: `render/sprites/` (10 Assets + Ursprungsquellbild unter `docs/assets/`).
- Ältere React-Oberfläche: `frontend/`. Nicht die einzige Startoberfläche, keine zweite Simulationswelt.

## Datenbank-/Kompatibilitätswarnung

**Dieses Archiv enthält absichtlich KEINEN SQLite-Spielstand und keine Zugangsdaten.** P06 wurde zwar als Layoutquelle verändert, aber ein sicherer Wechsel einer bereits existierenden P05- oder älteren SQLite-Welt auf P06 ist bislang nicht durch einen vollständigen Migrationsnachweis abgesichert. P07 ist vollständig **nur ein getesteter Vorschlag**. Bitte bestehende Spielstände nicht in einem ungeprüften Lauf mit der neuen Layoutquelle starten, überschreiben oder heimlich migrieren. Prüfe zuerst die im Journal persistierte tatsächliche Weltgeometrie und entwerfe einen expliziten, verlustfreien Übergang oder eine Versionskompatibilitätsstrategie.

## Schnellprüfungen (keine pauschale Release-Abnahme)

```bash
node --test simulation/sandbox-web/layout-proposal.test.mjs
node --test render/sprite-assets.test.mjs render/surface-detail.test.mjs
```

Kein 72h-Multiseed, kein echter Provider-End-to-End und kein kompletter React-Build als durch diese Übergabe neu geprüft behauptet.
