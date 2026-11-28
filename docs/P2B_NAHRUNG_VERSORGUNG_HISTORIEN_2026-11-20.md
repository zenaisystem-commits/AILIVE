# P2b / Teil 2 – Lebensmittel-, Liefer- und Angebotshistorien

**Stand:** 20. November 2026 · **Basis:** `AI_Living_World_P2b_Teil1_2026-11-20.zip` (Gartenarchivierung enthalten)

## Tatsächliche Änderung

- **`LifeHistoryArchivedV1`:** Der vertrauenswürdige Host archiviert bis zu 256 alte Lebensmittelbelege pro Schritt ab 384 aktiven Belegen. Die einzelnen Originalereignisse werden im SQLite-Journal nicht gelöscht. Das Archivereignis enthält nur die zu entfernenden Anzahlen und die IDs abgeschlossener Angebote, nicht immer wieder die gesamte Vergangenheit.
- **Nachweisbare Beleg-Identität:** Die aktive Liste bleibt klein; bereits verwendete Lebensmittel- und Angebotsbeleg-IDs werden im kanonischen Zustand weiter exakt vorgehalten und können nicht erneut verwendet werden. Das ist bewusst noch ein wachsendes ID-Register, kein konstant großer Zustand. Für echte Langzeit-Skalierung wäre ein separat geprüftes, indexiertes Belegregister sinnvoll.
- **Stabile Mind-Positionen:** `lifeSeenAt` benutzt nun die globale Anzahl historischer Lebensmittelbelege. Ein offener `EAT`-/`PANTRY`-Intent schützt die Belege seit seiner Registrierung. Der Intent-Abgleich zieht nur den archivierten Offset ab. Kein archiviertes Essen wird als neuer Erfolg gezählt.
- **Soziale Folgen:** Die letzten drei belegten Annahmen/Ablehnungen pro gerichteter Paarbeziehung und jüngere Angebote bleiben als begrenzte Arbeitsevidenz im Archiv sichtbar. Die normalen Sharing-Regeln bekommen diese Evidenz zusammen mit der aktiven Historie. Die letzten 24 Angebote pro Person sowie alle noch offenen Angebote bleiben erhalten. Ältere abgeschlossene Angebote dürfen archiviert werden, wenn mehr als 96 vorliegen.
- **Lieferbilanz:** `supply.history` erhält ebenfalls ein aktives 384/256-Fenster; archivierte `PICKED_UP`-/`DELIVERED`-Mengen werden bei jeder Prüfung mit den noch aktiven Belegen addiert. Die noch laufende Transportaufgabe wird nicht angefasst. Lieferbelege sind ohnehin aus monotonen kanonischen Weltversionen abgeleitet.
- **Kompatibilität:** Neue optionale Archivfelder, keine Migration und kein Reset der bestehenden SQLite-Datei; alte Fachereignisse und aktuelle P07/P06-Seeds bleiben unverändert. Die Archivierung läuft nur über ein internes Hostkommando und ist für NPC-/Mind-Aktionen nicht zugänglich.

## Gezielte Prüfungen

- Kontrollierte Fachaktionen über mehr als **1024 Lebensmittelbelege** und **1024 Lieferbelege**, mit mehreren Archivierungen, Bilanzprüfungen und Sperre alter Beleg-IDs.
- Offene Mind-Cursor und ein isolierter negativer/positiver Erfolgsabgleich nach Archivierung.
- Offene Angebote bleiben unberührt; vorzeitige Archivierung wird verweigert.
- **6 neue gezielte Tests** bestanden; 11 bereits bestehende Fokustests (Lieferung, Sozialhilfe, KI-Abgleich) bestanden separat im gemeinsamen Teil-Lauf. Der Test mit echter P07-SQLite prüft die verweigerte verfrühte Archivierung und einen identischen Journal-Prüfbeleg nach einem Kaltstart.
- TypeScript-Kompilierung erfolgreich; Runtime-Buildfingerabdruck **106 Module OK**; Weltgrenzen und aktuelle Weltprüfung bestanden.

**Ehrliche Nachweisgrenze:** Ein durch den echten SQLite-Host ausgelöstes **positives** Archivereignis mit anschließendem vollständigem Replay sowie ein 72-Stunden-/Mehrseed-Langlauf wurden **nicht** ausgeführt. Die 1024er-Grenzfallläufe stammen von echten Domain-Aktionen in kontrollierten Testzuständen, nicht von einem vollständig autonom entstandenen Tag. Beständig offene Mind-Absichten oder 128 unentschiedene Angebote können weiterhin eine Grenze blockieren; diese werden zum Schutz der Belege/Einwilligung nicht still gelöscht. Die global wachsenden Receipt-ID-Register sind technisch weiterhin ein Skalierungsthema.

## Minimaler Nachtest

```sh
node --test --test-concurrency=1 simulation/sandbox-web/life-history-archive.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/life-social-evidence.test.mjs simulation/sandbox-web/social-food-dispatch.test.mjs simulation/sandbox-web/food-supply-priority.test.mjs simulation/sandbox-web/intent-ledger.test.mjs
node tools/check-runtime-build.mjs
(cd simulation && node scripts/verify-boundary.mjs && node scripts/verify-current-world.mjs)
```

## Nächster klarer Arbeitsschritt

Nach einem gezielten **positiven SQLite-Archivierungs- und Restart-Test** sollten wir prüfen, welche dauerhaft offenen Angebote eine ausdrückliche Ablauf-/Rückzugsregel benötigen. Danach folgen die noch eigenständigen Kontakt-/Zustimmungshistorien und die langfristige Produktionsbilanz. Nicht vorschnell alle Limits oder den gesamten Arbiter umbauen.
