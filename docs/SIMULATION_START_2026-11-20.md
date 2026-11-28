# AI Living World – Start und kurzer Live-Nachweis (20.11.2026)

## Ziel

Die vorhandene Simulation real starten und beobachten, statt neue Feature-Tests anzuhäufen. Ausgangsstand: `AI_Living_World_Erlebnisse_Gedaechtnis_2026-11-20.zip`.

## Tatsächlich durchgeführt

- Projekt aus ZIP frisch entpackt; Start über `node launcher.mjs` mit **isoliertem Testdatenbankpfad** auf Node 22.16.0 (Linux). Keine bestehenden Nutzerdaten übernommen.
- HTTP-Antworten `GET /`, `GET /dashboard.js`, `GET /api/state`, `GET /api/clock`, `GET /api/events` geprüft.
- Welt startet mit sechs Bewohnern bei Sim-Minute 480 und setzt sich selbstständig fort (1 Simulationsminute pro Sekunde).
- Bestätigte Positionsänderungen aller sechs Bewohner; unter anderem Jonas (18,28) nach (30,20). Erste kurze Stichprobe: 135 protokollierte Positionsschritte.
- In einem bis Minute 619 gelaufenen Testjournal: 716 `LocalPositionAdvancedV2`, 5 `LifeFoodChangedV1` (darunter bestätigte Mahlzeiten), 1 `LivelihoodCompletedV1`, 24 `PrivateMemoryAddedV2`.
- Operator-Steuerung mit Token: Pausieren bei Minute 617, nach kurzer Wartezeit weiterhin Minute 617; ein expliziter Zwei-Minuten-Schritt führt auf Minute 619, ohne die Pause aufzuheben.

## Bedienung

1. Mac: Ordner entpacken, `Starten.command` öffnen. Erforderlich: Node.js >= 22.13.
2. Browser öffnet auf Mac automatisch bei `http://127.0.0.1:4242`. Sonst die Adresse manuell öffnen.
3. Zum Beschleunigen/Pausieren unter **⚙ Operator** den im Terminal ausgegebenen Token einsetzen.
4. Die Welt lebt selbstständig ohne KI-Key. Für externe KI ist separate, nutzerseitige Konfiguration nötig.
5. Terminal mit `Ctrl+C` beenden. Der lokale SQLite-Stand unter `simulation/data/world.sqlite` wird beim nächsten Start weiterbenutzt (kein Reset).

## Grenzen

- Der automatische Browserstart ist auf Linux nur über Code-/Syntaxprüfung und nicht auf einem echten Mac getestet worden.
- Ein echter Browser-Rendering-Test konnte in der Testumgebung nicht durchgeführt werden; der integrierte Chromium-Browser blockiert Navigation. HTML/JS/CSS wurden vom Server korrekt ausgeliefert, Browserkonsole und visuelle Darstellung sind hier nicht bestätigt.
- Kein Multi-Day-Langlauf, keine vollständige Regression, keine echten Modell-/API-Aufrufe.
