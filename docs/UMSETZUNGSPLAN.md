# AI Living World · Umsetzungsplan vom Haushalt zur Stadt

**Ausgangsstand:** 21. November 2026, Commit `c830e9b`. Bewertet wird die aktive Node-/SQLite-Anwendung mit P07 und Canvas-Dashboard.

## Ziel und aktuelle Einschätzung

Sechs Figuren beginnen in einem Haus. Sie können sich versorgen, arbeiten, Beziehungen aufbauen, Gäste empfangen und gemeinsam über ihren Ort entscheiden. Aus belegtem Bedarf und freiwilligen Entscheidungen können weitere Haushalte, gemeinsam genutzte Dienste und später ein kleines Stadtviertel entstehen. Die Spieler können beobachten oder eine Figur begleiten. Sämtliche Weltfakten bleiben im selben Journal. Auch Ablehnung, Knappheit und ausbleibendes Wachstum müssen spielbare und erklärbare Ergebnisse sein.

**Geschätzter Stand der gesamten Vision: rund 45 %.** Das ist eine gewichtete Engineering-Einschätzung anhand der folgenden Abnahmen. Als Anker gelten ungefähr 25 % für erste Mechaniken, 50 % für einen integrierten Ablauf unter kontrollierten Bedingungen, 75 % für wiederholt beobachtetes Verhalten im regulären Spiel und 100 % für die definierte Abnahme. Die Gewichte folgen der Produktvision, in der soziale und räumliche Entwicklung eine große Rolle spielen. Der Wert ist weder eine Schätzung der bereits verbrauchten Entwicklungszeit noch eine statistische Erfolgsquote.

| Kategorie | Stand | Gewicht | Belegt oder implementiert | Abnahme für 100 % dieser Kategorie |
| --- | ---: | ---: | --- | --- |
| Engine, Persistenz und Integrität | 75 % | 12 % | Kanonisches SQLite-Journal, validierte Aktionen, signierte Checkpoints und Tests für manipulierte Historie. | Alte Spielstände und neue Langlaufjournale öffnen, streng abspielen und an kritischen Unterbrechungspunkten fortsetzen. Endzustand und Journalhash stimmen mit der ununterbrochenen Referenz überein. |
| Architektur, Testbarkeit und Laufzeit | 65 % | 13 % | Importmanifest, Build-Fingerabdruck, Regressionen, Laufzeitdiagnostik. Aktive Domänenzyklen und Start-/Tickkosten bleiben messbar. | Modulgrenzen und historisches Replay durch Release-Prüfungen absichern. Reproduzierbare Mehrseed- und Lastläufe erfüllen festgehaltene Budgets für Tick, Kaltstart und Speicher auf Referenzhardware. |
| Autonomer Alltag und Navigation | 60 % | 12 % | Nahrung, Wasser, Hygiene, Garten, bezahlte Arbeit, Nachschub und kooperative Navigation sind im Host verbunden. | 72 Stunden auf P07 mit Seeds 17/41/73 sowie ein 14-Tage-Lauf. Je Bewohner Versorgung, Blockaden und Aufgabenausgänge prüfen. Knappheit führt zu belegten Anpassungen oder sichtbaren Folgen. |
| Wirtschaft, Bau und Einrichtung | 55 % | 10 % | Bau und Materiallogistik im Freilauf, Markt- und Einrichtungsbuchungen in gezielten Szenarien. | Freiwilliger Kauf am regulär gebauten und belieferten Stand, wiederholte Nutzung und konsistente Bestands-, Inventar- und Geldbewegung nach Kaltstart und strengem Replay. |
| Persönlichkeit, Beziehungen und Lernen | 40 % | 13 % | Private Erinnerungen, Persönlichkeitsparameter, Einladungen, bestätigte Treffen und individuelle Vertrauensbelege. | Belegte Erfahrungen verändern spätere Entscheidungen in mehreren vergleichbaren Szenarien. Mindestens eine selbst erprobte Methode verbessert eine Handlung in einer neuen Situation. Beziehungen und Interessen wirken auch bei Ablehnungen und über mehrere Spieltage. |
| Nachbarschaft und Governance | 40 % | 10 % | Freiwilliger erster Einzug und Leitungswahl historisch beobachtet. Eigenständige Versorgung eines zweiten Haushalts im vorbereiteten Test. | Freier zweiter Haushalt nach nachvollziehbarer Aufnahme und Bauentscheidung, mindestens ein voller Tag eigenständiger Versorgung, ein gemeinsamer Dienst und eine nachgewiesene Amtsentscheidung nach Wahl. |
| Stadt und Skalierung | 10 % | 20 % | Grundstücks-, Bau- und Zuständigkeitsregeln sind ein Ausgangspunkt. Der Betrieb mehrerer Quartiere ist offen. | Referenzziel für eine erste kleine Stadt ist ein 14-Tage-Szenario mit mindestens zehn Haushalten, zwei verbundenen Quartieren und drei genutzten Diensten. Ressourcen, Wege, Zuständigkeiten und Speicherbudgets bleiben überprüfbar. |
| Beobachter, Spielerbegleitung und Release | 55 % | 7 % | Karte, Chronik, Bewohneransicht, Steuerung und Mac-Starter sind vorhanden. Für den Cloud-Host sind Dashboard und Zustands-API geprüft. | Bau, Markt, Begegnung und Aufnahme lassen sich in Chrome und Safari auf macOS per Maus und Tastatur verfolgen. Spielerbegleitung, Aktualisieren und Wiederöffnen erhalten einen konsistenten Fokus. |
| Optionale KI-Anbindung | 30 % | 3 % | Router, validierte Intentionen, Limits, private Kontexte und Mock-Nachweis für den Essenszyklus. | Ein zustimmungsbasierter Provider-Test prüft Kostenlimits, ungültige Antworten und Ausfall. Weltaktionen bleiben autorisiert und der Alltag läuft mit lokalen Regeln weiter. |

