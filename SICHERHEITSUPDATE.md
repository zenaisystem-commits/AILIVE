# Sicherheitskorrekturen · Alpha 0.1 DEV22 Editor + DEV23 Web-Qualitätsupdate

## Umfang
Der öffentliche Webzugang ist ausschließlich zum Beobachten bestimmt. Die Regeln der Simulation, das Alpha-Profil, lokale Spielstände und der lokale Einstieg `Starten.command` bleiben unverändert. Es gibt keine neue Anmeldung und keinen neuen externen Dienst.

### Öffentliche Web-Vorschau
- Erlaubt sind ausschließlich GET `/api/state`, `/api/events`, `/api/clock` und `/api/health`.
- Alle Schreibmethoden sowie sämtliche anderen API-Routen werden vor dem Kontakt zur Simulation abgelehnt. Auch ein mitgeschickter Operator-Token schaltet sie nicht frei.
- Der Proxy erzeugt und übermittelt keinen Operator-Token mehr. Cookies und Autorisierungsheader von Besuchern werden nicht weitergeleitet.
- Der Weltprozess läuft zusätzlich im nativen Modus `--alpha-observe`, der HTTP-Eingriffe unabhängig vom Proxy blockiert.
- Persönliche Erinnerungen/Beziehungsdetails, das detaillierte Inventar, Integritätsprüfung und interne Betriebsdaten sind nicht öffentlich freigegeben. Die bereits öffentliche Weltprojektion bleibt für Karte und Statistiken sichtbar.
- CORS akzeptiert nur ausdrücklich konfigurierte HTTP(S)-Origins; `*` wird nicht als Freigabe verwendet. Keine Cookies oder Credential-Freigabe.
- Lesebudget: global 30 Anfragen pro Sekunde, maximal 60 im Burst und vier gleichzeitige Anfragen zur Simulation. Kurzer Snapshot-Cache (250 ms); begrenzte Event-Cursor und keine Anfragekörper. Das ist kein Schutz gegen großflächige Netzwerk-DDoS-Angriffe.
- Bei Prozessende kein automatischer Neustart. Der Host beendet und erwartet ausschließlich seinen eigenen Kindprozess; keine globalen `pkill`-/`pgrep`-Befehle. Für den geordneten Journalabschluss gilt nun dieselbe Frist wie beim lokalen Wächter (15 Minuten statt der im ersten Test zu kurzen 30 Sekunden). Ein danach nötiger harter Abbruch wird ausdrücklich als nicht bestätigter Abschluss protokolliert. Die längere Frist ist keine Garantie für einen fehlerfreien Abschluss; ein vollständiger langer Shutdown-Test bleibt offen.
- Operator-Token erscheinen ausschließlich im interaktiven lokalen Terminal, nicht mehr in umgeleiteter Standardausgabe oder neuen Hostlogs. Bereits vorhandene historische Logs werden nicht nachträglich verändert; sie werden nicht ausgeliefert. Tokens sind pro Start neu.

### Lokaler Start
1. ZIP vollständig in einen neuen Ordner entpacken. Bestehenden Spielstand nicht überschreiben.
2. Node.js 22.16+ installieren, sofern noch nicht vorhanden.
3. `Starten.command` öffnen. Für ausdrücklich anbieterfreien Betrieb im Terminal `bash Starten.command --offline` verwenden.
4. Die lokale Beobachtung mit Wächter und geordnetem Abschluss bleibt erhalten. Der lokale Operator kann weiterhin geschützte Lesedaten abrufen. Die bisherigen lokalen Beobachtungsregeln bleiben bestehen.
5. Ctrl+C beendet den Lauf; Abschluss abwarten. Beim nächsten Start wird derselbe lokale Spielstand fortgesetzt. Sicherung nur bei beendetem Lauf: `bash Starten.command --backup`.

Bei umgeleiteter Terminalausgabe wird kein Operator-Token ausgegeben. Auf macOS kann der lokale Browserstart ihn weiterhin im URL-Fragment erhalten; das Dashboard entfernt das Fragment. Keine Tokens in URLs kopieren oder veröffentlichen.

## Enthaltene Webquellen
Das ZIP enthält zusätzlich `web-preview/backend/` und `web-preview/frontend/`. Damit sind auch die Sicherheitskorrekturen des Web-Proxys Bestandteil des Downloads, nicht nur die lokale Simulation. Für den normalen lokalen Start ist dieser Unterordner nicht nötig.

Für einen eigenen Webbetrieb werden Node.js 22.16+, Python 3.11+ und Yarn benötigt. Die hier beschriebenen Konfigurationswerte sind keine Zugangsdaten:
- Backend: `SIM_DIR` = absoluter Pfad zu diesem AI_Living_World-Ordner; `SIM_PORT` = freier interner Loopback-Port; `CORS_ORIGINS` = exakter Browser-Origin (oder leer bei reinem Same-Origin-Betrieb).
- Frontend: `REACT_APP_BACKEND_URL` = öffentlicher Origin, an dem `/api` zum FastAPI-Backend geroutet wird.
- Backend-Abhängigkeiten: `web-preview/backend/requirements.txt`. App-Einstieg: `server:app`, ein Worker. Der Host benötigt dauerhaft beschreibbaren Simulationsspeicher.
- Frontend-Abhängigkeiten: `yarn install --frozen-lockfile`, danach `yarn build` im Frontend-Ordner. Statische Dateien aus `build/` ausliefern; `/api/*` getrennt an das Backend routen.
- Nur die Frontend-Builddateien öffentlich ausliefern, niemals den Projektordner, Datenbanken, Logs oder das Backend-Dateisystem. Node bleibt auf Loopback. Kein paralleler lokaler Start auf demselben Spielstand.
- Die optionalen Entwicklungswerkzeuge/Overlays im React-Projekt sind kein Bestandteil der Sicherheitsfreigabe für eigenen Produktionsbetrieb.

## Grenzen und Testnachweise
Die gezielte Regression wird in `QA_SICHERHEITSKORREKTUREN.md` dokumentiert. Nur tatsächlich abgeschlossene Tests gelten als bestätigt. Keine Aussage über einen nicht identifizierten Produktionsstand; eine bestehende Veröffentlichung wird durch einen ZIP-Download nicht aktualisiert. Echte macOS-Doppelklickabnahme, mehrtägiger Dauerlauf und vollständige Spielsystem-Abnahme bleiben separate Prüfungen.

Das ZIP enthält keine Vorschau-Spielstände, persönlichen Logs, .env-Dateien, API-Schlüssel, alten Downloadarchive oder Laufzeit-Caches. `RELEASE_FILES.sha256.json` enthält Prüfsummen der ausgelieferten Dateien.

## DEV23
Web-Proxy in typisierte Verantwortlichkeiten zerlegt, strikte JSON-Boolesche Prüfungen beibehalten, Live-Testkonfiguration und React-Toast-Store verbessert. Keine Änderung am Simulationskern. Details und Grenzen: `docs/QA_ALPHA_01_DEV23.md`.

## DEV24
Erneute lokale Sicherheits- und Laufzeitabnahme; Watchdog-Stoppfrist beginnt erst nach dem Stoppsignal. Atomare Bereitschaftsmeldung im Host-Test. Offline-AST-Prüfung: `python tools/scan_web_quality.py`. Keine Änderungen an Weltregeln oder Runtime-Kern. Siehe `docs/QA_ALPHA_01_DEV24.md`.
