# Vom Überleben zum Leben – AP06.4–AP06.10 (24.11.2026)

Ziel: Selbstbestimmte Zeit als Ergebnis einer stabilen Versorgung, nicht als verordneter Stundenplan. Ein WorldStore, bestehende IntentQueue, vorhandene Fachdomänen. Kein zusätzliches KI-/XP-/Freizeit-Subsystem. Stillstand und Desinteresse bleiben gültige Ergebnisse.

| Paket | Arbeit | Abnahme |
|---|---|---|
| AP06.4 | Lesendes Zeitbudget und STUDY-Abbruchdiagnostik | 1440 eindeutig klassifizierte Minuten je Bewohner, zusammenhängende Segmente, unbekannte Zeit ausdrücklich markieren; konkrete Abbruchbelege; reproduzierbare Seed-17/41/73-Baseline; identische kanonische Hashes zur AP06.3-Referenz |
| AP06.5 | Gemeinsamer Unterbrechungsvertrag | Host-/kanonische Prüfung konsistent, kein stilles Umgehen legitimer Körperpflege/Ruhe; konfliktbezogene Gegenproben; historische Replay-Regeln erhalten |
| AP06.5b | Bewegungsökonomie | Freiwillige Gegenstandswege nur bei realer Verwendung; Rückgaben erhalten, soziale Annäherungen kausal erfassen; A/B-Zeitbudget und bestätigte Praxis, keine unnötige Beschränkung sinnvoller Wege |
| AP06.5c | Versionierte lokale Autonomie | Bestehenden Landmark als STAY-Kandidat vergleichen, laufende STUDY-Phase gegen soziale Annäherung schützen; Replay V1/V2, A/B-Zeitbudget und Lernkette prüfen |
| AP06.6 | Beiläufige Wahrnehmung | Tatsächliche Sicht entlang Alltagswegen, keine Entdeckung durch Wände, eigene deduplizierte Belege; versionsgebundene Gedächtnisregel |
| AP06.7 | Selbstbestimmte Freizeit | Vorhandene RECOVER/CONNECT-Ziele mit realem Erholungs-/Kontaktbeleg verbinden; freiwilliges Nichtstun gültig; keine bloße Ankunft als Erholung deklarieren |
| AP06.8 | Interessen | Fachkategorien, eigene Erfahrungen, Motivation und Kompetenz getrennt; kontrollierter A/B-Nachweis, auch Desinteresse zulassen |
| AP06.9 | Performance | Entscheidungstakt und Routenkosten messen; erst nach Profiling optimieren, identischer Replay-Vertrag und keine versteckten Zustände |
| AP06.10 | Freie Mehrtage-Abnahme | 6h/24h/72h je drei Seeds, danach 7 Tage; freie kausale Kette Entdeckung–Interesse–Praxis–Kompetenz, legitime Unterbrechungen und stabile Versorgung |

## AP06.4 Messvertrag V1
- `simulation/adapters/activity-audit.mjs`: kompakte lesende Projektion vorhandener Domainzustände. Kein Befehl, kein neues persistiertes Feld. Vertrauenswürdiger In-Process-Host; keine HTTP-/NPC-/LLM-API oder Erweiterung der eingeschränkten Ports.
- `simulation/scripts/activity-budget.mjs`: exklusive Klassifikation des Intervalls [t,t+1). Zustand an der ersten Minutengrenze, Positions-/Kontextänderung bzw. Transit an den Grenzen hat Vorrang. Wegezeit von stationärem Warten auf eine Route getrennt. Danach Pflege, aktuelle Versorgungs-/Arbeitsverpflichtung, geschützte Ruhe, sozialer Kontakt, belegte aktive STUDY-Phase, sonstige Aktion, wartender Intent oder unbestimmter Leerlauf. `EXPLORATION` ist für künftige belegte stationäre Erkundung reserviert; aktuelle ROAM-Bewegungen fallen unter TRAVEL. Keine doppelte Zeitbuchung.
- `REST_WINDOW` bedeutet kanonisch geschützte Ruhe am eigenen Ruhepunkt, nicht beobachteter Schlaf; `DAY_RECOVERY` entsprechend am Tag. `WORK`, `GARDEN`, `SUPPLY`, `SOCIAL_COMMITMENT` sind belegte Bindungen, keine Behauptung über eine ununterbrochene Arbeits-/Gesprächsleistung. Sofortige Ereignisse (z.B. Essen) besitzen in diesem Modell keine erfundene positive Dauer. `WAIT_UNKNOWN` bleibt unbekannt und wird nicht als Freizeit bewertet. Bewegungen innerhalb einer einzelnen Minute ohne Nettoänderung können nicht aus den Stichproben rekonstruiert werden.
- Der Prüfläufer erfasst die sechs Startbewohner; eventuelle spätere Zuzüge sind nicht Teil dieses Messvertrags. Zeitfenster beginnt mit der echten Startminute (480), nicht künstlich um Mitternacht. Jede Kategorie wird als Zähler und zusammenhängende Intervalle mit exklusiver Endminute ausgegeben. Fehlende Samples ergeben UNKNOWN statt erfundener Tätigkeit.
- `auditStudy` ist standardmäßig aus. Für Testwelten protokolliert IntentQueue beim finalen Scheitern den kanonischen Zustand unmittelbar vor dem Terminalereignis. Der Beobachtungspuffer ist auf 512 Einträge zwischen Auslesungen begrenzt, Überlauf explizit; Prüfläufer leert ihn jede Minute und verweigert einen Bericht bei Überlauf. Kanonische Gründe/Events bleiben unverändert. Ablehnungen bei STUDY-Registrierung durch den kanonischen Evidence-Validator werden separat protokolliert. Nicht jede Vorabablehnung ist ein registrierter Versuch.
- `constructionBlock` ist der tatsächliche kanonische Blocker, keine hypothetische Erklärung. Weitere physische und Host-Kontextfelder dienen der Diagnose; sie sind nicht automatisch kausal, wenn mehrere Bedingungen gleichzeitig vorliegen. Kein Vorwand, alle CARE-/REST-Sperren aufzuheben.