Belege und offene Gates stehen im [Architektur-Audit](ARCHITEKTUR_AUDIT_2026-11-20.md), im [Marktbericht](MARKT_P0_ECHTLAUF_UND_RESTART_2026-11-20.md), im [Governance-Audit](P07_GOVERNANCE_FREERUN_AUDIT_2026-11-21.md), im [Bericht zu persönlichen Außenkontakten](P07_SOCIAL_GROWTH_2026-11-21.md) und in der [Roadmap](ROADMAP.md). Die Cloud-Baseline am Ausgangscommit hatte 89 bestandene Kerntests. Die aktuelle Codebasis enthält bereits ein variables Aufenthaltsfenster für zugesagte Besuche. Der ältere Bericht über eine feste 15-Minuten-Grenze erklärt den aktuellen Freilauf daher nur eingeschränkt.

## Wahrscheinlichkeit, die Vision aus dieser Basis zu erreichen

Die Spannen sind bedingte Einschätzungen für Planung. Vorausgesetzt sind kontinuierliche Arbeit durch ein bis zwei erfahrene Entwickler, Zugriff auf ein macOS-Prüfgerät und regelmäßige Spieltests. Der Zeitrahmen beginnt mit priorisierter Umsetzung.

| Lieferziel | Horizont | Einschätzung | Entscheidend |
| --- | --- | ---: | --- |
| Robuste, lokal spielbare Hofsimulation mit geschlossenem Alltag und Handel | 3–6 Monate | **75–90 %** | Die Teilsysteme existieren. Mehrtägige Versorgung, Kontinuität, freiwilliger Handel und Bedienung sind die wesentlichen offenen Abnahmen. |
| Glaubwürdig wachsende Nachbarschaft mit mehreren Haushalten | 9–15 Monate | **50–70 %** | Der zweite Haushalt muss im freien Spiel entstehen und dauerhaft am gemeinsamen Alltag teilnehmen. Soziale Entscheidungen und Versorgung greifen hier aufeinander. |
| Kleine autonome Stadt nach dem oben definierten Referenzziel | 18–30 Monate | **25–45 %** | Navigation, Ökonomie und soziale Dynamik müssen bei vielen Akteuren stabil bleiben. Die sinnvollste Skalierungsarchitektur hängt von noch fehlenden Lastmessungen ab. |

Der vorhandene WorldStore und die P07-Mechaniken tragen die nächsten beiden Ausbaustufen. Die Schätzung zur Stadt steigt erst, wenn ein zweiter Haushalt frei entsteht, beide Haushalte einen gemeinsamen Dienst tatsächlich nutzen und der 14-Tage-Lauf Vorhersehbarkeit bei Laufzeit und Ressourcen zeigt.

## Reihenfolge der Umsetzung

