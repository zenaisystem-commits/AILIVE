# DEV32 – Studio-Forschung & Entwicklung

Basis: DEV31. Erweiterung des lokalen Hauptmenüs, keine neue Weltmechanik.

## Umsetzung
- Neuer Navigationsbereich Forschung mit Arbeitsübersicht, Priorität und Statusfilter; Beobachtung, Fehlerverdacht, Idee und Entwicklungsauftrag. Kontext, Reproduktionsnotiz, nächster Schritt, Ergebnis. Abschluss verlangt einen manuellen Ergebnistext; ist kein technischer Verifikationsstatus. Einträge können archiviert, nicht gelöscht werden.
- Quellverknüpfung aus dem bestehenden Laufbericht, Warnhinweis oder Agentenbefund; beim Anlegen gegen die vorhandene Projektion geprüft. Referenz danach unveränderlich. Rücksprung nur bei noch in den letzten 20 Läufen vorhandener Quelle. Neue freie Notizen auch während des Weltbetriebs möglich.
- Private Projektdatei `.ai-living-world/STUDIO_RESEARCH.json`, Modus 0600, Ordner 0700, schema 1, maximal 300 Einträge und 4 MiB. Atomare Dateiersetzung mit fsync der temporären Datei, Schreibsperre und optimistischer Revision. Ungültige/unsichere Bestände werden nicht überschrieben. Nach Prozessabsturz kann eine Schreibsperre verbleiben; nur nach manueller Prüfung entfernen. Keine verschlüsselte Ablage; keine Schlüssel in Notizen. Keine automatische Datenübernahme in den Coding-Agenten, keine Ausführung oder Freigabe. Notizen werden per textContent dargestellt. Kein automatischer Export, keine Übernahme in Welt-Backups, kein automatischer Transfer zwischen Release-Ordnern. Die private Datei separat bei geschlossenem Studio sichern/übernehmen.
- Vorhandener lokaler Bearer-, Host- und Origin-Schutz gilt auch für neue API; keine öffentliche Web-API geändert. Kein Eingriff in die Betriebssperre der Welt. Neue Prüfsuite in bestehenden Test-Runner aufgenommen.

## Abnahme
- 18/18 gezielte Node-Tests bestanden, 0 Fehler/Skip, ca. 9,7 Sekunden: Studio-Menü, Projektmanagement, Laufberichte, Forschungsablage und Dashboard-Gateway. 5 neue Forschungs-Tests; zusätzlicher echter Start-/Stopp-Test erfasst eine Beobachtung während der Welt läuft und legt danach einen Eintrag mit realem Laufbericht an. Bestehende Sandbox-/Sicherungs-/Wiederherstellungschecks bestanden.
- Gegenproben: Token/Origin, falsche Quellenreferenz, unveränderliche Verknüpfung, veraltete Revision, ungültige Eingaben, Symlink/Hardlink, korrupter Bestand, Schreibsperre, unsichere Rechte, projektbezogene Isolation und Neustart. Keine echte Benutzerwelt verändert.
- Architekturcheck: 324 Produktionsdateien, 29 erlaubte Kanten, keine Grenzverletzung. Runtime-Fingerprint: 127 Module verifiziert. JavaScript-Syntax geprüft.
- Keine visuelle Browserprüfung in diesem Durchgang (lokale Navigation in DEV31 blockiert), keine neue vollständige Quick-Suite, echte Provider, Docker, Emergent, macOS oder mehrtägige Läufe. Kein globaler Security-Scan. Die Oberfläche ist funktional über HTTP und die Betriebsintegration geprüft, aber nicht per Browserklick abgenommen.