## AP06.5 Designvorbereitung
1. `studyPresent` (`domain-cognition.ts`) verwendet `constructionBlock` (einschließlich vorsorglicher CARE-Schwellen und Erholungsfenster). `canStartElective` im Host nutzt teilweise andere Grenzwerte und sperrt laufende Aufgaben. Ergebnis der neuen Auditdaten auswerten.
2. Gemeinsam nutzbare, reine fachliche Prüfung für BEGIN / CONTINUE / SAFE_PAUSE definieren, bestehende kanonische Domäne bleibt Autorität. Host darf zulässige Aktionen anbieten, aber keine kanonischen Sperren umgehen. Kurzzeitiger Schutz darf nur nachweisbar nicht dringende Anforderungen verschieben.
3. Zuerst Konflikt- und Grenzwerttests (akute Bedürfnisse, vorsorgliche Pflege, Ruhe, bereits reservierter Waschraum, Route/Sicht/Objekt, Versorgungsaufgabe, laufende Verpflichtung). Bestehende Intent- und Replay-Verträge nicht ohne explizite Versionierung ändern.
4. A/B-Vergleich mit AP06.4-Berichten bei gleichen Startbedingungen. Erfolgsquote nur zusammen mit Zahl der Versuche und legitimem Abbruch betrachten. Kein bestimmtes Hobby erzwingen.

Zielgrößen (Pilot, keine wissenschaftlichen Normen): 100% zeitliche Abdeckung, 70% STUDY-Abschluss in vergleichbaren Läufen ohne Unterdrückung legitimer Abbrüche, 0 Regelverletzungen, mindestens eine freie kausale Praxis-/Lernkette, 30% weniger CPU-Zeit der Zielsteuerung bei vergleichbarer Last. QUICK/FULL und reale Mac-Abnahme gesondert nachweisen. Standardstart erst nach Abnahme verändern.

## AP06.5 Vertikalschnitt: optionaler Koordinationspilot
- `activity-coordination.mjs`: konservativer STUDY-Preflight anhand der bestehenden kanonischen Sperre, keine neue Bedürfnisformel. Nur aktuelle, stationäre, am Ziel begonnene STUDY-Phasen erhalten Vorrang gegenüber dem optionalen Haushaltsgegenstandsdispatcher; kein Schutz für veraltete oder fremde Absichten.
- `open-coordinated` ist ein Testmodus auf der bestehenden OPEN_CURIOUS/V4-Konfiguration. Keine Änderung der Standardaktivierung oder kanonischer Regeln.
- `movement-audit.mjs`: Bewegungsursprünge aus bestätigten Ereignissen, Ursachen-IDs und vom vertrauenswürdigen Host erfassten Sequenzintervallen des Gegenstandsdispatchers. Kein neuer SQLite-Zugriff außerhalb des Persistence-Adapters. Schritte `MOVED` enthalten nicht den abschließenden `ARRIVED`-Schritt; Zeitbudget und Wegereignisse dürfen nicht gleichgesetzt werden.
- Offen: kanonische fachliche Trennung zwischen vorsorglichen Bedürfnissen, akuten Bedürfnissen und Ruhe; Anreiseabbrüche, autonome lokale Planung und tatsächlicher Nutzen freiwilliger Gegenstandswege. Nicht alle STUDY-Abbrüche sind unberechtigt.