| Meilenstein | Konkrete Arbeit | Abnahme und Abhängigkeit |
| --- | --- | --- |
| **1 · Freilauf und Grenzen, erste Iteration** | Seed 17 auf dem Ausgangscommit reproduzieren. Bei Außenbesuchen Gastgeberkontakt, Bereitschaft, verfügbare Ziele und echte Peer-Begegnungen verfolgen. Sofort bestätigbare Begegnungen vor konkurrierenden Anläufen berücksichtigen und Anläufe auf das aktuelle Besuchsfenster begrenzen. Den Architekturcheck für importierten Buildcode ohne zugehörige TypeScript-Quelle schärfen. | Vergleich gleicher Startbedingungen. Ein positiver und ein negativer Weg-/Begegnungsfall, Gäste- und Rollenrechte sowie Kaltstart und Replay. Unterhalb des Freilauf-Gates separat ausweisen, was nur gezielt belegt ist. |
| **2 · Alltag, Kauf und Laufzeit, nächste 2–6 Wochen** | Marktschichten, erreichbare Zielkacheln, Geld und Waren über den realen Tageslauf messen. Genau den dominierenden Engpass korrigieren. Messwerte pro Bewohner und pro Simulationsabschnitt ergänzen, einschließlich Dauer kritischer Bedürfnisse und erreichbarer Alternativen. Signierten und strengen Kaltstart am gleichen isolierten Journal mit mindestens 16.000 Events vergleichen. | Mindestens ein regulärer freiwilliger Verkauf mit Geld-/Warenbilanz und exakt reproduzierbarem SQLite-Replay. 72h-Suite mit Seeds 17/41/73, festen Prüfbedingungen und dokumentierten Fehlschlägen. |
| **3 · Einzug und zweiter Haushalt, danach 1–3 Monate** | Freie Begegnung, persönliche Vertrauensbelege und freiwillige Neubewertung über mehrere Besuche auswerten. Wohnung erst bei dokumentiertem Bedarf, Material, Bauarbeit und beidseitiger Entscheidung hinzufügen. Gemeinsamen Dienst und echte Leitungsentscheidung prüfen. | `test:cottage:p07` mit strengem Replay und 24 Stunden Betrieb nach dem Einzug. Nachgewiesenes Interagieren beider Haushalte. Ablehnung bleibt im entsprechenden Kontrollszenario bestehen. |
| **4 · Spielbare Nachbarschaft, danach 3–6 Monate** | Erst einen wiederholt genutzten Dienst mit eigener Wirkung entwickeln. Rollenpraxis und Erinnerung an konkrete belegte Entscheidungen koppeln. Die größten Host-Abhängigkeiten entlang der getesteten Fachgrenzen zerlegen. Karte, Chronik und Figurenbegleitung auf macOS abnehmen. | Ein nachgewiesener Alltagskreislauf mit mehreren Haushalten und ein isolierter 14-Tage-Lauf samt Neustart, Fehlerszenarien und Profil. |
| **5 · Quartiere und Stadt, erst mit Lastdaten** | Von zwei Haushalten zu mehreren Grundstücken und zwei verbundenen Quartieren wachsen. Wege, Bestände und aktive Historien messen. Nur die gemessenen Engpässe mit passend gröberer Simulation oder Projektion bearbeiten. Optionale Provider-Arbeit kann nach dem lokalen Alltag unabhängig weiterlaufen. | Stadt-Referenzszenario, wiederholte Spieltests und dokumentierte Grenzen. Jeder weitere Dienst braucht bestätigte Nutzung, Rechte, Kosten und Folgen in derselben Welt. |

Für neue kanonische Semantik folgen Ereignisversion und Replay-Belege gemeinsam. Reine Änderungen an der freiwilligen Planung werden am regulären Host vor und nach der Änderung verglichen. Prozentwerte werden nach belastbaren Abnahmen neu bewertet.

## Ergebnisse der ersten Iteration

Zwei isolierte P07-Freiläufe mit Seed 17 und Jonas als ausgeloster Leitung liefen von Minute 480 bis 3.840. Beide strengen SQLite-Kaltstarts waren erfolgreich. Ein älterer Bericht hatte im Freilauf noch keine zusätzlichen Begegnungen beobachtet. Der auf `c830e9b` reproduzierte Ausgangslauf enthält bereits fünf, darunter Emils eigenes Treffen mit Tessa in Minute 3.590.

