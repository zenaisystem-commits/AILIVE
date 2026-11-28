# UI Release P3 – 2026-11-20

## Ziel
Näher an die festgelegte visuelle Stilrichtung rücken, ohne eine zweite Welt zu erfinden und ohne die Simulationsdaten zu verfälschen.

## Umgesetzt
- **Dashboard-Optik überarbeitet**: dunkle, warme Amber-Oberfläche statt kühler Testoptik.
- **Kartendarstellung aufgewertet**: wärmere Bodenmaterialien, stärkere Tiefe, feinere Texturen, weichere Hofdarstellung, verfeinerte Wände und Fenster.
- **Lichtprojektion verbessert**: Nacht-/Abendlicht nutzt weiterhin Simulationszeit; belegte Räume können über öffentliche Bewohnerpositionen als beleuchtet erscheinen.
- **Statische Dauerschilder reduziert**: Raumplaketten erscheinen nur noch kontextbezogen (Hover bzw. Bezug zum ausgewählten Bewohner), damit die Karte stärker wie eine Szene und weniger wie ein Plan wirkt.
- **Hover-Hinweise ergänzt**: Räume und wichtige Objekte zeigen kontextuelle schwarze Hinweis-Pills.
- **Chronik-/Panel-Look überarbeitet**: stärkere visuelle Kohärenz mit der Zielreferenz.

## Nicht verändert
- Keine Änderung an `world.sqlite`.
- Keine Änderung an Arbiter-Logik oder Simulationsregeln.
- Keine erfundenen Bauobjekte, Wege oder Interaktionen.

## Gezielte Prüfung
- `node --test dashboard/semantics.test.mjs dashboard/clock.test.mjs render/figures.test.mjs render/lighting-fx.test.mjs` → **9/9 bestanden**.
- Isolierter Chromium-DOM-/Canvas-Smoke mit echten Read-Models aus temporärer In-Memory-Welt:
  - Desktop 1536×960, Mobil 390×844 @ DPR 2
  - keine JS-Fehler
  - kein horizontaler Überlauf
  - Screenshots gesichert

## Offene nächste Schritte
- Weitere Annäherung an die Referenz über gezieltere Innenraum-Ausstattung, sofern diese auch im kanonischen Layout vorhanden ist.
- Optional: linke/rechte Seitenleisten strukturell näher an die Zielansicht bringen.
- Sichtbare Absichten/Entscheidungen der Bewohner im Inspector weiter ausbauen.
