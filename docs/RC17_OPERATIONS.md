# RC17 – Single Entry Operations

## Einziger regulärer Start

`Starten.command` (macOS Doppelklick oder `bash Starten.command`). Studio wählt den Betriebsmodus und verwaltet Tests, Sicherung, Wiederherstellung und Einstellungen. Offline bleibt ohne externe KI möglich. Kein zusätzliches Startskript und kein npm-Start.

Entfernt: `Alpha_Starten.sh`, `Alpha_Gemini.sh`, `Alpha_Entwickeln.sh`, `Alpha_Beobachten.sh`, `Alpha_Entwickeln_Pruefen.sh`, `Radium_Starten.sh`, `Welt_Anlegen.sh`, `Welt_Pruefen.sh`, `Bau_Prueflauf.sh`. Die reguläre Sandbox bleibt über das Studio erreichbar. Der separate alte Starten.sh ist durch ein internes, explizites Forschungs-Fixture ersetzt; `Starten_Web.sh` ist kein eigenständiger öffentlicher Einstieg mehr.

Nur Deployment: `bash Starten.command --web` nutzt den bisherigen Python-Webadapter, mit dessen bestehenden Umgebungsvariablen und Abhängigkeiten. Keine zweite Welt oder Dashboard-Quelle. Interne CLI-Optionen für Studio und Automatisierung bleiben erhalten. Historische Forschungsprofile/Tests bleiben ausdrücklich getrennt von der Alpha-Welt; keine bestehende Welt wird migriert oder gelöscht.

## Betriebssperre und Prozessverantwortung

`tools/operation-lock.mjs` ist der gemeinsame exklusive Lease-Baustein. Betriebsmanager, Watchdog, persistenter Launcher, Hosted-Supervisor und Save-Admin besitzen oder übernehmen eine gültige Lease. Delegierte Prozesse lösen die Sperre des Besitzers nicht auf. Bei unsicherem Abbruch bleibt die Sperre zur manuellen Prozessprüfung erhalten. Direkter Engine-CLI-Start ist gesperrt; die Server-Factory bleibt für Tests verfügbar. Der Projektvertrag verhindert die Wiedereinführung der entfernten Startdateien.

## Verifikation

- RC17 vor finaler Startvereinfachung: 40/40 gezielte Start-, Betriebs- und Wiederherstellungstests. Siehe RC17_OPERATION_TESTS.txt.
- Nach finaler Startvereinfachung: 14/14 erneute Start-/Studio-/Lease-Tests, inklusive realem Start, Journalfortsetzung, Sperre und internem Forschungs-Fixture. Siehe RC17_SINGLE_ENTRY_TESTS.txt. Testgruppen überschneiden sich.
- Hosted-Integration 1/1 über den neuen öffentlichen Einstieg: Offline-Start, HTTP-Schreibschutz, Crash/Resume, sauberer Abschluss, Portkonflikt und Parent-Abbruch. Siehe RC17_HOSTED_TEST.txt.
- Autonomer 240-Minuten-Lauf nach Betriebssperrenumbau (vor reiner Shell-/Dokumentationsbereinigung): 17/17 Messpunkte, 1737 Ereignisse, identischer Hash und Cold Reopen wie RC16. Nur wallSeconds unterscheiden sich. RC17_OFFLINE_4H.json.
- Architektur: 440 Produktionsdateien, 0 Runtime-Importzyklen, 155 Runtime-Build-Fingerabdrücke unverändert.
- Packer-Einzeltests 3/3.

## Offene Abnahme

Kein vollständiger Architektur-Freeze: privilegierte System-/API-Zugriffe und alte Bewegungsports separat prüfen. Vollständige Gesamtsuite, TypeScript 5.9.3, aktueller 48h-Freilauf, Garten-/Werkstatt-Langläufe, native Geräte- und Live-LLM-Abnahme bleiben offen. Historische Startanleitungen sind keine aktuellen Anweisungen. Interne Skripte und Module sind keine Sicherheits-Sandbox gegen beliebigen lokalen Code.