## AP06.5b: Zweckgebundene Haushaltswege
- `open-purpose` (optionale Hostkonfiguration `purposeDrivenProperty`, setzt `coordinateActivities` voraus) verzichtet ausschließlich auf das Anstoßen neuer spekulativer Seifen- und Kerzenausleihen. Der vorhandene Dispatcher hatte keine zugehörige Nutzung: CARE_FINISH stellt Hygiene über die kanonische Pflegeleistung wieder her; das Werkstattrezept besitzt einen separaten Materialtransport. Alte ausgeliehene Gegenstände werden weiterhin physisch zurückgegeben. Kein Eingriff in Eigentum oder bestehende Weltformate.
- Bewegungsaudit V2 erfasst `LocalPerceptionEvaluatedV2` nur bei bestätigtem APPROACH mit Schritttask und Ziel; der vertrauenswürdige Adapter projiziert lediglich Person, Zeit, Wahl, Ziel und Ereignisreferenz, keine Sichtliste, Annäherungsperson oder Stimmung. Neue Ziele bei noch offenem Auditpfad werden als superseded markiert (diagnostisch, kein kanonisches Abbruchurteil).
- Rest-/Sozialwege als nächste Untersuchungsachse: Wiederholung ist ein Indikator, keine automatische Ineffizienz. Schutz der Erholung und echte soziale Kontakte bleiben Voraussetzung. Keine Änderung der kanonischen sozialen Annäherung oder Ruhe-Policy in diesem Schnitt; eine spätere Änderung benötigt explizite Regelversion und Replay-Abnahme.

## AP06.5c – Autonomie V2
- Die allgemeine Landmarkbewertung kann den gegenwärtigen, erreichbaren Landmark als Option mit Weglänge eins aufnehmen; gewinnt er, wird STAY ohne Bewegungstask journalisiert. Keine Veränderung der vorherigen Erholungs-, Yield- oder Sozialversammlungszweige. Keine Annahme, dass jeder STAY Schlaf oder Freizeit bedeutet.
- Dieselbe kanonische kurze STUDY-Beschäftigung, die lokale Planung bereits prüft, sperrt in V2 auch die optionale soziale Annäherung, aber nicht Sichtliste, Stimmung oder den nächsten Wahrnehmungstakt. Die bisherigen kanonischen Ruhe-/Pflegeblocker bleiben wirksam.
- Die Regelversion steht in `localSpace.autonomy.schemaVersion` im kanonischen Startpaket; die Weltkompatibilitätsprüfung erkennt V1 und V2 und verweigert einen expliziten Wechsel an einer bestehenden Datenbank. Standard-Neustart erkennt die gespeicherte Version.
- `open-stable` ist ein expliziter Prüflauf auf der AP06.5b-Konfiguration. Keine automatische Migration/Default-Änderung. Historische Referenzen bleiben unverändert. Vergleich mittels `compare-stable-autonomy.mjs`.