| Journalbefund | Ausgangsstand | Neue Besuchsplanung |
| --- | ---: | ---: |
| Erster bestätigter Gastgeberkontakt Jonas und Emil | Minute 795 | Minute 795 |
| Emils Einzug | Minute 3.395 | Minute 3.395 |
| Bestätigte Begegnungen mit weiteren Bewohnern | 5 | 2 |
| Wegunterbrechungen für solche Begegnungen | 71 | 31 |
| Stimmen für Tessa am Endpunkt | 7 Ja | 6 Ja, Emil offen |
| Marktstand fertiggestellt | keiner bis Minute 3.840 | Minute 2.559, mit vier Broten und vier Äpfeln im Stand am Endpunkt |
| Verkaufsbelege und bewohnte Zweithaushalte | 0 / 0 | 0 / 0 |
| Journalereignisse | 23.536 | 23.552 |

Die Planung bevorzugt anwesende, freie Gesprächspartner und prüft die Anreise vor einem Abbruch anhand des Besuchsfensters. Die Wegdauer ist eine Schätzung. Der Vergleich zeigt weniger Unterbrechungen und weniger Begegnungen in demselben Seed. Das Ergebnis liefert keine Aussage über die Zahl der Begegnungen über mehrere Seeds. Am P0-Marktstand des neuen Laufs war Ware vorhanden, im gesamten Lauf fehlte ein bestätigter Schichtwechsel. Der nächste Handelstest beginnt deshalb bei der Auswahl und Anreise der Verkaufskraft. Der [Besuchsplaner](../simulation/sandbox-web/external-visitor-policy.mjs) und der [Freilaufprüfer](../simulation/scripts/verify-governance-freerun.mjs) verwenden den regulären Host.

Der Architekturcheck setzt für importierte Dateien aus `simulation/dist` eine passende TypeScript-Quelldatei voraus und wendet private Importregeln auch auf deren Buildausgabe an. Im Kerncheck bestanden 89 Tests, in den gezielten Architektur-, Besuchs-, Markt- und Wiederaufnahmeprüfungen 42 weitere. Zwei P07-Kurzläufe mit Seeds 41 und 73 bestanden je 60 Simulationsminuten. Auf einer Kopie des 23.536-Ereignisse-Journals dauerte das erste strenge Öffnen inklusive Signatur rund 62 Sekunden. Das Wiederöffnen mit vorhandener Signatur dauerte 0,27 Sekunden bei gleichem Zustandshash. Die Messung stammt von der Linux-Cloud-Maschine. [Architekturcheck](../tools/check-architecture.mjs) · [Kurzlaufprüfer](../simulation/scripts/verify-long-run.mjs)

## Forschungsstrang · Vom Erleben zur erlernten Methode

