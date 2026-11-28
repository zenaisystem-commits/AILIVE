# Alpha 0.1 DEV23 – Quality & Security Web-Update

Basis: AI_Living_World_Alpha_0_1_DEV22_Security_Update.zip. Release-Dateien des Originals: 1506 Prüfsummen, alle korrekt. DEV23 bezeichnet dieses Paket; der lokale Simulationskern und seine interne Versionskennung bleiben DEV22. Keine Änderung an Weltregeln, Persistenz, Agent, Providerkonfiguration oder lokalen Startbefehlen.

## Befunde und Änderungen

- Kein Aufruf des Python-Builtins `exec()` im Host. `asyncio.create_subprocess_exec` startet Node mit festen separaten Argumenten, ohne Shell. Keine Ersetzung durch importlib/ast.literal_eval; die Vertrauensgrenze bleibt der lokal installierte Node und das vertrauenswürdige Projektverzeichnis.
- Alle beanstandeten Identitätsvergleiche in den beiden Produktionsmodulen betreffen `None` bzw. echte JSON-Boolesche Werte; sie bleiben bewusst erhalten. Ein pauschaler Austausch würde `1` als `True` zulassen. Neue Regressionstests für nicht-boolesche Werte und fehlerhafte Origin-Syntax.
- Proxy in Anfrage-/Queryvalidierung, Upstream-Abruf und öffentliche Antwortverarbeitung zerlegt. Reihenfolge von Allowlist, Lesebudget, Hoststatus, Cache, Semaphore und Antwortvalidierung bleibt erhalten. Cursorgrenze und Cachezeit benannt. Ungültige URL-Syntax in Origin-Konfiguration wird verworfen, statt den Start zu verhindern.
- Beide Kernmodule haben vollständige Annotationen aller Funktionsparameter (außer `self`) und Rückgaben. Dynamische JSON-Daten nutzen bewusst `Any`; keine Behauptung einer vollständigen statischen Typprüfung.
- Live-Test-GET-Retry startet mit garantiert zugewiesener Response und wiederholt maximal zweimal bei 429; Sessions werden geschlossen. Live-Suiten werden ohne explizite `REACT_APP_BACKEND_URL` übersprungen. `ALW_PREVIEW_ZIP_NAME` kann den getesteten Downloadnamen überschreiben.
- Toast: `useSyncExternalStore` mit stabilen Store-Funktionen anstelle des manuellen Effects. Seiteneffekte aus dem Reducer entfernt; unbekannte Aktionen behalten den Zustand; Timer für ersetzte Toasts werden gelöscht. Toast-Limit und bisherige Verzögerung unverändert. Store-Tests mit Node ohne Browser.
- CRACO: Entwicklungswarnungen zentral geschützt, verschachtelte Ternary vereinfacht. Benannte Query-Cache-Zeit im React-Einstieg; Wert unverändert.

## Tatsächlich ausgeführte Prüfungen

Umgebung: Linux, Node 22.16.0, Python 3.13.5, FastAPI 0.128.2 (abweichend vom gepinnten 0.110.1), httpx 0.28.1.

| Prüfung | Ergebnis |
|---|---|
| `env -u REACT_APP_BACKEND_URL PYTHONDONTWRITEBYTECODE=1 python -m pytest -q -p no:cacheprovider web-preview/backend/tests` | 104 bestanden, 69 Live-Tests übersprungen |
| `node --test web-preview/frontend/src/hooks/toast-store.node-test.mjs` | 2 bestanden |
| `node --check web-preview/frontend/craco.config.js` und `node --check web-preview/frontend/src/hooks/use-toast.js` | bestanden |
| `node tools/check-architecture.mjs` | 316 Produktionsdateien, 29 erlaubte Kanten, keine Verletzung |
| `node tools/check-runtime-build.mjs` | 127 Module, Fingerprint korrekt |
| AST-Signaturprüfung | Host 3/3 Parameter, 5/5 Rückgaben; Server 16/16 Parameter, 10/10 Rückgaben (ohne self) |
| Eigene einfache McCabe-Zählung | Proxy 8, 19 Zeilen; nicht mit dem externen Scanner gleichzusetzen |

## Offene Gates

Kein erneuter externer Quality-Scan, kein neuer Gesamtscore, keine Dependency-Sicherheitsprüfung. Kein React-Produktionsbuild (Frontend-Abhängigkeiten/Yarn fehlen), kein React-Mount-/Browser-Test, keine öffentliche Live-Bereitstellung und keine Live-URL. Gepinnte Python-Umgebung muss separat geprüft werden. Keine vollständige Simulationsregression, kein mehrtägiger Alpha-Lauf, keine echte Mac-/Docker-/Provider-Abnahme. Das Paket ersetzt keine laufende Veröffentlichung. DEV22-Sicherheitsfreigaben, die vorher ausstanden, gelten nicht pauschal als abgeschlossen.
