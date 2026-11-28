# UI-Paket 01 – Lesbare Chronik und scharfe Karte

**Stand:** 20.11.2026 · **Status:** Codeänderungen durchgeführt, gezielte Tests bestanden. **Kein** vollständiger Browser-HTTP-E2E-Test und kein 72h-Langlauf behauptet.

## Änderungen

1. **Chronik korrekt:** `dashboard/semantics.mjs` führt Sim-Zeitformatierung und Ereignislabels als reine Funktionen ein. Nutzt `at` des tatsächlich ausgelieferten Event-Feeds; nur für ältere Daten fällt es auf `simMinute` zurück. Blockierte Wege und nur angeforderte Bewegungen werden **nicht** als Erfolge ausgegeben. Unbekannte Eventtypen erscheinen neutral als „Weiteres Ereignis dokumentiert“ (technischer Typ bleibt im Hover-Titel). Routinebewegungen sind standardmäßig ausgeblendet, per Button einblendbar. Initialer Leerzustand statt leerer Fläche.
2. **Raumplaketten:** Kurze Raumbezeichnungen, vermessene Breite und Kürzung bei Platzmangel; Labels werden **über** Möbeln und Wänden gezeichnet. Keine neue Geometrie und keine fiktiven Gegenstände.
3. **HiDPI/Pointer:** `ResizeObserver`, CSS-Pixel-Koordinaten, geräteabhängige Backing-Store-Auflösung bis 2×; Hitboxen, Drag und Auswahl rechnen ausschließlich mit CSS-Pixeln. Das Rendering nutzt dieselbe Weltprojektion; keine Änderung von Simulation, Bewegung oder Journal.
4. **Mindestmaß Mobil:** einzeiliger Kopf mit kompaktem Operator-Button, durchscrollbare schmale Steuerung, klarerer Chronik-Titel. Kartengröße/Anordnung bleibt vorerst top-down ohne Rendererport.
5. **Menschlichere Statuswerte:** bekannte Scheduleraktivitäten wie `WAIT`, `REST`, `TRAVEL` und `WORK` werden in der Bewohnerliste und dem Inspektor als Klartext bezeichnet; unbekannte bleiben erhalten.
6. **Sichere Assetbereitstellung:** `GET /semantics.mjs` ist zusätzlich zur bestehenden festen UI-Allowlist erlaubt. Ein Pfad zu privaten Dateien wird nicht freigegeben; MIME-Typ und `nosniff` gelten unverändert.

## Tatsächlich ausgeführt

- `node --check dashboard/dashboard.js` und `node --check dashboard/semantics.mjs` und `node --check simulation/sandbox-web/server.mjs`: ohne Syntaxfehler.
- `node --test dashboard/semantics.test.mjs dashboard/clock.test.mjs`: **4/4 PASS**, darunter Uhrzeit `at=481` → „Tag 1 · 08:01“, klare Bewegungs-/Blockadebeschreibung, Plakettenbreiten, Auslieferung von ESM, weiterhin geschützte Uhrsteuerung und Journal-Ticks.
- Separater, **isolierter Chromium-Test** mit HTML/CSS/JS aus den Projektdateien, echter `/api/state`-/`/api/events`-Antwort aus temporärer Testwelt, durch Browsernetzwerksperre gemockter `fetch`-Verbindung: Desktop 1440×920, Mobil 390×844 bei DPR 2; keine JS-Pageerrors, Canvas mobil 364 CSS-Pixel / 728 Gerätepixel, keine horizontale Seitenüberlaufleiste; Routinen-Filter zeigt 12 der zuletzt gespeicherten Karten nach Umschalten; Kachelbewohner per Canvas-Klick und per Liste auswählbar, beide Auflösungen. Dies ist **kein** echter HTTP-Browser-E2E-Test.
- Der Server-API-Smoke mit In-Memory-Welt hatte `/api/health=200` und sechs öffentliche Bewohner; nach sechs Minuten wurden 34 öffentliche Events gemeldet.

## Bewusste Grenzen

- Das laufende Dashboard zeichnet die bisherigen einfachen Möbel und Punktfiguren weiter; hochwertige Figuren/Materialien/Licht folgen in **Paket 02**, nicht in diesem kleinen Fix.
- Vorhandene permanente `requestAnimationFrame`-Schleife ist noch nicht auf bewegungsgetriggerte Frames umgestellt.
- Es wurde weder React gestartet noch Code der Simulationsdomänen geändert.
- Kein Beweis für einen kompletten 72h-Multiseed-Langlauf, kein externer KI-Provider-Test.
- Das Archiv enthält **keinen gespeicherten Nutzer-Spielstand**. Bei Installation über bestehende Projektordner **niemals** `simulation/data/world.sqlite`, `.env.local`, Mind-Keys oder Kontingentdaten ersetzen.

## Start / nächste Aufgabe

```
cd AI_Living_World
./Starten.command
```

Voraussetzung ist Node.js ≥22.13. Beim späteren Einfügen in einen schon benutzten Ordner den gespeicherten Weltstand **unverändert lassen**. Nächster kleiner Umsetzungsschritt: Rendererkomponenten `house2.js` / `lighting.js` nur datengetrieben in eine gemeinsame, sichere Canvas-Zeichenstufe ausgliedern. Keine zweite Welt, keine Abhängigkeit von React/Mongo.