## AP06.6 – Beiläufige Wahrnehmung / Autonomie V3
- `open-aware` übernimmt die Hostkonfiguration von `open-stable`; ausschließlich die gespeicherte Autonomieversion wird von 2 auf 3 erhöht. Memory V4 ist im Haus-Startvertrag Voraussetzung. Historische V1/V2-Welten werden unverändert erkannt; kein automatischer Umstieg.
- `incidentalLandmarkExperience` ist eine reine Projektion eines bestätigten `LocalPositionAdvancedV2`-Schritts, nach der kanonischen Bewegung und vor der obligatorischen privaten Memory-Konsequenz. Kein eigener Befehl, keine neue Datenbank, kein ROAM-Intent erforderlich. Auch Schritte während ROAM können beiläufige Entdeckungen erzeugen. Die vorhandene Kontext-Erinnerung hat an einer Zonengrenze Vorrang; erst ein weiterer Schritt im Kontext kann dort beiläufig entdecken. Keine stationäre Neuentdeckung, kein Durchblick durch geschlossene Türen/Wände, keine fremden Privatbereiche, kein Transit. Nur der bestehende STUDY-Objektkatalog, nicht der ganze Weltinventarbestand.
- Pilot-Aufmerksamkeit: Radius min(physischer Radius, 2 + floor(max(0, physischer Radius - 2) * Neugier / 10)); maximal drei bisher nicht erinnerte sichtbare Objekte pro Schritt, deterministische Entfernung-/ID-Reihenfolge. Die Entscheidung ist eine technische Heuristik, keine validierte menschliche Aufmerksamkeitsformel. Fremde Berichte sind kein eigener Beleg. Ein eigener bestätigter Discovery-Eintrag innerhalb des 48h-Fensters verhindert die erneute beiläufige Aufzeichnung, solange er im begrenzten Arbeitsgedächtnis vorhanden ist. Historische explizite ROAM-Episoden werden nicht umgedeutet. `discovery:incidental:v1` markiert den Ursprung; die existierende STUDY-Projektion liest dieselben strukturierten Objektbelege. Wahrnehmung ist keine Kompetenz, kein Interesse und kein Nutzungsrecht.
- Copy-on-write für neue Schrittfolgen klont den Memory-Pending-Puffer separat; verpflichtende abgeleitete Wahrnehmungs-/Memory-Ereignisse bleiben atomar. Die private Erinnerung ist kein zusätzlicher öffentlicher Feed. Keine neue soziale Annäherungslogik. Aktuelle Ziel- und Bedarfsregeln unverändert.
- Neue Vergleichsauswertung berichtet nur noch erinnerte Episoden aus dem begrenzten Recall. Diese Zahlen sind Untergrenzen, keine vollständige Anzahl aller Entdeckungsereignisse. Kontrollierter Lauf ohne Zielpilot belegt gewöhnliche Bewegung; freie Tagesläufe zeigen die Wirkung auf das Zusammenspiel aller Piloten. Nächster Schritt: AP06.7 tatsächliche RECOVER-/CONNECT-Ausführung und Wartezeitursachen, nicht künstlich erzwungene Freizeit.

## AP06.7 – Selbstbestimmte Freizeit (optionaler Vertikalschnitt)
- `open-leisure` ergänzt `open-aware` um `includeLeisure`; der Standardstart und die bisherigen Modi bleiben unverändert. RECOVER und CONNECT nehmen an der bestehenden persönlichen Zielwahl teil, nicht an einer zweiten Engine. Die vorhandenen kanonischen Ruhe-, Kontakt- und Vorratsregeln bleiben maßgebend.
- REST: tagsüber (420–1290), Energie 43–65, eigenes Bett in maximal 20 Wegschritten, keine konkurrierende Aufgabe; 30 aufeinanderfolgende bestätigte Minutengrenzen mit geschützter Erholung und tatsächlichem Energiegewinn. Ankunft ist kein Abschluss. Keine neue Energieformel. `LEISURE_REST_V1` belegt Startwert und Dauer; der kanonische Prüfer validiert die Voraussetzungen.
- SOCIAL: freiwilliges Angebot nur in geteilter erreichbarer Umgebung mit Sichtlinie, höchstens drei Manhattan-Schritte Abstand, verfügbarer Gegenperson und bestehender Beziehungs-/Kontaktprüfung. Einladung, Antwort und tatsächlicher Kontaktabschluss stammen aus der bestehenden Kontaktdomäne. Kein erfundener Dialog, keine automatische Zustimmung. Direktes LLM-Sprechen für markierte Freizeiteinladungen ist gesperrt.
- Erfolgspause 180 Minuten, Misserfolgspause 30 Minuten. Parameter sind konservative Pilotentscheidungen, keine empirischen Normen. Kein Anspruch auf eine bestimmte Aktivitätsquote. Persönliche Interessen, breitere Erholungsorte und langfristige soziale Entwicklung folgen erst nach der Auswertung.
- Prüfnachweise: siehe `QA_EKO_FREIZEIT_2026-11-24.md`. Zeitbudgetkategorien bleiben Zustandsproxies; Kontaktzeit ist nicht automatisch Gesprächszeit, geschützte Ruhe ist nicht automatisch Schlaf. Kein externer LLM-Lauf.


## AP06.8 – Dynamische Interessen (optionaler Vertikalschnitt)
- Hostprojektion eigener bestätigter Erfahrungen mit sieben Tagen Zeitfenster, acht Quellen je Kategorie, Verfall und begrenztem Einfluss ±12; keine kanonische Kompetenz oder Nutzungsrechte.
- `open-interests` erweitert `open-leisure` um die Interessenbewertung für erlaubte STUDY-/PRACTICE-Kandidaten. Standardstart unverändert.
- Abnahme bisher: 78 gezielte Tests, ein kontrollierter realer Küchen-Beleg mit unverändertem Profil nach Neustart, drei neutrale einstündige freie Läufe. 360-Minuten-Läufe nicht abschließend verifiziert. Ruhe-Diagnostik erweitert, Ursache nicht behoben.
- Nächster Schritt: AP06.9 Messung und Optimierung von Entscheidungskosten, Recall und Verifikation; Ruhefehler reproduzieren; danach AP06.10 Mehrtage-A/B, weitere reale Tätigkeitskategorien und vollständige Regression. Siehe `QA_EKO_DYNAMISCHE_INTERESSEN_2026-11-24.md`.


