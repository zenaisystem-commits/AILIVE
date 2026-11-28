# Architektur-Audit · tatsächlicher Stand der AI Living World

**Datum:** 20.11.2026. **Basis:** `AI_Living_World_P0_Gemeinsame_Aufgaben_Mac_2026-11-20.zip` – letztes in dieser Unterhaltung bereitgestelltes Paket. Der Inhalt wurde ausgepackt und direkt untersucht; das Ergebnis ist kein frei erfundener Neustartentwurf. Die hier ausgeführten Prüfungen und Grenzen stehen im Abschnitt „Prüfnachweis“.

## Kurzurteil

**Behalten und weiterentwickeln. Nicht neu schreiben.** Die Simulation verfügt über einen erheblichen deterministischen Kern mit überprüfbaren Weltaktionen, Ressourcenbilanz, SQLite-Journal, vorhandener Wiederaufnahme und konkreten Bau- und Marktmechanismen. Der vorhandene Umfang ist aber nur bedingt ein Gütesiegel: stark gekoppelte Kernmodule, ein großer WorldStore, zentralisierte Webserversteuerung und langsamer Journal-Kaltstart sind reale Risiken. Eine glaubwürdige autonome Gesellschaft und Stadtentstehung ist **noch kein fertig bewiesenes Produktverhalten**.

## Was im gelieferten Code gefunden wurde

| Befund | Evidenz | Bedeutung |
| --- | --- | --- |
| Geprüfter TypeScript-Kern | `simulation/src`, `simulation/dist`, `runtime-build-fingerprint.json` mit 110 Modulen | Substanzielle implementierte Logik statt einer bloßen UI-Demo |
| Domänenkopplung | 104 TS-Dateien im `src/core`; Importgraph ohne reine `import type`-Kanten mit zyklischen Gruppen der Größe 13, 9 und 2 | Schwierige lokale Änderungen; keine automatische Rechtfertigung für eine Komplett-Extraktion |
| WorldStore als große Zentrale | `simulation/adapters/sqlite.mjs`, ca. 1.608 Zeilen | Persistenz, Domainanbindungen und Replay eng gekoppelt; gezielte spätere Schnittstellenextraktion empfohlen |
| Host als große Zentrale | `simulation/sandbox-web/server.mjs`, ca. 797 Zeilen | HTTP, Startlogik und viele Spielsysteme teilen Kopplungspunkt |
| Veraltete Architekturprüfung | `simulation/scripts/verify-boundary.mjs` | Prüfte alte Bezeichner und fehlende relative Dateien, aber keine vollständigen Modulkategorien |
| Selbstsignierender Mac-Start | `Starten.command` | Bei Fingerabdruckfehler konnte zuvor automatisch neu gebaut und der Fingerabdruck überschrieben werden |
| Doppelte schreibfremde SQLite-Logik | `house-seed-compat.mjs` und `world-identity.mjs` | Mehr als ein direkter SQLite-Kontakt im Host vor dem WorldStore |
| Nicht gestarteter zweiter App-Zweig | `frontend/` und `backend/` im Eingangsarchiv; `launcher.mjs` startet direkt Node/Dashboard | Zusätzliche React-/FastAPI-/MongoDB-Anwendung vergrößerte die Wartungsoberfläche; altes Prüfgate hielt sie künstlich lebendig |
| Dauerhafter Marktverkauf | Übergabe- und Echtlaufberichte; Domain-Kerntests | Marktkern vorhanden, autonomer Käufer-/Verkäufer-Treff im vollständigen Lauf weiter nicht belegt |
| Historisch langsamer Kaltstart | `docs/MARKT_P0_ECHTLAUF_UND_RESTART_2026-11-20.md` | Berichtete ca. 3,5 Minuten bei ~16.000 Journalereignissen. In diesem Audit **nicht erneut** mit demselben großen Spielstand gemessen |

## Umgesetzt – mit bewusst begrenztem Änderungsradius

