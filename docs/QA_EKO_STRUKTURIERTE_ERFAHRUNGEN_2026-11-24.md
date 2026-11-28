# Eko – strukturierte Erfahrungen (24.11.2026)

**Teilabnahme AP01/AP02 – keine vollständige Releasefreigabe.**

## Änderungen
- Opt-in Memory Rule V4 verwendet `entities` im bestehenden privaten Episodenvertrag: `landmark-evidence:v1` und `landmark:<id>`. Referenzen stammen ausschließlich aus bereits bestätigten Erkundungs-/STUDY-Ereignissen. Der sichtbare Radius, Sichtlinien, Kontext und Privatbereiche bleiben maßgeblich. Auch eine Beobachtung ohne sichtbares Objekt trägt den Marker und darf nicht auf Freitext zurückfallen.
- V3 bleibt Standard, historische Entitätensätze werden nicht umgeschrieben. Die Seed-Kompatibilitätsprüfung erkennt V4 bei Neustart und verweigert einen expliziten Wechsel der Speicherregel. Keine zweite Engine, keine neue Weltidentität, keine Änderung an Besitz- oder Arbeitsrechten.
- Werkbank-Motivation und kanonische STUDY-Registrierung verwenden in V4 strukturierte Evidenz. Andere Objekte werden bereits strukturiert erfasst; freie STUDY-Auswahl und praktische Experimente sind noch nicht implementiert.
- `verify-agency-ablation.mjs` erfasst zusätzlich CPU-/Wall-Zeit, Ereignisdelta, physische SQLite+WAL-Größe und vorhandene Dispatcher-Phasen. Diese Daten sind Diagnostik, keine deterministischen Weltwerte. Messung umfasst nur das Fortschalten, nicht Initialisierung, Beobachtung, Replay oder Neustart. Physische Dateigröße ist nicht gleich logischem Journalwachstum. Keine separaten Pfadberechnungszähler oder Langzeitmessung.

## Prüfungen
- Ausgangsstand: 33/33 gezielte Tests (Erkundung, Zielsteuerung, Zielpilot, Domänen-Gedächtnis), Build-Fingerabdruck und Architektur PASS. Historischer QUICK 388/388 stammt aus dem Eingabepaket, nicht aus einem neuen Lauf.
- Neuer Stand: 34/34 gezielte Tests, 15/15 Kompatibilitäts-/Identitäts-/Testläuferprüfungen, 1/1 Messvertragsprüfung PASS. TypeScript-Build mit globalem tsc 5.8.3 (Projekt-Lockfile 5.9.3), Fingerabdruck, Architektur, Dispatcher-Besitz, Scope- und Projektvertrag PASS.
- Historische V3-Laufzeit: freie Erkundung und kontrollierte Arbeits-/STUDY-Folgekette erneut bestanden (2 unterschiedliche Tests), einschließlich Kaltstart und verweigertem Speicherregelwechsel. V4 zweimal bestanden (gezielter Lauf und kombinierter Lauf).
- V4 Integration: Nora Ankunft 637, 25 bestätigte Arbeitsminuten, 2400 Cent; unbezahlte STUDY-Beobachtung 638–641, kein zusätzlicher Lohnbeleg. Kontrollierte Vorbereitung, automatisch ausgeführte Folgeaktivitäten. Private strukturierte Referenz, fremde Erinnerung abgewiesen, vorzeitige Bestätigung abgewiesen, Regelwechsel abgewiesen, SQLite-Kaltstart mit und ohne explizite V4-Option bestanden.
- Kurzvergleich 3 Seeds × 3 Minuten × 3 Modi: 9/9 Arme PASS einschließlich SQLite-Replay; `QA_EKO_STRUKTURIERTE_ERFAHRUNGEN_PERFORMANCE.json`. Die Messung lief in einer gemeinsam genutzten Umgebung mit parallel ausgeführten Tests. Keine belastbare Performanceprognose für mehrtägige Welten.
- Vollständiges QUICK/FULL, freie Entdeckungs-/Experimentierkette, Mehrtage/Mehrseed-Experimentierabnahme, Mac-Browser und externer LLM bleiben offen.

## Nutzung
V4 ausschließlich für bewusst neu erzeugte Testwelten, z. B. `ALW_AI_ENABLED=0 ALW_MEMORY_RULE_VERSION=4 node launcher.mjs --verify-world` (isolierte temporäre Welt, kein OPEN-Pilot in diesem Prüfmodus). Der konkrete Handlungsnachweis: `node --test --test-name-pattern="memory V4" simulation/sandbox-web/resident-exploration.integration.test.mjs`. Kein bestehendes Save löschen.

## Nächste Reihenfolge
Siehe [Entwicklungsplan](PLAN_ENTDECKEN_ZUM_KOENNEN.md).
