# AI Living World · P0 Fortsetzung: Kundenweg und CPU-Diagnose

**Datum:** 20. November 2026 · **Basis:** P1-Beobachter-ZIP vom 20.11.2026.

## Änderung

- `simulation/sandbox-web/local-market-policy.mjs`: Bei einer tatsächlich angenommenen, noch nicht eröffneten Verkaufsschicht darf ein aktuell hungriger, zahlungsfähiger Bewohner mit passendem Weg **sofort** die bestehende `MOVE_LOCAL`-Aktion in Richtung Theke wählen. Die Auswahl verwendet die bereits geltenden Kriterien (eigener Geldbeutel, aktueller Hunger, kein Essen im Inventar, günstiger als die erreichbare Gemeinschaftsküche, keine andere Tätigkeit, freie Route und ausreichende Restschichtzeit). Der Kauf selbst bleibt ausschließlich eine geprüfte `MARKET_BUY`-Transaktion mit physisch anwesendem Käufer und Verkäufer. Der Ablauf greift bei bereits angenommenen Schichten auch dann, wenn neue Schichtanträge durch den aktiven Mind-Dienst nicht vorgesehen sind.
- Eine **neue** freiwillige Verkaufsschicht wird nicht begonnen, wenn für die Verkaufskraft Hunger über 70, Blasendruck ab 73 oder Hygiene höchstens 43 vorliegt. Bereits angenommene Schichten und ihre Bedürfnisse behalten die bestehenden Domainregeln.
- Die lesende Kaufdiagnose meldet jetzt `travelingBuyers` und `waitingBuyers`. Eine reservierte Kundenroute wird nicht fälschlich als unerreichbarer Markt gemeldet.
- Der Host führt ohne Weltänderungen zeitliche Messwerte pro Bereich: Navigation/Unterbrechung, Bedarf, Versorgung, Markt, Bau, Wasser, Care, Mind/Intent und übrige Engine/WorldStore/SQLite-Zeit. `tools/live-diagnostics.mjs` schreibt sie als `PERFORMANCE` in dasselbe Sitzungslog. Die erwartete Geschwindigkeit von `SIMULATION_SLOW` wird aus dem **tatsächlich eingestellten** Tickintervall berechnet, nicht starr aus dem 1×/2×/4×-Schalter. Kurze Schluss-Samples erzeugen keine eigene falsche Langsamkeitswarnung.

## Ergebnis der tatsächlichen Prüfung

- `npm --prefix simulation run test:local-market`: **9 von 9 bestanden**, darunter neuer Frühweg während Verkäufer-Anreise, Bedarfsgrenze für Schichtübernahme und Käuferstatus unterwegs/an der Theke.
- `node --test tools/mac-live-start.test.mjs`: **2 von 2 bestanden**, enthält persistentes Anlegen/Neustart und den Nachweis von `PERFORMANCE` im Log. **Unter Linux/Node 22.16, kein nativer macOS-Browserlauf.**
- `node tools/check-runtime-build.mjs`: **Build-Fingerabdruck stimmt, 110 Module**. Der TypeScript-Kern und das DB-Schema wurden nicht verändert.
- Der mehrstündige P07-Marktintegrationstest und der gesonderte Konstruktionstest **haben keinen erfolgreichen Abschluss geliefert**; sie dürfen nicht als Abnahme bezeichnet werden. Weder ein neuer vollständiger Haushaltseinkauf noch dessen SQLite-Kaltstart + Journal-Replay wurde in diesem Durchgang bestätigt.

## Mac-Anwendung

1. Das neue Projekt vollständig entpacken. Wenn du bereits eine Welt gestartet hast, **die bisherige** `simulation/data/world.sqlite` samt eventuell vorhandener Begleitdateien vor dem Versionswechsel sicher verwahren und ohne parallele Server wieder in das entsprechende Verzeichnis des neuen Pakets legen. Niemals eine vorhandene Welt überschreiben oder zwei Instanzen auf dieselbe DB starten.
2. `Starten.command` verwenden. `Diagnose_Anzeigen.command` öffnet das neueste `logs/session-*.jsonl`.
3. In den Logs bedeuten `PERFORMANCE.phases[].totalMs` die aufsummierte verstrichene Zeit innerhalb der jeweiligen Host-Politik; `otherMs` ist der übrige nicht in diesen Abschnitten gemessene Anteil inkl. Scheduler, WorldStore und SQLite. Die Zahlen können bei kleinen Stichproben schwanken. `MARKET_CHANGED`, `MARKET_SALES_CHANGED`, `SIMULATION_SLOW` und `ERROR` sind besonders interessant. Die Logdatei enthält begrenzte, pseudonymisierte Diagnosedaten und kann lokale Pfade enthalten; vor Weitergabe prüfen.

**Nächstes Abnahmekriterium:** ein vollständig freiwilliger Kauf in einem normalen P07-Haushalt, bestätigtes `MarketSaleCompletedV1`, identische Bestände und Geldwerte nach Cold-Reopen und vollständigem Replay. Erst danach weitere Dienste aus real gemessenen Bedürfnissen ableiten. Keine automatische Stadterzeugung und keine zweite Welt.