1. **Architekturmanifest** unter `architecture/blocks.json` mit 13 aktiven Blöcken, zulässigen Importbeziehungen, privilegierten SQLite-Modulen und privaten Aufrufern. Kein INI-Wildwuchs. Ein einzelner Ort für die Regeln.
2. **Checker** `tools/check-architecture.mjs` analysiert produktive statische JS-/TS-Imports ohne neue Laufzeitabhängigkeit; auch TypeScript `.js`-Imports werden ihrem `.ts`-Source-Modul zugeordnet. Ein browserseitiger Asset-Pfad ist ausdrücklich abgebildet. Bewusst keine automatische Umstellung der bereits stark vernetzten Core-Pakete.
3. **Lesender Metadatenadapter** `simulation/adapters/world-metadata.mjs`: Weltidentität, Seed und Tabellenzugang vor dem Schreiben zentralisiert. Die vorhandenen WorldStore- und Replay-Regeln bleiben unangetastet. Keine Save-Migration.
4. **Fail-closed Mac-/Release-Kette**: `Starten.command`, die drei Prüfstarter sowie `tools/package_release.py` führen statische Architektur- und Build-Prüfungen aus. Weder Starter noch Packer dürfen einen fehlerhaften Fingerabdruck still erneuern.
5. **Altlasten entfernt**: ungenutzte Verzeichnisse `frontend/` (React) und `backend/` (FastAPI/MongoDB). Das alte `verify-current-world`-Gate wurde entsprechend auf den tatsächlich laufenden Node-/Dashboard-Pfad umgestellt. **Nicht entfernt:** render-relevante Assets, historische Nachweisdateien, alte Weltversionen in Seeds und persistente Replay-Verträge – hier wäre Löschen riskanter als Behalten.
6. **Tests der Grenzen**: neue negative Tests für Domain→Persistence, direkte SQLite-Verwendung, unzulässige private Module, kaputte Imports und den browserseitigen Renderer-Pfad. Die Gefahr falsch erlaubter Querverbindungen wird früher sichtbar.

## Performance und technische Schulden (priorisierte Risiken)

**1 · Kritischer Spielstand-Neustart:** Das Volljournal-Audit beim Öffnen bleibt teuer. Hier als nächstes gezielt `validateArchive`, Snapshot-Vertrauen, Checkpoint-Seals und Replay-Aufwand mit isolierten DB-Kopien profilieren; Integrität nicht für einen schnelleren Start einfach ausschalten. Ein verifizierter Checkpointpfad könnte helfen, benötigt aber Gegenproben mit manipulierten Journaleinträgen und Kaltstart-Hashes.

**2 · Kernzyklen:** Nach Herausnahme reiner Type-Imports bleiben drei starke Gruppen (13/9/2 Module) im bestehenden Core-Importgraph. Zuerst nach tatsächlicher Änderungshäufigkeit und Laufzeitwirkung priorisieren. Die sicherste erste Trennung sind reine Berechnungen und schmale Datenverträge; blindes Verschieben wäre Risiko ohne gemessenen Performancegewinn.

**3 · Neue Featuregrenzen:** Das Modulmanifest verhindert nicht, dass innerhalb des großen Hosts mehrere Fachregeln direkt aufeinander zugreifen. Längerfristig sollten Versorgungs-, Bau- und Marktkoordinatoren nur bestätigte, schmale „read/plan/submit/result“-Ports besitzen. WorldStore bleibt Eigentümer aller Buchungen.

**4 · Gameplay-Liveness:** Noch fehlt der erste freiwillige Kauf mit echter Kunden-/Verkäuferbegegnung und identischem Neustart/Replay. Damit sind das Trading-Feature und die Priorisierung freiwilliger Arbeit kein geschlossener Alltag.

**5 · KI-/Stadtvision:** Der Mind-Router existiert, aber externe Liveverfügbarkeit, soziale Konsequenzen über Wochen, Besuch/Einzug, neue Grundstücke und autonome Siedlungsentwicklung sind nicht Ende-zu-Ende nachgewiesen.

**Keine gemessene Tick-Beschleunigung durch diese Lieferung behauptet.** Der Importcheck liegt außerhalb des Simulations-Minutenpfads. Die Extraktion des lesenden Weltmetadatenadapters vereinfacht Verantwortlichkeiten, ist aber keine belegte Behebung des 3,5-Minuten-Kaltstarts.

## Entwicklungsstand als Schätzung (keine objektiven Projekt-KPIs)

Die Prozentwerte sind **qualitative Engineering-Schätzungen gegen die jeweilige Zieldefinition**, keine Messwerte aus automatisierten Tests:

