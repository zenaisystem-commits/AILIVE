# DEV29 – Studio & Settings

Basis: DEV28 Studio. Simulationskern und eigentliche Dashboard-Dateien bleiben unverändert.

## Bedienung
- `Starten.command` öffnet das lokale Hauptmenü vor dem Weltstart.
- Gemeinsames originales `dashboard/dashboard.css`; Menü-CSS enthält vor allem Layout und Responsive-Anpassungen. Fünf feste Bereiche: Übersicht, Simulation, Werkzeuge, Einstellungen, Aktivität. Hash-Navigation mit Zurück/Vorwärts, Fokusführung, responsivem Menü, durchgehendem Betriebsstatus, Schnellzugriff auf die laufende Sitzung.
- Wartungsaktionen wechseln in die Aktivitätsansicht; Live-Start ohne konfigurierte Anbieter bleibt gesperrt, mit Direktlink zu den Einstellungen. Eingabe bei fehlgeschlagenem Speichern bleibt erhalten. Veraltete Polling-Antworten können eine neuere Aktion nicht mehr überschreiben.
- Provider-Zugänge liegen pro Projekt in `.ai-living-world/GEMINI` bzw. `RADIUM`. Modus 0700/0600, Eigentümer-/Symlink-/Dateitypprüfung, atomarer Austausch. Keine Rückgabe des Schlüssels in der HTTP-API. Eingabefeld kann nur den gerade eingegebenen Wert sichtbar machen. Änderungen verwenden die Betriebssperre. Umgebungsvariablen gehen vor; CLI verwendet dieselbe Ablage. Expliziter Import alter Benutzer-Einstellungen; kein automatischer Fallback. QA-Freigaben verbleiben im Benutzerordner.
- Private Ablage wird durch Release-Packer, Git-/Docker-Ignore, Projektindex und bekannte isolierte Testkopien ausgeschlossen. Schlüssel sind nicht verschlüsselt; manuelle vollständige ZIPs/Kopien können sie enthalten. Bei Versionswechsel private Ablage lokal übernehmen oder Schlüssel neu eingeben.

## Abnahme
- Erster gezielter Durchlauf: 8/8 Tests (lokale Einstellungen, gemeinsamer Start, tatsächlicher Offline-/Sandbox-Betrieb, Sicherung, Diagnose, Bericht, CLI-Routing).
- Nach weiteren Änderungen: 4/4 gezielte Schlüssel-/HTTP-Tests, einschließlich persistenter Einstellungen über Menü-Neustart, Projekttrennung, explizitem Legacy-Import, Sperre, Nichtoffenlegung und identischer Studio-CSS-Datei.
- Architekturprüfung: 319 Produktionsdateien, 29 erlaubte Kanten, keine Verletzung. Runtime-Fingerprint: 127 Module. Projektvertrag und statische Navigationsprüfung bestanden.
- Browser-Abnahme: Chromium meldet ERR_BLOCKED_BY_ADMINISTRATOR beim lokalen Start; visuelle Darstellung und Bedienung im Browser nicht abschließend verifiziert. Keine realen Provider-Anfragen, keine vollständige Quick-Suite, kein macOS-/Docker-/Emergent-Nachweis.
- Abschließende kombinierte Regression: 29/29 Tests, 0 Fehler, 38,6 Sekunden (Settings, Studio, gemeinsamer Betrieb, Alpha-Launch, Gateway, Mac-Startskript unter Linux und Patch-Verifier).
- Release-Packer mit absichtlich vorhandener privater Testdatei ausgeführt: weder der private Ordner noch der Testwert im ZIP enthalten. 1.529 Prüfsummen verifiziert, Startdatei ausführbar. Es befinden sich keine Testschlüssel im ausgelieferten Projekt.
