# DEV70d – Umsetzung: Gründungsidentität und erste Autorisierungsgrenze

25.11.2026 | **IMPLEMENTATION_IN_PROGRESS / OPT_IN_ONLY / NOT_LIVE_ENABLED**

Basis: DEV70c4, `DEV70c4_PHASE6_FINAL.md`. Kein neuer Pflichtmeilenstein; DEV70d ist noch nicht vollständig abgenommen. Nur eine kanonische Welt. Keine bestehende SQLite-Datei wurde verändert, ersetzt oder zurückgesetzt. Alle Tests sind isolierte temporäre Fixtures, keine zusätzliche produktive Welt.

## Implementiert

- `simulation/src/core/domain-founder-authority.ts`: sechs sortierte, unveränderliche Herkunftsidentitäten aus dem bestätigten Genesis-Seed (nicht aus heutiger Belegung, Amtstitel oder aktueller NPC-Liste). `founderAuthorityVersion:1` ist eine explizite Seed-Option und erfordert exakt sechs Start-NPCs. Alte Seeds erhalten kein zusätzliches Feld im Zustand und behalten die historische Semantik.
- `FOUNDER_MANDATE_SET` / `FounderMandateChangedV1`: gebundener Gründer übernimmt freiwillig einen der Bereiche `PROCUREMENT`, `EXTERNAL_WORK`, `ADMISSION` für maximal drei Simulationstage oder legt ihn selbst nieder (`expiresAt:null`). Ohne Mandat, bei falschem Bereich, bei Ablauf oder Nichtgründer wird die neue Handlung abgelehnt. Mehrere Gründer dürfen einen Bereich übernehmen. Die freiwillige Selbstübernahme und die dreitägige Höchstdauer sind vorläufige Implementierungsentscheidungen, keine endgültigen institutionellen Regeln. Noch keine fremde Abberufung, Amtswahl, Verwaltungsarbeitszeit oder individuelle Budgetvollmacht.
- Zentrale Prüfung vor der kanonischen Domänenaktion und beim Replay: Haushalts-/Cottage-Bestellungen, Werkzeug-/Gemeinschaftswerkzeugbestellung, Möbelbestellung, Regenwasserauftrag, externe digitale Auftragsannahme, Besuchseinladung und verbindliches Zimmerangebot. Vorhandene Domänenbedingungen für Budget, Eigentum, Zustimmung, Waren und physische Machbarkeit bleiben zwingend.
- `CONSTRUCTION_REGISTER`, `CONSTRUCTION_ORDER`, `MAP_EXPAND`, `HIRE_OFFICE_NPC`, `ECONOMY_INVEST_CAPITAL` sind im Opt-in-Profil ohne Freigabebeleg bewusst gesperrt, auch über den Systemakteur `world` und entsprechende Replay-Ereignisse. Die beleggebundene Freigabe und Prüfung, welche Investitionen tatsächlich öffentlich sind, fehlen noch. Diese Aktionen sind im unveränderten Standardprofil nicht zusätzlich gesperrt.
- Bereits gültig begonnene Bestellungen können nach Ablauf/Niederlegung normal geliefert bzw. storniert werden. Keine Herkunftssperre für lokale Käufe, Verkaufsschichten, freiwillige Arbeit, Ernte und weitere interne Aktionen in diesem Filter. Bestehende Haus-/Betriebsregeln gelten weiterhin.
- `founderAuthorityState()` ist ein kopierter, lesender SDK-Zustand am vertrauenswürdigen Weltport, keine neue öffentliche HTTP-Schreibschnittstelle. Die Host- und Mind-Entscheidungswege erhalten noch keine neue Mandatswahl.
- Keine neue Abhängigkeit. Kompilierte Distribution aktualisiert; TypeScript 5.8.3 (vorhandener Compiler; Lockfile verlangt 5.9.3). Build erfolgreich, aber zusätzlicher Build mit exakt gepinnter Version steht aus.

## Abnahme dieses Durchgangs

`npm run test:founder-authority`: 6/6 PASS (Seed-Identität / synthetischer Nichtgründer, Mandatsumfang/Ablauf/Niederlegung, direkter und Replay-Filter, gefälschtes Ereignis im echten Reducer, echte SQLite-Reservierung/Storno/Idempotenz/Kaltstart, Legacy-Replay, echte Lieferung nach 90 Sim-Minuten trotz vorheriger Niederlegung). Die neuen Tests enthalten isolierte Negativ-Fixtures; noch kein echter Zuzug im Opt-in-Profil.

`node --test sandbox-web/governance.test.mjs sandbox-web/household-procurement.test.mjs`: 5/5 PASS (bestehende Regression).

Zusätzlicher Cross-Version-Nachweis: aus DEV70c4-Code erzeugtes temporäres SQLite-Journal mit offenem Lebensmittelauftrag, 5 Events, mit DEV70d-Code kalt geöffnet und streng verifiziert. State-Hash identisch: `1597d9e2d9e8f1f013f311ff6c8ef5a733ebd47e435a98c76ee5fceb08b2eb4c`. Auftragszustand unverändert; neues Profil nicht automatisch aktiviert.

Architektur, Dispatcher-Ownership, Scoped Authority, Decision Ports, Operational Ports und Runtime-Fingerprint geprüft. Keine neuen FULL-/QUICK-Gesamtsuiten, kein Langlauf, kein Live-LLM-Test. Keine Behauptung eines vollständigen Berechtigungsaudits.

## Nächster Umsetzungsschritt innerhalb DEV70d

1. Versionierte, belegbare Aktivierung im vorhandenen Journal aus dessen tatsächlich bestätigtem `WorldInitialized`-Ursprung (kein Ableiten aus aktueller Bevölkerung); Altjournal, Aktivierung, Folgeereignisse, Strict Replay, Kaltstart und Checkpoint prüfen. Ohne eindeutigen Herkunftsbeleg keine Aktivierung. Der bestehende Standard bleibt bis zur Integration unverändert.
2. Auf konkrete Vorgänge gebundene Einmalfreigabe: verantwortlicher Gründer, Mandat, Gegenstand, Kostenträger, Preis/Menge, Frist, Eigentümer-/Betroffenenzustimmung; Freigabe und Verbrauch atomar mit der tatsächlichen Bindung. `world` nur Ausführer. Zunächst Bauprojekt/-bestellung, dann räumliche Entwicklung und Aufnahme; Budget- und Interessenkonfliktprüfung. Unbenutzte/abgelaufene Freigaben behandeln. Genehmigte Ausführung bei anschließendem Mandatsverlust ermöglichen. Das bestehende Gründungs-/Wahlsystem muss separat versioniert werden, keine nachträgliche Änderung alter Wahlbelege.
3. Externe Auftragsannahme vs. freiwillige lokale Ausführung trennen, lokale Beschaffung und Betriebe integrieren, Lohn/Verkauf/physische Lieferung real und bilanziert testen. Bestehendes offenes Regenwasser-Installationsproblem separat reproduzieren und beheben. Neue Ausfallszenarien und Negativtests (Nichtgründer nach tatsächlichem Zuzug, Host, Mind, falsches Budget, Fremdeigentum, stale/doppelte Freigaben). Erst dann produktive Aktivierung entscheiden.
