# DEV28 – Studio-Hauptmenü

## Umfang
- Starten.command öffnet ohne Argumente das lokale Studio-Hauptmenü; --run erhält den bisherigen direkten Start.
- Drei Modi: Offline-Alpha, Live-Alpha und getrennte temporäre Experimentierwelt mit Stadtatelier.
- Lokale Bedienung für geordnetes Beenden, Schnell-/Vollprüfung, Startdiagnose, Sicherung und Berichtsexport.
- Freiwillige lokale Provider-Einstellungen über den bestehenden geschützten Einstellungsmechanismus. Kein automatisches Ausführen von KI-Code.
- Lokale HTTP-Steuerung mit Loopback-Bindung, Sitzungstoken, Host-/Origin-Prüfung und fest definierter Aktionsliste. Öffentliche Hosting-Schnittstellen bleiben unverändert.
- Release-Packer erhält Ausführungsrechte der internen Shell-Werkzeuge. Temporäre Testkopien ignorieren Betriebssperren.

## Nachweise
- Studio-Tests: 2/2 bestanden (HTTP-Sicherheitsgegenproben und echter Start über Starten.command, Offline-Alpha, Stopp, temporäre Testwelt, unveränderter Alpha-Spielstand, Diagnose, Sicherung, Bericht und Menüabschluss).
- Zusätzliche Regression: Mac-Start-Skripte unter Linux 3/3 nach Korrektur der Shell-Rechte und Kopierfilter. 21 weitere Tests der kombinierten Regression bestanden; die zwei zunächst fehlgeschlagenen Mac-Skript-Prüfungen wurden anschließend erfolgreich separat wiederholt.
- Bei zusätzlichem Lauf mit gesetzter Betriebssperre bestanden die drei Gateway-Tests und zwei Alpha-Integrationstests; der Gesamtaufruf wurde durch die externe Zeitbegrenzung abgebrochen. Kein vollständiger PASS für diesen Aufruf.
- Architekturprüfung: 319 Produktionsdateien, keine Grenzverletzungen. Runtime-Fingerprint: 127 Module. Projektvertrag bestanden.
- Simulationskern, Mind-Architektur, Renderer und öffentliche Webbereitstellung gegenüber DEV27 unverändert.

## Grenzen
Keine vollständige neue Quick-/Full-Suite, keine echte macOS-/Live-Provider-/Docker-Abnahme. Chromium blockiert die lokale Browsernavigation durch Administratorrichtlinie; daher keine visuelle End-to-End-Abnahme. HTTP- und Prozessintegration sind separat real geprüft. Patch- und Docker-Freigaben verbleiben bewusst in der bestehenden manuellen Terminalprozedur. Das Studio ist lokal, kein öffentliches Admin-Panel. Browser-Tab-Schließen beendet die Welt nicht. Der Schlüssel wird nur bei ausdrücklichem Speichern unverschlüsselt im privaten Benutzerordner abgelegt.