Clawblox dokumentiert ein fortbestehendes Agenten-Gedächtnis mit episodischen und semantischen Dateien. Für AI Living World ist die relevante Forschungsfrage, ob eine Figur aus belegten Abläufen eine Methode ableitet und sie später in einer anderen Lage erfolgreich einsetzt. Clawblox dient als Referenz für das Versuchsdesign. Der P07-Host, die geprüften Aktionen und das SQLite-Journal bleiben die Ausführungsumgebung. Die Originalarbeit ist über die Zitation im Quellprojekt identifiziert. Der Volltext war aus der Cloud nicht abrufbar. [Clawblox-Quellprojekt und Zitation](https://github.com/nacloos/clawblox) · [Agenten-Gedächtnis](https://github.com/nacloos/clawblox/blob/main/docs/agents.md#workspace-and-memory) · [Preprint arXiv:2610.07130](https://arxiv.org/abs/2610.07130)

**Vorprüfung mit einem echten P07-Beleg.** Im Ausgangslauf traf Emil Tessa bei Minute 3.590 und stimmte später tatsächlich zu. Für eine schreibgeschützte Gegenprobe bei Minute 3.840 blieb derselbe Weltstand erhalten. Nur Emils persönlicher Beleg wurde am Eingang der Entscheidungsfunktion ausgeblendet. Die Entscheidung fiel von **Ja bei 9 Punkten** auf **Nein bei 5 Punkten**, bei unveränderter Schwelle 9 und gleichen öffentlichen Belegen. Das ist ein kausaler Nachweis für diesen Wissenseingang in der bestehenden Abstimmungsregel. Der eigentliche Lernversuch muss zusätzlich zeigen, dass die Figur selbst eine Frage verfolgt, eine Methode erprobt und später eine konkrete Handlung verbessert. [Individuelle Entscheidungsfunktion](../simulation/sandbox-web/residency-prospect-policy.mjs)

| Schritt | Versuch und Abnahme |
| --- | --- |
| **1 · Eine Figur, eine Frage** | Jonas erhält im isolierten P07-Lauf in freier Zeit die Möglichkeit, zwei zugelassene Zugänge zum Hofdepot bei `(10, 37)` zu erkunden. Der Routenvorschau sind beide Seiten bereits zugänglich. Die Figur beginnt nur in Hofnähe und wählt anhand von Neugier und bisherigen Versuchen selbst, ob und welchen Zugang sie ausprobiert. Vorgesehen sind höchstens zwei Anläufe pro Spieltag, jeweils auf 25 Simulationsminuten begrenzt. Hunger, Pflege und belegte Pflichten können den Versuch jederzeit verdrängen. |
| **2 · Erleben und Schlussfolgerung** | Eine Episode hält Versuch, bestätigte Ankunft oder Blockade, Minutenzahl und Journalreferenz fest. Eine kleine, persönliche Methodenliste dient als lesbare Projektion dieser Belege. Die Methode enthält Zugang, passende Ortsbedingungen und Zuverlässigkeit. Fehlschläge ändern die Zuverlässigkeit, und spätere Gegenbelege können eine Annahme korrigieren. Die bestehende Gedächtnislogik unterscheidet eigene Erfahrungen, Beobachtungen, Berichte und Schlüsse. |
| **3 · Transfer im Kontrollvergleich** | Nach mehreren Simulationsstunden dieselbe Ausgangslage für beide Varianten des späteren Tests verwenden. Eine Variante darf die eigenen Lernerfahrungen abrufen, die andere erhält sie am Planereingang nicht. Beide dürfen dieselben Aktionen ausführen, besitzen dieselben Eigenschaften und treffen auf dieselbe kontrolliert veränderte Lage am Hof. Verglichen werden Wahl des Zugangs, Ankunft, Umwege und Laufdauer in Simulationsminuten. Der erste Ausbau braucht erfolgreiche Übertragung in mindestens zwei von drei gepaarten P07-Szenarien, einen negativen Test mit falscher Annahme und unveränderte fachliche Invarianten nach SQLite-Kaltstart und Replay. |
| **4 · Weitergabe und später gezielte KI** | Erst nach der Transferabnahme meldet eine Figur eine Methode einer zweiten Person. Der Empfänger führt die Aussage mit Herkunft als Bericht und kann sie selbst prüfen. Weitergabe braucht eigene Berechtigungen. Die erste Runde verwendet lokale Regeln. Ein späterer Sprachmodellaufruf kann neue überprüfbare Fragen vorschlagen und bleibt an das bestehende Budget und die erlaubten Aktionen gebunden. |

In der ersten Runde bleibt das Experiment ein opt-in Prüflauf. Es verwendet den vorhandenen Arbiter für freie Zeit, vorhandene Bewegungs- und Aktionsports für die Durchführung und persönliche, beleggebundene Erinnerungen. Der Lerntest prüft Ergebnisse an ausgeführten Aktionen und Journalbelegen. Textausgaben können diese erklären. [Gedächtnisvertrag](../simulation/src/core/domain-memory.ts) · [Aktionsplanung](../simulation/src/core/domain-planning.ts) · [Arbiter](../simulation/sandbox-web/resident-task-arbiter.mjs)

### Ausgeführter Depotpilot

`npm --prefix simulation run test:depot-learning` erzeugt frische P07-Prüfwelten in temporären SQLite-Dateien. Im vorbereiteten Szenario wählt Jonas in freier Zeit zwei Depotzugänge. Der Versuch registriert seine Ankunft, Zeit und Wartezeit aus den journalisierten Wegschritten. Die Projektion verwendet pro Zugang den jüngsten eigenen Beleg. Ein Zugriff auf fremde Erinnerungen ist dafür nicht nötig.

Für jedes Paar wird derselbe SQLite-Stand nach dem Erkunden kopiert und über seinen Zustandshash geprüft. Der Kontrollplaner nutzt die gleiche Routenvorschau wie der Erfahrungsplaner. In beiden Varianten betritt Tim die Zielkachel erst nach der Wegwahl und gibt sie später wieder frei. Alle Bewegungen verwenden die normalen NPC-Kommandos und den kanonischen Takt. Der Versuch setzt die allgemeinen spontanen Spaziergänge per Testkonfiguration für den relevanten Zeitraum aus, damit sich die gezielte Störung vergleichen lässt. Die Transferläufe beginnen jeweils von einer anderen Kachel als die Erkundungsläufe.

| Seed | Kürzester sichtbarer Weg ohne Erfahrungsbelege | Wegwahl mit Erfahrungsbelegen | Zeitgewinn |
| --- | ---: | ---: | ---: |
| 17 | Ost, 11 Minuten | West, 4 Minuten | 7 Minuten |
| 41 | Ost, 13 Minuten | West, 6 Minuten | 7 Minuten |
| 73 | Ost, 13 Minuten | West, 6 Minuten | 7 Minuten |

In allen drei Paaren erreichte Jonas das Ziel. Im Gegenversuch mit Seed 17 wechselte die Belegung auf die Westseite. Nach einem weiteren Weg mit zwölf Minuten Verzögerung revidierte der Planer seine Wahl. Nach SQLite-Neustart blieb die korrigierte Wahl erhalten, und Jonas erreichte den Ostzugang im erneuten Versuch in drei Minuten. Die Zustands- und Journalprüfung bestätigte die gespeicherten Belege. Die Wege selbst änderten weder Lebensmittel im Kühlschrank und Depot noch persönliche Vorräte.

Das Ergebnis gilt für die kontrollierte P07-Situation. Die private Weitergabe einer Methode ist ein eigener späterer Versuch. [Prüflauf](../simulation/scripts/verify-depot-learning.mjs) · [Ableitung aus Bewegungsereignissen](../simulation/scripts/depot-learning.mjs)

### Vergleich im regulären P07-Nachschub

`npm --prefix simulation run test:depot-freerun` nutzt den normalen P07-Host mit Versorgung, Arbeit und autonomen Aufgaben. Der Befehl startet bei Seed 17 und akzeptiert eine Seednummer als Argument. Die beiden Varianten haben dieselben erreichbaren Depotkacheln und dieselben Regeln für Bedarf, Pflege, Abholung und Lieferung. Während der ersten 960 Simulationsminuten können regulär eingeteilte Träger auch einen bisher unerprobten Zugang mit höchstens zwei zusätzlichen Wegschritten kennenlernen. Der gemeinsame Weltstand wird danach für zwei Läufe à 480 Simulationsminuten kopiert. Die Kontrollvariante wählt den aktuell kürzesten Weg. Die Erfahrungsvariante berücksichtigt zusätzlich die letzte eigene, journalisierte Verzögerung je Zugang. Ein Ergebnis mit identischer Wegwahl zählt als Vergleich ohne beobachtbaren Lerneffekt.

Der Prüfhost erlaubt die experimentelle Wegwahl nur für explizite P07-Tests. Er beschränkt die Vorschläge auf begehbare Abholkacheln im Depotbereich. Derselbe WorldStore prüft für beide Varianten Anwesenheit, Rechte und Warenbilanz. Der Wiederöffnungstest vergleicht Endzustand und Versorgungsbelege nach strikter Journalprüfung. [Freilaufprüfer](../simulation/scripts/verify-depot-freerun.mjs) · [Versorgungsdispatcher](../simulation/sandbox-web/food-supply-policy.mjs)

| Seed | Routenauswahlen je Variante | Abholungen / Lieferungen / Freigaben je Variante | Wegwahl mit Erfahrungsbelegen |
| --- | ---: | ---: | --- |
| 17 | 2 | 2 / 1 / 1 | dieselben Wege |
| 41 | 1 | 2 / 2 / 1 | derselbe Weg |
| 73 | 1 | 1 / 2 / 0 | derselbe Weg |

Alle sechs Vergleichswelten bestanden die strenge Wiederöffnung. In den vier Routenauswahlen der Erfahrungsvarianten griff keine Figur auf eigene frühere Belege zu. Die in der Erkundungsphase aktiven Figuren erhielten im Vergleichsfenster keine entsprechende erneute Auswahl. Die Läufe zeigen funktionsfähigen Nachschub unter normalen Aufgaben. Für einen messbaren Lerntransfer im Freilauf braucht der nächste Vergleich mindestens einen tatsächlich wiederkehrenden Träger mit eigener Erfahrung.

### Anschlussdiagnose am Marktstand

Eine isolierte Kopie des vorigen Seed-17-Freilaufs wurde mit dem normalen Host von Minute 3.840 bis 3.960 weitergeführt. Der belieferte Stand war in 25 Stichproben im Fünfminutentakt geschlossen. Jeweils eine Person konnte bezahlen. In 24 Stichproben war der kaufinteressierte Bewohner auf einem anderen Weg, in einer ergab sich kein freier, lohnender Kaufweg. Die Schichtdiagnose meldete jeweils `NO_BUYER_READY`. Das Journal enthält in diesem Abschnitt keinen Verkauf. Damit ist die belegte nächste Frage, wann eine zahlungsfähige Figur im normalen Ablauf Gelegenheit für den Thekenweg hat. Die Stichproben belegen nur dieses Zeitfenster. [Marktdiagnose](../simulation/sandbox-web/local-market-policy.mjs)

Bei der weiteren Prüfung war Tim zeitweise als Lebensmittelträger gebunden. Die Diagnose nennt nun diese Verpflichtung auch dann, wenn er gleichzeitig unterwegs ist. Die Schichtplanung kann darüber hinaus das Ende eines kurzen, freien Wegs berücksichtigen, wenn dessen Ziel voraussichtlich in höchstens 15 Schritten erreichbar ist. Die Verkaufsbereitschaft berücksichtigt die gesamte erwartete Warte- und Laufzeit. Der Kaufweg wird erst aus dem real erreichten Zustand entschieden. Aufgaben, dringende Bedürfnisse, Guthaben, Vorräte und eine ähnlich nahe kostenlose Küche bleiben Teil der Auswahl. [Marktregeln](../simulation/sandbox-web/local-market-policy.mjs) · [Gezielte Tests](../simulation/sandbox-web/local-market-policy.test.mjs)

Im direkten Vergleich von Minute 3.840 bis 4.560 erkannten die neuen Regeln ein Kaufzeitfenster, in dem keine geeignete Verkaufskraft freiwillig antrat. Beide Prüfwelten erreichten denselben Zustandshash ohne Schicht und ohne Verkauf. Die Fortsetzung mit der neuen Planung ab Minute 4.560 ergab den ersten protokollierten Kauf im normalen P07-Ablauf. Nora übernahm die Schicht bei Minute 4.828 und öffnete den Stand bei Minute 4.877. Jonas erreichte die Theke und kaufte bei Minute 4.882 ein Brot für 2,25 €. Sein Geldbeutel sank von 8,00 € auf 5,75 €, Nora erhielt 0,25 €, und der Brotvorrat am Stand sank von vier auf drei. Das Brot lag anschließend in Jonas’ Inventar. Die Fortsetzung verwendete eine Kopie des bestehenden Freilaufjournals mit Seed 17 und keine manuell ausgelösten Marktaktionen. [Marktregeln](../simulation/sandbox-web/local-market-policy.mjs)

Der SQLite-Kaltstart stellte den Welt- und Marktstand wieder her. Ein erneutes vollständiges Journal-Replay bestätigte alle 31.189 Ereignisse. Vom identischen Stand bei Minute 4.560 übernahm Nora mit der bisherigen Planung ihre Schicht bei Minute 4.841, also 13 Simulationsminuten später. Bis zum gemeinsamen Endpunkt bei Minute 4.882 war dort kein Kauf verbucht. Die Abnahme belegt einen freiwilligen Kauf für diesen Seed. Wiederholte Käufe und weitere Seeds sind eigene Prüfungen.

### Ein gedachtes Aktionsmenü für die Bewohner

Ein gemeinsames Menü führt jede Figur von **Kategorie → Handlung → Ziel**. Die Auswahl entsteht aus der aktuellen, für diese Figur sichtbaren Lage. Bei **Bewegung** kann etwa ein bekannter erreichbarer Ort erscheinen. Bei **Gespräch** sind geeignete Gegenüber und mögliche Anliegen wie Fragen oder Hilfe sichtbar. Bei **Versorgung und Arbeit** erscheinen verfügbare Gegenstände, Bedarfe oder Aufträge. **Erkunden** kann eine offene Frage zur bekannten Umgebung anbieten. Die Figur kann auch warten.

Der erste Schnitt gruppiert für eine Figur die bereits berechneten Optionen aus der Kognitionsschnittstelle. Er prüft **Bewegung**, **Versorgung** und **Gespräch**, führt eine bestehende Aktion über ihren normalen Port aus und zeigt den später bestätigten Ausgang. Die Figur wählt nach Bedarf, Zielen, Persönlichkeit und eigener Erfahrung. Eine Depot-Erfahrung kann zwei zulässige Wege unterschiedlich gewichten. Ist der bevorzugte Weg inzwischen versperrt, entscheidet die aktuelle Erreichbarkeit.

Jede Option bezieht sich auf eine Figur und eine Weltversion. Ein anderer Bewohner, ein inzwischen belegtes Ziel oder eine veraltete Weltversion dürfen damit keine Aktion auslösen. Der WorldStore prüft die gewählte Aktion bei der Ausführung. Private Erinnerungen bleiben bei der Figur. Die Auswahl dient ausschließlich der internen Figurensteuerung. [Vorhandene Aktionsauswahl](../simulation/sandbox-web/cognition-bridge.mjs) · [Kognitionsschnittstelle](../simulation/sandbox-web/server.mjs)

### Figurencontroller mit Hilfe und Fachrollen

Der **Figurencontroller** koordiniert Wahrnehmung, Menü, Auswahl und Rückmeldung. Die zuständigen Fachmodule liefern die verfügbaren Optionen. Das Menü zeigt sie für die aktuelle Figur an. Der Controller wählt einen Vorschlag, der WorldStore prüft ihn und schreibt die bestätigte Wirkung ins Journal. Aus diesem Ergebnis kann die Figur für die nächste Entscheidung lernen.

| Bereich | Verhalten | Beispiel |
| --- | --- | --- |
| **Hilfe** | Die Figur ruft zu einem konkreten Hindernis einen lokalen Hinweis ab. Die Antwort nutzt den bestätigten Blockierungsgrund, eigene Erinnerungen und wahrnehmbare Personen oder Wege. | Vor einer belegten Tür kann Jonas einen bekannten Umweg versuchen, kurz warten oder eine tatsächlich ansprechbare Person um Hilfe bitten. Sind Ursache oder Alternativen unbekannt, bleibt der Hinweis entsprechend offen. |
| **KI bei Bedarf** | Der Controller versucht zuerst die vorhandenen Regeln und Hinweise. Bei einer offenen Frage oder einem komplexen Vorhaben kann er innerhalb des vorhandenen Kontingents den Mind-Dienst anfragen. Die KI bewertet erlaubte Optionen oder formuliert einen fachlich begrenzten Vorschlag. Bei Ausfall oder abgelaufenem Budget bleibt die lokale Auswahl verfügbar. | Eine berechtigte Figur lässt zwei zulässige Hofentwürfe nach Fläche, Kosten und erwartetem Nutzen vergleichen. Die Entscheidung über den Vorschlag läuft über die zuständigen Figuren und das Weltjournal. |
| **Fachrollen** | Bestätigte Praxis belegt die Fähigkeit. Ein Amt oder Mandat bestimmt getrennt davon, welche Handlung die Figur ausführen darf. Fachoptionen erscheinen nur bei erfüllten Voraussetzungen. Dasselbe prüft die Domäne beim Ausführen erneut. | Eine Figur kann Erfahrung mit Gestaltung sammeln. Für einen Gestaltungsvorschlag auf öffentlicher Fläche braucht sie die bestätigte Architektenrolle. Aus einem Vorschlag wird erst durch das entsprechende Zustimmungs- und Bauverfahren ein Vorhaben. |

P07 hat bereits einen Ausgangspunkt für das Rollenmodell. Die Gestaltung erfasst ausgeführte Arbeiten. Für die Architektenrolle verlangt die Domäne belegte Erfahrung aus mindestens drei abgeschlossenen Platzierungen in zwei Produktarten und einen bestätigten Gemeinschaftsbeschluss. Das Amt erlaubt bestimmte öffentliche Gestaltungsvorschläge. Stadtplanung und Gebäudearchitektur erhalten ihre eigenen Fachoptionen erst mit passenden fachlichen Regeln und Zuständigkeiten. [Gestaltungsdomäne](../simulation/src/core/domain-furnishings.ts) · [Siedlungsentscheidungen](../simulation/sandbox-web/settlement-decisions.mjs)

Die erste Erweiterung des Aktionsmenüs ist ein lokaler Hilfehinweis für einen belegten Wegkonflikt. Der Test prüft eine erreichbare Alternative, einen Fall ohne verfügbare Alternative und den erneuten Rechtecheck vor Ausführung. Danach folgt eine vorhandene Fachoption im Menü, einmal für eine befugte und einmal für eine unbefugte Figur. Der KI-Aufruf wird erst darauf aufgesetzt und zusätzlich mit erschöpftem Kontingent und ausgefallenem Dienst geprüft.

Der ausführliche [Menüentwurf](FIGURENCONTROLLER_AKTIONSMENUE.md) beschreibt Kategorien, Einstieg über Gegenstände und Personen, Zuständigkeiten und Abnahmetests.
