# AI Living World – P2b Abschluss: begrenzte aktive Historien, vollständige Belege

**Stand:** 20.11.2026 · **Basis:** `AI_Living_World_P2b_Teil2_2026-11-20.zip`  
**Umfang:** gezielter Abschluss der Archivierungsmechanismen für Lebensmittel, Kontakte und Gemeinschaftsvorlagen. Kein Umbau des Simulationskerns, keine neue Welt, keine Migration existierender `world.sqlite`.

## Änderungen

1. **Kritischer Host-Autorisierungsfehler behoben.** Der interne Befehl `LIFE_ARCHIVE` war im Fachmodell vorhanden, wurde vom zentralen System-Origin-Check aber abgelehnt (`POLICY_DENIED`). Der vertrauenswürdige Host darf ihn jetzt – genau wie die neuen, eng begrenzten `ARCHIVE_CONTACTS` und `COMMUNITY_ARCHIVE` – ausführen. Fachliche Vorbedingungen werden weiterhin im Domain-Modell geprüft.
2. **Lebensmittel: positiver SQLite-Beweis.** `life-history-sqlite-positive.test.mjs` erzeugt echte bestätigte Angebote und Antworten am physisch erreichbaren Küchenvorrat; nach 385 protokollierten Lebensmitteleinträgen archiviert ein gültiger `LIFE_ARCHIVE`-Aufruf 256 alte Belege. Das Ereignis steht im Journal; Vorrat und Abrechnung bleiben gleich. Ein Kaltstart der SQLite-Datei liefert denselben `world.verify()`-Beleg. Die Archivierung selbst wird im Test am echten WorldStore ausgelöst, nicht durch den kompletten Alltags-Dispatcher.
3. **Kontakte V3:** Neues `ContactHistoryArchivedV1` aus `ARCHIVE_CONTACTS`. Frühere, abgeschlossene Kontakte lassen sich aus der aktiven Projektion archivieren. **Offene Kontakte und jeweils acht jüngste Begegnungen pro Personenpaar** bleiben geschützt, die Richtung der Beziehungen und bestehende Erfahrungswerte bleiben bestehen. Archivierte IDs werden nicht wiederverwendet. Nach einer zuvor vollgelaufenen Kontaktliste werden nötigenfalls neue `CONTACT_SEEK`-Gelegenheiten für freie Bewohner wieder angelegt. Ältere Journalereignisse behalten ihre damalige Semantik.
4. **Gemeinschaft:** Neues `CommunityHistoryArchivedV1` aus `COMMUNITY_ARCHIVE`. Nur eindeutig **abgelehnte** Vorlagen ohne laufende Lieferantensuche oder Antwort sind archivierbar. `PENDING`/`APPROVED` und Such-/Antwortbelege bleiben erhalten. Archivierte IDs können nicht neu vergeben werden. Bei echten Händlervorlagen bleibt die laufende Versuchsnummer erhalten, damit eine abgelehnte Suche beim nächsten Versuch nicht wieder bei 1 anfängt. Das externe Lieferantenmodell wird dadurch weder um einen realen Händler noch um Ware ergänzt.
5. **Sicherheit im Handelslesemodell:** Eine allgemeine Gemeinschaftsvorlage mit einem nachgeahmten Händler-Text kann keine neue Handelsversuchsnummer erzwingen. Die Projektion und Einladungsauswahl prüfen die kanonische Händler-ID, bevor sie einen archivierten Versuch berücksichtigen.
6. **Host-Anbindung:** Bestehender SQLite-WorldStore, Event-Anwendung, Replay und die vorhandene minutenbasierte Aufgabenvergabe bleiben die einzige Quelle der Wahrheit. Vorbedingungen der Archivierung greifen deterministisch; offene Vorgänge werden nicht stillschweigend abgeschlossen.

## Gezielte Prüfungen

- Positive SQLite-Lebensmittelarchivierung: **385 echte Belege**, **256 archiviert**, `LifeHistoryArchivedV1` im Journal, identischer Kaltstart-Prüfbeleg.
- Kontakte: **10 bestätigte Begegnungen** bei reduziertem Testlimit; Archivierung, weitere Begegnung und identischer SQLite-Kaltstart. Dazu drei kleinere Grenz-/Schutztests.
- Gemeinschaft: **40 abgelehnte Vorlagen**, **32 archiviert** in zwei Schritten, Händler-Versuchsnummer und identischer SQLite-Kaltstart; negative Prüfung für 24 offene Vorlagen.
- Zusätzlicher Regressionstest für eine gefälschte, abgelehnte Händlerzusammenfassung. **3/3 Tests** in `community-history-archive.test.mjs` bestanden.
- Vorheriger fokussierter Verträglichkeitslauf **16/16 Tests** (Kontakte, Gemeinschaft, Handel/Lieferanten), fokussierter Lebensmittel-/Sozial-/Erinnerungslauf **29/29 Tests**. Nachträglich hinzugekommene Händler-Validierung zusätzlich gezielt geprüft.
- TypeScript-Kompilierung, **106/106 Quell-/Runtime-Paare** und Projektgrenzenprüfung bestanden. Diese Nachweise wurden **nicht** als vollständige Test-Baseline ausgegeben.

## Klare Grenzen / offene Risiken

- **Keine vollautomatische Langlauf-Bestätigung:** Der positive SQLite-Archivierungspfad wurde über den echten WorldStore und echte Fachaktionen belegt; ein End-to-End-Nachweis, bei dem jeder Archivierungsfall automatisch im regulären Host-Minutenlauf ausgelöst wird, steht weiterhin aus. Ebenso fehlt ein 72h-/14-Tage-Mehrseedlauf für diesen Stand.
- **Keine vollständige konstante Speicherbelegung:** Zur Verhinderung von ID-Reuse wachsen Tombstone-Register (`archived.ids` und teils andere verwendete Beleg-ID-Register) weiter. Das vollständige SQLite-Journal wächst ohnehin; später sind robuste, stabile Sequenz-/Indexstrukturen nötig.
- **Nicht beliebig archivebar:** 128 dauerhaft offene Essensangebote, zahlreiche gleichzeitige nicht abgelehnte Gemeinschaftsvorschläge, inaktive aber formal offene Kontakte und Historien anderer Fachbereiche können weiterhin Grenzen erreichen. Kontaktarchivierung umfasst nur den aktiven V3-Kontaktpfad.
- **Versorgung bleibt endlich:** Recycelbares Saatgut sichert noch keine ausreichende Nahrungsproduktion für sechs Personen. Das ist ein eigener Ressourcen-/Wirtschaftsentwicklungsschritt.
- **KI:** Kein Live-Provider-/Kosten-Nachweis in diesem Entwicklungsschritt. Keine Änderung an bestehenden Nutzerwelten oder privaten API-Konfigurationen.

## Dateibereiche

`simulation/src/core/domain-v2.ts`, `domain-contacts.ts`, `domain-community-consent.ts`; zugehöriges `simulation/dist/`; `simulation/adapters/living-core.mjs`, `simulation/sandbox-web/server.mjs`, `settlement-development.mjs`; neue fokussierte Tests unter `simulation/sandbox-web/*history*test.mjs`.

**Nächste fachliche Priorität:** Eine belastbare, quantitativ überprüfte Nahrungsproduktion plus autonome Wahl zwischen Produktion, Beschaffung, eigenen Grundbedürfnissen und Zusammenarbeit. Nicht erneut alle Tests ausführen; pro Änderung einen belastbaren Integrationsfall und nötige negative Regressionen.