| Dimension | Grobe Erfüllung | Begründung |
| --- | ---: | --- |
| Deterministisches Fundament / lokale Engine | 65 % | WorldStore, aktive Bewegungen, valide Aktionen, Wiederaufnahme und begrenzte Ressourcen; Langlauf-/Skalierungsrisiken |
| Spielbarer lokaler Beobachter | 55 % | Dashboard/Chronik/Mac-Start funktionieren in automatischen Prüfungen, echte Safari-/Mac-UX und Performance offen |
| Selbstorganisierender Überlebensalltag | 40 % | Hunger, Wasser, Essen, Arbeit, Garten und Konflikte existieren; mehrere Tage selbsttragender Betrieb nicht bewiesen |
| Individuelle KI / Beziehungen / Erinnerung | 25 % | Teilmechaniken und Gedächtnis, externe Provider- und reichhaltige soziale End-to-End-Dynamik offen |
| Organisches Dorf- und Stadtwachstum | 15 % | Gebäude/Abstimmungen/Rollen als Basis; Besuch, Einzug, zweiter Haushalt und Stadtprozesse fehlen |
| **Verwirklichung der gesamten Produktidee** | **ca. 30 %** | Viel Fundament, aber die emergente Lebenssimulation und die skalierende Nachbarschaft fehlen als beweisbare, integrierte Erfahrung |
| **Weg zu einer außergewöhnlich ausgereiften „fertigen“ Simulation** | **ca. 15 %** | Qualität, Skalierung, Dialogtiefe, UX und langfristige Verhaltensvielfalt noch erheblicher Entwicklungsaufwand |

**Erfolgseinschätzung:** Für eine **kleine, eigenständig spielbare Hof-/Nachbarschaftssimulation** ist die vorhandene Basis gut genug, um weiter darauf aufzubauen (technische Substanz **6/10**, Produktreife derzeit eher **3/10**). Für eine vollständig emergente, langfristig stabile und abwechslungsreiche virtuelle Stadt reicht das aktuelle System noch bei weitem nicht aus. Eine seriöse Erfolgswahrscheinlichkeit in Prozent lässt sich aus einem einzelnen Code-Audit nicht bestimmen; verfügbare Entwicklungszeit, Designqualität und echte Spielerbeobachtung sind noch nicht bekannt. Der zentrale Erfolgshebel ist ein durchgängiger vertikaler Alltag und danach **ein** zweiter Haushalt – nicht weitere 50 Module.

**Entscheidung:** Nicht wegwerfen, nicht neu beginnen, keine pauschalen Configs und keine flächendeckende Repo-Neuordnung. Als Nächstes Kaltstartprofiling und Markt-P0-Abnahme, dann gezielt den kleinsten autonomen Einzug und tatsächliche Interaktion zwischen Haushalten entwickeln.

## Tatsächlich ausgeführte Prüfungen

**Testumgebung:** Linux-Container mit Node.js 22.16.0; das ist kein Safari- oder realer macOS-Grafiktest. **Alle genannten Zahlen stammen aus diesem Auditlauf:**

| Prüfweg | Ergebnis | Scope |
| --- | ---: | --- |
| `npm --prefix simulation run check` – World-Tests | **56/56 PASS** | Bestehende Kern- und Weltregeln |
| Derselbe Check – Foundations | **8/8 PASS** | Soziales / Versorgungsgrundlagen |
| Derselbe Check – Regression | **24/24 PASS** | Gedächtnis, Planung und Beziehungen |
| `node --test tools/check-architecture.test.mjs tools/mac-live-start.test.mjs` | **10/10 PASS** | 7 Architekturtests + 3 Mac-Start-/Diagnosetests, darunter manipulierter Build |
| `npm --prefix simulation run test:local-market` | **14/14 PASS** | Kurze Marktregel-, Geld- und Warenbilanztests |
| `node --test simulation/sandbox-web/world-identity.test.mjs simulation/sandbox-web/p07-firststart.test.mjs` | **9/9 PASS** | Identität / vorhandene und frische P07-Welt |
| `node tools/check-runtime-build.mjs` | **PASS** | 110 TS-Source-/Runtime-Module stimmen überein |
| `node tools/check-architecture.mjs` | **PASS** | 193 produktive Quelldateien, 27 erlaubte Abhängigkeitskanten |
| `python tools/package_release.py …` und ZIP-Integritätsprüfung | **PASS** | Archiv ohne Nutzer-Datenbank, Keys, Logs oder Legacy-App |

Das ist ein sehr gutes Signal für **Regressionstabilität der geprüften Pfade**, nicht für autonome mehrtägige Alltagstauglichkeit. Es wurden **kein neuer 72h-Multiseed-Langlauf**, **kein autonomer Kauf mit Replay**, **keine echte Provider-Abfrage** und **keine reale Mac-/Safari-Oberflächenabnahme** durchgeführt. Die gezielte Architekturänderung erzeugt keine behauptete Tick-Geschwindigkeitssteigerung.
