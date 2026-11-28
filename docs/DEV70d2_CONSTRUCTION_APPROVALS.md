# DEV70d2 – Einmalige Bau- und Beschaffungsfreigaben

25.11.2026 | IMPLEMENTATION_IN_PROGRESS / OPT_IN_ONLY / NOT_LIVE_ENABLED

Basis DEV70d, keine neue produktive Welt und kein Reset. Keine SQLite-Datei der aktiven Welt bearbeitet.

## Laufzeitänderung

- `FOUNDER_CONSTRUCTION_APPROVE` und `FOUNDER_CONSTRUCTION_REVOKE` sind gebundene NPC-Aktionen. Ausschließlich Gründer mit freiwilligem aktivem PROCUREMENT-Mandat dürfen eine Freigabe ausstellen. Der Aussteller kann sie auch nach Mandatsverlust zurückziehen. Andere Bewohner oder Gründer dürfen diese Freigabe nicht widerrufen.
- Separater Beleg für `CONSTRUCTION_REGISTER` und `CONSTRUCTION_ORDER`; Systemakteur `world` ist ausschließlich Ausführer. Vorhandene Domänenbedingungen bleiben verbindlich. Der Beleg speichert die kanonischen Projekt-/Zustimmungsdaten einschließlich Standort, Lieferantenangebotsreferenz, Preis, Menge, Haushaltskostenträger und explizitem Kostenlimit. Geänderte Daten, abgelaufene Angebote, fehlende Zustimmung oder fehlende Mittel verhindern Ausführung. Der Ausführungszeitpunkt einer Bestellung wird nicht vorab festgeschrieben.
- Verbrauch geschieht in demselben Reducer-Ereignis wie die registrierte bzw. bestellte Leistung und damit atomar mit dessen Journal-Commit. Bereits ausgeführte Aufträge behalten ihre alte Liefer-/Storno-Semantik. Nach Niederlegung des Mandats bleibt eine bereits ausgestellte Freigabe bis Widerruf oder Ablauf gültig; das ist eine bewusste Implementierungsentscheidung. Maximal 32 aktive Freigaben; Frist höchstens drei Sim-Tage. Abgelaufene Belege werden bei neuer Freigabe bereinigt. Eine noch gültige, aber veraltete Freigabe muss vor Neuausstellung vom Aussteller widerrufen werden oder ablaufen.
- Kein neues Zustandsfeld in alten Journals; `approvals` bleibt optional und verschwindet bei vollständigem Verbrauch. Canonical replay prüft Freigabe und exakten Ereignisinhalt. Keine neue HTTP-Schreibschnittstelle. Bau-Dispatcher behandelt fehlende/veraltete Freigaben als Wartezustand.
- Der bestehende Kostenrahmen ist der Haushalt, keine neue Stadtkasse. Die bereits vorhandene Zustimmung (einschließlich historischer delegierter Regeln) bleibt bestehen. Ein neuer Mehrgründer-Schwellenwert oder Interessenkonflikttest ist NICHT implementiert. Die zusätzlichen Genehmigungen sind noch keine autonome Verwaltungsstrategie. Keine Implementierung für MAP_EXPAND, HIRE_OFFICE_NPC oder ECONOMY_INVEST_CAPITAL; sie bleiben im Opt-in-Profil gesperrt.

## Verifikation

- `npm run test:founder-authority`: 8/8 PASS (6 DEV70d + 2 neue Tests). Echte SQLite-Fixture P06: Lieferantensuche, Angebot, Abstimmung, Registrierung, 14400 Cent Materialreservierung, 12 Bretter geliefert, einmalig abgerechnet; fehlendes Mandat/Zustimmung, Kostenlimit, abgelaufene und widerrufene Freigaben, fremder Widerruf, unveränderter Zustand bei gefälschtem Ereignis, veraltete Terms an isolierter Zustandskopie, Dispatcher wartet, Mandatsniederlegung, Idempotenz und zwei Strict-Reopens geprüft. Nichtgründer-Negativtest ist weiterhin synthetisch (kein tatsächlicher Zuzug). Der Bau selbst wurde nicht bis Fertigstellung durchlaufen.
- `node --test sandbox-web/governance.test.mjs sandbox-web/household-procurement.test.mjs sandbox-web/city-construction.contract.test.mjs`: 9/9 PASS.
- TypeScript 5.8.3 Build erfolgreich (Lockfile 5.9.3, unverändert); sieben statische Prüfungen einschließlich Build-Fingerprint erfolgreich. Keine neuen Abhängigkeiten.
- Keine Vollsuite, kein 72h-Langlauf, keine Live-LLM-Tests, kein vollständiger Berechtigungsaudit und keine produktive Aktivierung.

## Weiter innerhalb DEV70d

1. Journal-Migration auf Basis des bestätigten Genesis-Events; Provenienz muss bei Strict Replay, Snapshot-Suffix, Checkpoint und Import gleichermaßen geprüft werden, bevor Aktivierung möglich ist. Diese Migration ist hier bewusst NICHT umgesetzt: Der bestehende Reducer kennt beim Snapshot-Suffix die ursprüngliche Genesis-Population nicht zuverlässig. Keinen heutigen Einwohnerbestand als Ersatz verwenden.
2. Autonome Mandatsentscheidungen und Freigabe-Anfragen, sichere Host-/Mind-Anbindung, weitere geschützte Vorgänge, Mehrgründer-/Interessenkonfliktregeln. Ausbleibende Freigabe darf auch andere Dispatcher nicht abstürzen lassen.
3. Externe Auftragsannahme vs. freiwillige lokale Ausführung, geschlossener realer Waren-/Lohn-/Verkaufszyklus, Regenwasserinstallation, tatsächlicher Zuzug und integrierte Langläufe. Erst anschließend produktive Aktivierung entscheiden.