## AP06.9 – Performance und Stabilisierung
- a: erste reproduzierte Referenz mit zwei Wiederholungen je Seed und getrennten Phasenmessungen PASS; zusätzliche Zähler/isolierte Profile offen.
- b: Abschlussaudit getrennt und wiederholbar, 180 Minuten gegen Direktlauf identisch. Unterbrochene Simulation selbst noch nicht fortsetzbar; nächste Priorität.
- c: räumliche Validierung/Raster; d: Interessen/Recall; e: Replay/SQLite; f: versionierter Entscheidungstakt; g: Erholungs-/Sozialstabilität; h: QUICK/FULL und Mehrtage/Skalierung. Keine dieser Optimierungen bereits umgesetzt.
- QA: `QA_EKO_PERFORMANCE_BASELINE_2026-11-24.md`.

### AP06.9b – Abschnittsabnahme
- Geplante Stop-/Resume-Grenzen und separate Verifikation für deterministische freie Testwelten implementiert. 180 Minuten in 3 Abschnitten mit identischem Proof und Bericht zum historischen Direktlauf; zusätzlicher 12-Minuten-Direktvergleich nach finaler Messkorrektur PASS. Crash-Abnahme/72h offen. Keine produktive Runtime-Änderung. Siehe `QA_EKO_FORTSETZBARE_FREILAEUFE_2026-11-24.md`.
- Als Nächstes AP06.9c: lokale Indizes innerhalb von Validierungsaufrufen benchmarken; längerlebige Caches erst nach Invalidation-Vertrag.

### AP06.9c – Validierungsindizes (Teilabnahme)
- Aufruflokale Indizes umgesetzt, kein neuer Weltzustand. 21 gezielte Tests, sechs gepaarte Kurzläufe mit identischen Proofs. Mikromessung −69,6 %, Vorschub-Median −20,0 %, Gesamtphasen −26,3 % unter Kurzlaufbedingungen. Details: `QA_EKO_RAEUMLICHE_VALIDIERUNG_2026-11-25.md`.
- Nächster Schritt: Rasteraufbereitung/Wegvorschau isoliert messen, Geometrie-Cache nur bei abgesicherter Invalidierung und messbarem Mehrwert; danach AP06.9d. QUICK/FULL und Mehrtage weiterhin offen.

### AP06.9c/d – Aufruflokale Planung und Interessen
- Lokale Rasterwiederverwendung innerhalb einer unveränderten Planungsentscheidung, gemeinsame Filterung/Sortierung der Erinnerungen. 47 gezielte Tests + V4-Integration, 3 freie Kurzläufe mit identischen historischen Proofs, 8 Gates und Build PASS. Mikromessung −80,7 % Planung und −43,4 % Interessenprojektion; keine Gesamtzeit-A/B-Aussage. Siehe `QA_EKO_PLANUNG_INTERESSEN_2026-11-25.md`.
- Recall und Host-Wegvorschau separat vermessen, QUICK/FULL vor weiteren umfangreichen Eingriffen priorisieren. Mehrtage, Crash-Recovery und Mac offen.

### AP06.9d – Recall (Teilabnahme 25.11.2026)
- Aufruflokale Recall-Wiederverwendung, Kopie nach Ranking und Begrenzung, kein neues Weltfeld. 32 gezielte Tests, 5 zusätzliche Wiederholungstests und 4 strikte freie Vergleichsläufe mit identischem Proof. Siehe `QA_EKO_RECALL_OPTIMIERUNG_2026-11-25.md`.
- Nächster Schwerpunkt: AP06.9e Replay und SQLite messen, FULL und Mehrtage abnehmen; keine Verhaltensänderung ohne eigene Version.

### AP06.9e – Signierter Suffix (Teilabnahme)
- Vollständige Suffix-Rekonstruktion nur einmal, unveränderte Beleg- und Folgeereignisprüfung, Snapshot-Serialisierung einmal. 10 gezielte Tests und paarweiser Wiederherstellungsbenchmark −37,3 %. Striktes Gesamtaudit unverändert.
- Nächster Schwerpunkt: längere Suffixe messen, Regeneration stabilisieren, Pilotbetrieb sichtbar machen und Mehrtage-/FULL-Abnahme.
