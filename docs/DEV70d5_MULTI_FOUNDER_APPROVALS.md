# DEV70d5 – Versionierte Mehrgründerfreigaben

25.11.2026 | IMPLEMENTATION_IN_PROGRESS / OPT_IN_ONLY / NOT_LIVE_ENABLED

## Laufzeit

- `FounderAuthorityState.ruleVersion` akzeptiert 1 und 2; expliziter V2-Seed nur für Tests/gewollte Initialisierung. V1 bleibt für vorhandene Journale unverändert. Kein automatischer Profilwechsel.
- V2 speichert je Bauvorgang und Gründer einen Beleg. Maximal 32 gültige Belege insgesamt. Bei Ausstellung muss der jeweilige Gründer ein aktives PROCUREMENT-Mandat besitzen. Jeder widerruft ausschließlich seinen eigenen Beleg. Bestehende Belege bleiben nach Mandatsniederlegung bis Ablauf/Widerruf gültig.
- `CONSTRUCTION_ORDER` ab einschließlich 10000 Cent benötigt zwei verschiedene gültige Gründerbelege mit exakt denselben aktuellen kanonischen Bedingungen und ausreichend hohen Kostenlimits. Unterhalb dieser Schwelle und bei nicht zahlungswirksamer Registrierung genügt ein Beleg. Schwelle vorläufig, nur für Baumaterialbestellungen; keine allgemeine Stadtfinanzregel. Gemeinschaftszustimmung, Finanzierung, Lieferantenangebot und alle Domänenbedingungen bleiben verpflichtend. Alle Belege des Vorgangs werden atomar beim Ausführen verbraucht. Fehlende Zweitfreigabe verwendet den bestehenden Wartezustand FOUNDER_APPROVAL_REQUIRED.
- Expliziter Trusted-root-Aufruf `upgradeFounderApprovalPolicy(worldId)` verifiziert das gesamte bestehende Journal, prüft den State-Hash und schreibt genau ein `FounderApprovalPolicyUpgradedV2`-Ereignis. V1 muss bereits aktiviert sein; keine aktuell gültigen Belege dürfen offen sein. Abgelaufene Belege werden entfernt; Gründerliste und Mandate bleiben erhalten. Idempotenz, Rollback und historischer Replay. Kein NPC-, Mind-, World-Port oder HTTP-Aktivierungspfad. Keine aktive Nutzerdatenbank geändert.

## Interessenkonflikte / Grenzen

- Keine persönliche öffentliche Zuschussaktion oder Stadtkasse vorhanden. Kein künstliches Zuschuss-Subsystem erstellt; `ECONOMY_INVEST_CAPITAL`, `MAP_EXPAND`, `HIRE_OFFICE_NPC` weiterhin fail-closed in V1/V2. Kein allgemeiner Interessenkonfliktmechanismus implementiert. Gemeinschaftsprojekte sind kein persönlicher Zuschuss. Der Vorschlagende darf als Gründer mit Mandat eine von zwei Freigaben ausstellen. Vor einem späteren Zuschuss-/Kreditpfad muss ein kanonisch ermittelter wirtschaftlicher Begünstigter von seiner eigenen Freigabe ausgeschlossen werden (auch indirekte Beteiligungen prüfen); niemals vom Antragsteller behauptete Begünstigtenliste als Autoritätsquelle verwenden.
- Keine autonome Bauzustimmungsstrategie, keine globale Finanzschwelle, keine Freigabe für Warenexporte, kein weiterer Warenzyklus. Default bleibt aus. Kein Vollaudit, Langlauf oder Live-LLM. Nicht alle Betragsgrenzen separat mit echten Baukatalogeinträgen geprüft; 144-Euro-Auftrag als realer V2-Test. Keine zweite produktive Welt.

## Verifikation

- `npm run test:founder-authority`: 20/20 PASS (18 bisherige und 2 neue Szenarien). V2-Integration mit 14400 Cent, 12 Brettern, separaten Freigaben, fehlendem Mandat, doppeltem Signieren, Ablauf, Widerruf, gemischten/veralteten Bedingungen, einmaligem Verbrauch, Stale-/Forged-Event-Prüfung, SQLite-Kaltstart und realer Lieferung. V1-Test weiter erfolgreich und Upgrade mit offenem Beleg blockiert. Upgrade-Integration inklusive Fehler-Rollback, idempotentem Retry, altem Snapshot, signiertem Checkpoint, Export/Import und Kaltstart. Keine tatsächliche Nutzerwelt migriert.
- `node --test sandbox-web/governance.test.mjs sandbox-web/household-procurement.test.mjs sandbox-web/city-construction.contract.test.mjs sandbox-web/livelihood.test.mjs sandbox-web/local-market.test.mjs`: 20/20 PASS.
- TypeScript-Build 5.8.3 (Lockfile 5.9.3 unverändert). Sieben statische Gates bestanden (404 Produktionsquellcodedateien, 129 TS-Module im Build-Fingerprint). Keine neue Abhängigkeit.

## Nächster Schritt

DEV70d6: physische Warenexporte aus realen Beständen, freiwillige lokale Produktion, verbindliche Ausfuhrfreigabe und einmalige Zahlung nach tatsächlicher Übergabe. Vor allgemeiner Aktivierung weiterhin autonome Bauentscheidungen, übrige geschützte Aktionspfade, Regenwasser, Außenbilanz, vollständiger Langlauf und Konfliktregeln bei späteren privaten Zuschüssen.
