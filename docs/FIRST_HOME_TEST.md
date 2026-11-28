# First Home — dein erster eigener Test

Dies ist die eingefrorene Alpha-0.1-Offline-Testbasis. Sie ist kein vollständig abgenommener Stable-Stand. Siehe [Freigabenachweis und bekannte Grenzen](FIRST_HOME_FREEZE.md).

1. Vorhandene Installation und Spielstände separat sichern. ZIP vollständig in einen neuen Ordner entpacken; keine automatischen Migrationen oder Resets.
2. Node.js 22.16 oder neuer verwenden. Auf macOS `Starten.command` doppelklicken; unter Linux `bash Starten.command` im Projektordner. Bei einem blockierten Doppelklick denselben Terminalbefehl verwenden. Lokaler Host auf iOS nicht unterstützt; native Geräteabnahme offen.
3. Studio öffnen, **Hilfe & Sicherheit → Sicherheitsprüfung starten**. Bei blockierendem Fehler nicht fortfahren. Privaten Startlink und Schlüssel nicht teilen.
4. **Simulation → Ohne externe KI starten**, danach Welt öffnen. Kein API-Key nötig. Am Anfang Echtzeit wählen. Keine manuellen Bewohnerbefehle oder Ressourcenänderungen für den Test.
5. Beobachte die sechs Bewohner, Bedürfnisse, Arbeit, Wasser, Nahrung, Finanzen, Beziehungen und Wege. Notiere konkrete Simulationsminute, Bewohner, erwartetes und tatsächliches Verhalten. Freiwillige Entscheidungen und temporäre Engpässe sind keine Fehler an sich.
6. Nach dem ersten Lauf Simulation geordnet beenden, Bestätigung abwarten, Sicherung erstellen. Dieselbe Installation erneut starten und prüfen, dass Zeit, Bewohner, Ressourcen und Tätigkeiten erhalten bleiben.
7. Optional nach bestätigtem Stoppen: **Spielstände & Werkzeuge → Tests & Werkzeuge → Berichte → Testbericht zum Teilen erstellen**. Nur die ausgegebene `ALPHA_TESTBERICHT.json` nach Prüfung teilen. Kein privates Verzeichnis, keine Rohdatenbank, keine Zugangsdaten.

## Abbruchkriterien

Nicht startbar, nicht wiederherstellbar, nachgewiesene unzulässige Buchung, dauerhafte legitime Aktionsblockade oder wiederholter Absturz: Test stoppen und Befund sichern. Hunger oder Geldmangel allein sind keine Diagnose; Ursache prüfen.

Live-LLM separat erst nach Verbindungstest und Budgetprüfung; keine automatische Aktivierung. Native Geräte- und Live-Provider-Abnahme wurden nicht durch die Containerprüfungen ersetzt. Forschung ist nicht der reguläre erste Test.
