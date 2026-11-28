# DEV51 – Bewegungs- und Bauanimationen

Basis: DEV50 Alpha Acceptance. Ziel: zuverlässige Darstellung vor Experiment 001, keine Änderung an Bewohnerentscheidungen, Arbeitsminuten, Wegfindungsalgorithmus, Baukosten, Weltzustand oder Persistenz.

## Umsetzung
- `render/motion.mjs`: interpoliert bestätigte orthogonale Schritte, begrenzte Warteschlange (vier Segmente), Bewegungsphase und Blickrichtung pro Segment, keine diagonalen Abkürzungen. Größere Sprünge werden nur bei verfügbaren, zusammenhängenden Journalbelegen interpoliert; bei Lücken, blockierten Kacheln, Rückkehr in den Tab oder Verbindungswiederaufnahme wird die bestätigte Position direkt dargestellt. Gäste nutzen dieselbe Interpolation bei einzelnen bestätigten Schritten. Bei reduzierter Bewegung kein animierter Übergang.
- `render/world-fx.mjs`: symbolischer Baufortschritt (Materialbereitstellung, Fundament, Holzrahmen, Ausbau). Fortschritt ausschließlich aus bestätigten Arbeitsminuten; Pausen halten den Stand fest, abgeschlossene oder abgebrochene Projekte haben kein Baustellenoverlay. Endgültige Gebäude entstehen ausschließlich aus den publizierten Strukturen der Engine. Die Zwischenphasen ändern keine Kollisionsgeometrie.
- `render/figures.mjs`: an Positionsinterpolation gekoppelte Schrittphase; dezente Arbeitspose für gemeldete Aktivität; Werkzeuganimation ausschließlich für den aktuell zugewiesenen Bauarbeiter am tatsächlichen Arbeitspunkt ohne offenes Bewegungsziel. Bei gestoppter Welt oder reduzierter Bewegung keine laufende Arbeitsanimation. Kein neues Werkzeugobjekt im Simulationsinventar.
- Dashboard lokal und öffentlich konsistent angepasst, Renderer-Module gespiegelt. Serveränderung ausschließlich Freigabe des neuen statischen ES-Moduls. Keine Erweiterung der Operator- oder öffentlichen Schreibrechte. Quick-/Full-Prüfkatalog um Animationstests erweitert.

## Prüfungen
- 56/56 Node-Tests: gesamte Renderer-Suite plus Bauprojekt, Bau-Layoutsignal, kooperative Navigation und externe Besucher. Echter bestehender Werkzeugschuppen-Bautest mit pausierter Arbeit, freiwilliger Wiederaufnahme, Abschluss und Replay.
- 1/1 neuer echter HTTP-Integrationstest: Modul wird ausgeliefert, sechs Bewohner und journalisierte Bewegungsschritte aus einer P07-Testwelt, bestätigte Endpositionen, keine durch Darstellung ausgelöste Änderung der Weltversion; lokale/öffentliche Rendererdateien identisch.
- Abschließende gezielte Regression: 12/12 (einschließlich des neuen HTTP-Tests).
- Echter Chromium-Canvas-Smoke mit synthetischen Bauzuständen und realen Renderermodulen: unterschiedliche Animationsframes, orthogonaler Richtungswechsel, Baustellenpause und Entfernen des Overlays bei Fertigstellung. Kein vollständiger Dashboard-Browsertest gegen laufenden HTTP-Server.
- Syntaxprüfung der Dashboard-Varianten, Architektur (342 Produktionsdateien), Projektvertrag und Runtime-Fingerprint (127 Module).

## Grenzen
Die kanonische Welt bewegt Figuren weiterhin in journalisierten Zeitschritten; bei 1× kann zwischen den Schritten entsprechend lange Leerlaufzeit sichtbar sein. Keine Vorhersage zukünftiger Schritte. Bei beschleunigtem Lauf oder Datenlücken sind Positionssprünge weiterhin möglich. Baustellenphasen sind generische, illustrative 2D-Visualisierung und keine separaten kanonischen Bauteile, keine vollständigen individuellen Animationen für Schlafen, Essen, Transport usw. Keine gemessene FPS-Garantie; nicht auf dem Mac des Nutzers geprüft. Vollständige Quick-/Full-Suite, echte Provider, Docker und mehrtägiger Dauerlauf nicht erneut ausgeführt. Vor Experiment 001 kurze visuelle Abnahme auf dem Zielrechner empfohlen.
