# Aktionsmenü für AI Living World

Das Aktionsmenü bezeichnet die intern verfügbare Auswahl einer Figur. Der Figurencontroller stellt sie aus der Umgebung, den aktuellen Bedürfnissen, eigenen Erfahrungen und Zuständigkeiten zusammen. Die Kategorien dienen der Auswahl in der Simulation und haben keine Bedienoberfläche.

## Aufbau

- **Ausgangspunkt** ist die aktuelle Absicht, Pflicht oder offene Frage. Bei einer Unterbrechung liefert der bestätigte Grund den Kontext für die nächste Wahl.
- **Kategorie und Optionen** ordnen die aktuell ausführbaren Handlungen. Hat die Figur bereits eine Aufgabe, kann sie direkt die dafür relevante Auswahl abfragen. Ein leeres Ergebnis bedeutet, dass sie auf eine Änderung der Lage warten kann.
- **Entscheidungsgrund** verbindet die Wahl mit Bedarf, eigener Erfahrung, einer belegten Verpflichtung oder einem Hindernis. Die zuständigen Fachmodule berechnen Ziel, Dauer oder Kosten, soweit sie für die Entscheidung gebraucht werden.

## Kategorien und Inhalte

| Kategorie | Mögliche Einträge | Wann sich die Auswahl ändert |
| --- | --- | --- |
| **Bewegen** | Hierhin gehen, bekannten Ort aufsuchen, Tür öffnen, Umweg prüfen | Orte, Zugang und Wege ändern sich mit Position, Belegung und Rechten. |
| **Versorgen** | Eigenes Essen verzehren, Vorrat holen, trinken, Pflege, ausruhen | Bedarf, eigener Besitz, freie Einrichtungen und tatsächlich erreichbare Vorräte bestimmen die Auswahl. |
| **Handeln & Arbeiten** | Objekt aufnehmen, benutzen oder ablegen, Auftrag annehmen, Material liefern, Garten pflegen | Ein Objekt braucht einen möglichen Zugriff. Ein Auftrag kann Material, Zeit, einen Arbeitsort oder freie Kapazität voraussetzen. |
| **Gespräch** | Begrüßen, um Hilfe bitten, Hilfe anbieten, Erfahrung erzählen, etwas bestätigen lassen | Eine konkrete Person muss bekannt oder wahrnehmbar und ansprechbar sein. Sie entscheidet selbst über ihre Antwort. |
| **Erkunden & Lernen** | Untersuchen, Vermutung prüfen, Weg vergleichen, eine Tätigkeit üben, einen Beleg nachschlagen | Die Figur bekommt eine verständliche Frage aus ihrer Lage. Ein Versuch hat einen beobachtbaren Ausgang und kann eine bisherige Annahme korrigieren. |
| **Planen & Zusagen** | Auftragsschritte prüfen, Treffen vereinbaren, Hilfe zusagen, eine offene Aufgabe wieder aufnehmen | Fristen, Material und bestätigte Zusagen machen eine spätere Handlung sinnvoll oder dringend. |
| **Fachaufgaben** | Gestaltungsentwurf vorschlagen, Bauplatz prüfen, später Bau- oder Siedlungsentwurf vergleichen | Beobachtbare Praxis belegt Können. Amt, Auftrag und Zuständigkeit setzen den Rahmen. |
| **Hilfe** | Blockierungsgrund ansehen, lokale Alternativen prüfen, Ansprechpartner suchen | Auslöser sind etwa eine belegte Blockade, eine abgewiesene Aktion oder fehlendes Wissen. Der Hinweis berücksichtigt, was die Figur wissen kann. |

Kategorien wie **Planen & Zusagen** und **Fachaufgaben** können im ersten Schnitt fehlen. Jede neue Kategorie braucht mindestens eine Handlung, die im regulären Ablauf eine überprüfbare Wirkung hat.

## Eine Situation aus drei Perspektiven

| Figur am Gemeinschaftshof | Auswahl und Wirkung |
| --- | --- |
| Ein Träger steht mit einer Lieferung vor einer belegten Tür. | **Hilfe → Ursache prüfen** nennt die bestätigte Blockade. **Bewegen → Bekannten Umweg prüfen** bietet einen erreichbaren Weg, falls es einen gibt. **Gespräch → Um Platz bitten** ist später möglich, wenn die zuständige Aktion und ein Gegenüber verfügbar sind. |
| Eine zweite Figur ist in der Nähe und hat gerade Zeit. | **Gespräch → Hilfe anbieten** oder **Bewegen → Platz machen** kann zur Situation passen. Sie sieht ihre eigene Verpflichtung und entscheidet selbst, ob sie helfen kann. |
| Die beauftragte Gestalterin sieht, dass die Zufahrt wiederholt blockiert. | **Fachaufgaben → Öffentliche Gestaltung prüfen** zeigt Vorschläge im Rahmen ihres Mandats. Wiederkehrende belegte Konflikte können später eine Stadtplanungsfrage begründen. Die Zuständigen entscheiden über Mittel, Freigabe und Bau. |

Der Helfer kann eine Aussage wie „Der Westzugang war heute frei“ kennen. Der Empfänger erhält sie als Bericht mit Herkunft und Zeitpunkt. Ein späteres eigenes Ergebnis liefert einen neuen Beleg. Dadurch können zwei Figuren trotz desselben Menüs unterschiedliche Entscheidungen treffen.

## Architektur

```mermaid
flowchart TD
    A[Wahrnehmung und eigene Erinnerungen] --> B[Figurencontroller]
    C[Fachmodule und Zuständigkeiten] --> B
    B --> D[Verfügbare Optionen je Figur und Weltversion]
    D --> E[Regeln und Ziele bewerten]
    E -. offene Frage mit Kontingent .-> F[Mind berät]
    F --> G[Auswahl und bestehender Befehlsport]
    E --> G
    G --> H[WorldStore prüft und führt aus]
    H --> I[Bestätigtes Ergebnis im Journal]
    I --> A
```

| Zuständigkeit | Vertrag |
| --- | --- |
| **Fachmodule** | Ermitteln zulässige Ziele, Bedingungen, Folgen und Kosten für eine Fachhandlung. Der bestehende Planer für Wege liefert zum Beispiel Erreichbarkeit, die Versorgungslogik prüft Aufgabe und Bestand. |
| **Figurencontroller** | Erstellt eine kurze Auswahl je Figur und Situation. Er berücksichtigt Pflichten und dringende Bedürfnisse vor freiwilligen Aktivitäten. Neue Auswahl entsteht bei einem relevanten Ereignis wie Ankunft, Blockade, Abschluss oder geänderter Zuständigkeit. |
| **Auswahl und Ausführung** | Jede Option hat eine Kennung, Figur, Weltversion, Handlung und Ziel. Eine Auswahlanfrage trägt Kennung und Weltversion. Bei einem Wechsel der Lage wird neu bewertet. Der bestehende Befehlsport und der WorldStore prüfen Rechte, Position, Material und gültige Version erneut. Wiederholte Zustellung desselben Befehls verwendet die bestehende Idempotenz. |
| **Gedächtnis** | Eine Erinnerung verweist auf einen bestätigten Versuch und dessen Ausgang. Berichte anderer Figuren führen den Urheber und können später bestätigt, begrenzt oder korrigiert werden. Eine gute Erfahrung erhöht die Priorität einer zulässigen Option. |
| **Mind und Hilfe** | Lokale Hilfe verwendet den vorhandenen Befund. Bei einer offenen Frage kann der Controller dem Mind-Dienst die passende Auswahl und wenige eigene Belege geben. Ein Aufruf braucht ein Budget und ein konkretes Anliegen. Eine veraltete Antwort wird verworfen. Bei Zeitüberschreitung arbeitet die lokale Auswahl weiter. |
| **Sichtbarkeit** | Der Controller arbeitet innerhalb des Simulationshosts. Die öffentliche Chronik zeigt bestätigte Handlungen. Persönliche Belege und Gedächtnisinhalte bleiben an die autorisierte Figur gebunden. |

**Fähigkeit und Befugnis werden getrennt geprüft.** Jede Figur kann durch Handlung und belegtes Ergebnis Erfahrung sammeln. Ein Amt kann erteilt werden und seine Gültigkeit verlieren. Eine erfahrene Gestalterin kann außerhalb ihres Mandats an privaten Projekten arbeiten. Für einen öffentlichen Entwurf braucht sie die konkrete Zuständigkeit. Für Bau oder Ausgabe gelten zusätzlich Abstimmung, Materialien, Arbeitszeit und Reserven. P07 hat mit Gestaltungspraxis und Architektenbeschluss bereits die Grundlage für diesen Unterschied. [Bestehende Gestaltungsdomäne](../simulation/src/core/domain-furnishings.ts)

## Reihenfolge und Abnahme

1. **Lesbares Grundmenü.** Vorhandene Kognitionsoptionen für Bewegung, Versorgung und Gespräch je Figur gruppieren. Testen, dass zwei Figuren unterschiedliche verfügbare Handlungen sehen und eine veraltete Auswahl sauber abgewiesen wird.
2. **Hilfe am konkreten Hindernis.** Einen blockierten Weg aus dem Journal erkennen. Erreichbaren Umweg, Warten und die Lage ohne Abhilfe prüfen. Die tatsächlich gewählte Handlung bis Ankunft oder Abbruch verfolgen.
3. **Erfahrung in die Auswahl einbeziehen.** Depot-Pilot mit zwei erlaubten Wegen verwenden und die Auswahl vor und nach eigener Erfahrung vergleichen. Dieselbe Entscheidung nach SQLite-Neustart reproduzieren. Ein aktuell blockierter Weg scheidet auch mit positivem Erfahrungsbeleg aus.
4. **Fachaktion einhängen.** Den vorhandenen öffentlichen Gestaltungsvorschlag für eine befugte und eine unbefugte Figur prüfen. Eine zwischen Auswahl und Ausführung geänderte Zuständigkeit separat testen.
5. **Optionale Beratung.** Eine offene Frage an einen begrenzten Mind-Aufruf anschließen. Falsche Optionskennung, veraltete Antwort, aufgebrauchtes Budget und Offline-Fallback prüfen.

[Vorhandene Aktionsauswahl](../simulation/sandbox-web/cognition-bridge.mjs) · [Mind-Dienst](../mind/service.mjs) · [Umsetzungsplan](UMSETZUNGSPLAN.md)

## Erster umgesetzter Schnitt

Die bestehende Intentionsverarbeitung nutzt intern figurgebundene Kategorien aus denselben Fachoptionen. Für laufende Geh- und Rückzugsabsichten gibt es eine lokale Hilfe bei einem bestätigten Wegabbruch. Sobald das ursprüngliche Ziel wieder erreichbar ist und die Figur nach den geltenden Regeln frei ist, kann sie den Weg einmal erneut versuchen. Die Auswahl trägt die gelesene Weltversion. Der normale NPC-Befehl validiert die Bewegung, und die Absicht wird anhand der tatsächlichen Ankunft bestätigt. Die Neubewertung verwendet die zuletzt für diese Figur journalisierten Wegprobleme. [Controller](../simulation/sandbox-web/resident-controller.mjs) · [P07-Prüfung mit blockierter Tür](../simulation/sandbox-web/intent-ledger.test.mjs)

Die automatische P07-Entwicklung nutzt außerdem die erste Fachaktion. Bei ihrem regulären Gestaltungstermin kann die amtierende Gestalterin im Hof einen verfügbaren Dekorationsartikel für einen nahen, geeigneten Platz vorschlagen. Der Controller ordnet den Vorschlag der Figur und der Fachkategorie zu. Die Welt prüft das Mandat beim Einreichen. Der Vorschlag startet das vorhandene Abstimmungsverfahren. Bestellung und Platzierung folgen den bestehenden Regeln. [Gestaltungsablauf](../simulation/sandbox-web/furnishing-policy.mjs) · [Tests zu Erfahrung und Mandat](../simulation/sandbox-web/furnishing.test.mjs)

Als zweite Fachaktion nutzt die Siedlungsleitung dieselbe Auswahl für Bauvorschläge. Baubedarf, Materialangebot, geeignete Parzelle und verfügbare Mittel liefern die Fachregeln. Der WorldStore prüft die Zuständigkeit für den Vorschlag und protokolliert seine weitere Behandlung. [Siedlungsentscheidungen](../simulation/sandbox-web/settlement-decisions.mjs)

Die lokale Weghilfe prüft inzwischen, ob die geschätzte Strecke in die Restzeit der Absicht passt. Ein belegter zweiter Abbruch am selben Ziel beendet die Absicht als fehlgeschlagen. Die Prüfung verwendet weiterhin die eigene Bewegungshistorie der Figur. [Bewegungshilfe und Fristtests](../simulation/sandbox-web/intent-ledger.test.mjs)

## Zweiter Umsetzungsschnitt: figurbezogene Koordination (Entwicklungsbranch)

Der bisherige globale `mindActive`-Schalter durfte keine freiwillige Aktivität der gesamten
Gemeinschaft unterdrücken. `residentDecisionSchedule` nimmt die bereits kanonisch
gespeicherten offenen Absichten und reserviert ausschließlich die zugehörigen Figuren.
Freie Mitbewohner erhalten weiterhin Vorschläge der lokalen Aufgabenlogik – auch während
der Mind-Dienst online ist. Die vom Mind vorgeschlagenen Fachaufgaben werden bevorzugt
geprüft, allerdings weiterhin unter denselben Bedarfs-, Weg- und Rechteprüfungen.
Es wird **kein zweites Absichtengedächtnis** angelegt und keine Weltaktion direkt ausgeführt.

Der Schritt integriert noch **keinen allgemeinen Zielgenerator oder GOAP-Planer**.
Er beseitigt zuerst die falsche globale Kopplung als Voraussetzung für eigenständige
Bewohnerentscheidungen. Bau-/Governance-Entscheidungen besitzen aktuell noch einen
eigenen Koordinationsweg und folgen in einem separaten, gemessenen Umbau.

Prüfung: `node --test simulation/sandbox-web/resident-controller.test.mjs`;
die Datei ist außerdem in `npm --prefix simulation run test:world` eingebunden.

## Dritter Umsetzungsschnitt: gemeinsamer Handlungskatalog pro Figur

`resident-opportunities.mjs` führt die bereits verfügbaren Angebote der
vier Fachquellen `resident`, `trade`, `construction` und `market`
zu einer **figurenbezogenen, nur lesbaren Projektion** zusammen. Die ursprüngliche
Handlungskennung und alle Fachdaten bleiben erhalten. Separat werden
`sourceId`, `actionCategory` und `worldVersion` ergänzt. Die
fachliche `category` (beispielsweise die Händlerkategorie) wird **nicht**
überschrieben. Identische Handlungs-IDs aus mehreren Quellen gelten als Fehler.

`GET /api/cognition/opportunities?personId=...&expectedVersion=...`
verlangt den Operator-Token und die aktuelle Weltversion. Er liefert keine
fremden persönlichen Erinnerungen. Der Mind-Dienst liest die Angebote für
genau den ausgewählten Bewohner vor dem privaten Gedächtnisabruf. Eine
noch offene Mind-Absicht verhindert einen weiteren kostpflichtigen
Entscheidungsaufruf **für diese Figur**, ohne die anderen Bewohner anzuhalten.

Die Registrierung einfacher Mind-Absichten verwendet ebenfalls die neue
Projektion, aber nur Handlungen aus der `resident`-Quelle. Handel, Bau,
Markt und Gemeinschaftsbeschlüsse behalten ihre eigenen Befehlsports und
kanonischen Validierungen. **Ein angebotenes Ziel ist kein garantierter
Erfolg und keine zusätzliche Berechtigung.**

### Abnahme und bewusst verbleibende Grenze

- `node --test simulation/sandbox-web/resident-opportunities.test.mjs`
  prüft Isolation, unveränderte Fachfelder, Duplikate und fehlende Autorisierung.
- `node --test simulation/sandbox-web/resident-opportunities.integration.test.mjs`
  prüft HTTP-Token, Weltversion, echte angebotene Optionen und die
  Trennung offener Absichten.
- `npm --prefix simulation run test:world` integriert beide Tests.

Der Controller besitzt noch **keinen produktiven universellen
Zielgenerator**. Ein nächster Schritt verbindet die Optionen mit individuellen
Motiven und belegten Lernerfahrungen, zunächst im Vergleichsmodus;
die bestehenden Fach- und Versorgungsschleifen bleiben bis zur
Verhaltensabnahme aktiv. Der historische WorldStore wird nicht migriert.

## Vierter Umsetzungsschnitt: persönliche Zielkandidaten (lokales ZIP-Paket)

`resident-goals.mjs` erstellt aus den **bereits angebotenen** Aktionen
persönliche, begründete Zielkandidaten (z. B. Essen, Rückzug, Begegnung,
Erkundung, Garten, Arbeit, Bauhilfe, Markt, Vorhaben und Abstimmung).
Die Projektion ist **schreibfrei** und besitzt keine eigene Aufgabenwarteschlange,
keine neuen Weltbefehle und keine neue SQLite-Tabelle.

Die Prioritätswerte dienen vorerst als **Diagnose und beratender Kontext** für
Mind-Entscheidungen. Sie werden nicht heimlich in die Offline-Aufgabenvergabe
eingeschaltet. Unterschiedliche Persönlichkeiten können bei gleichen
Handlungsangeboten unterschiedliche Motive priorisieren. Nur eigene,
quellenbelegte Erlebnisse (`EXPERIENCED`) und bestätigte Fehlschläge dürfen
entsprechende Wertungen beeinflussen. Gerüchte und Erinnerungen anderer
Bewohner gelten nicht als persönliche Belege.

Eine Figur mit Hunger, aber ohne verfügbare Essensaktion, erhält ein Ziel
`NOURISH` mit Status `UNMET` und leerer `actionIds`-Liste. Daraus darf der
Mind-Dienst **keinen** fiktiven Vorrat oder Befehl ableiten. Laufende
Pflegebedürfnisse haben weiterhin Vorrang in der zuständigen Fachlogik.
Bei Abstimmungen sind `YES` und `NO` Handlungsoptionen desselben Ziels;
es wird keine Zustimmung vorgewichtet.

Die bereits vorhandene, authentifizierte und an die Weltversion gebundene
API `/api/cognition/opportunities` liefert nun zusätzlich
`goalProjection` mit den Kandidaten und **Reason-Codes, aber nicht mit den
privaten Erinnerungstexten**. Der Mind-Dienst bekommt diesen begrenzten
Kontext als `PERSONAL_GOALS`. Vor jedem Modellaufruf bleiben die bestehende
Verfügbarkeitsprüfung und die Begrenzung auf `AVAILABLE` beziehungsweise
`NONE` verbindlich.

### Nachweise

- `node --test simulation/sandbox-web/resident-goals.test.mjs`:
  Hunger ohne Handlung, Persönlichkeitsunterschiede, verifizierte eigene
  Erfahrung, Gerüchte, Rückschläge, Pflegevorrang, Isolation und neutrale Wahl.
- `resident-opportunities.integration.test.mjs`: Die Projektion stimmt für
  die aktive P07-Welt **vor und nach SQLite-Neustart** überein und verändert
  keinen Weltzustand.
- `mind/autonomous-day.test.mjs`: Der Mind-Prompt erhält ausschließlich
  den begrenzten Zielkontext; die tatsächlichen Handlungen müssen weiterhin
  den bestehenden Domain-Befehlspfad durchlaufen.

**Noch offen:** Die lokale Offline-Auswahl nutzt diese Zielprojektion noch
nicht zur Steuerung. Der nächste Schritt ist ein Vergleich mit dem
bestehenden Arbiter (gleicher Seed, gleiche Ressourcen, unterschiedliche
persönliche Erfahrungen), bevor eine schrittweise Entscheidungsübernahme
in Betracht kommt. Ein Ziel ist außerdem noch kein mehrstufiger GOAP-Plan.

## Vierter Schnitt: lokaler Qualitätslauf und effizientere persönliche Abfrage

Die persönliche Wahlabfrage berechnet die alltäglichen Handlungsangebote nun nur für den
angefragten Bewohner, nicht mehr für die gesamte Bewohnerschaft. Der allgemeine Aufruf
und die Host-Dispatch-Logik bleiben unverändert. Ein Integrationstest vergleicht
alle Gesamtangebote mit der Vereinigung der persönlichen Angebote in P07.

`simulation/scripts/verify-goal-shadow.mjs` prüft beobachtend mehrere P07-Seeds:
Persönliche Ziele dürfen nur tatsächlich angebotene Handlungen referenzieren;
nach einem Kaltstart müssen WorldStore-Hash und Zielprojektion identisch sein.
Die Prüfung ersetzt noch keinen Bewohner-Entscheidungsalgorithmus.

Ein lokaler Testläufer mit zeitlich begrenzten Schnell-, Gesamt- und
fortsetzbaren Langlaufprofilen wird in `TESTS_UND_PRUEFLAEUFE.md` erklärt.
Ein Timeout oder ein `PARTIAL` ist ausdrücklich **kein bestandener Test**.

## Fünfter Schnitt (P5): erstes reales Ziel → Handlungskette, bewusst opt-in

Der bisherige Ziel-Beobachter konnte nur Gründe und angebotene Handlungen zeigen.
`resident-goal-pilot.mjs` ist der **erste begrenzte Weg vom individuellen
Ziel in den bestehenden ausführenden WorldStore-Pfad**. Der Pilot unterstützt
vorerst nur `NOURISH`: die angebotene Aktion `EAT` oder `PANTRY`.
Er vergleicht real verfügbare Alternativen, bevorzugt eigenes Essen vor einem
Weg zur Gemeinschaftsküche und beschreibt die erforderlichen Etappen.
Die Etappen sind **keine zweite Aufgabenwarteschlange** und kein Bypass.

Im Sandbox-Host kann ausdrücklich **eine einzelne Testfigur** über
`createSandboxServer({goalPilotPersonId:'lea', ...})` aktiviert werden.
**Standardwert `null`: deaktiviert.** Der Controller registriert eine vorhandene
kanonische Mind-Absicht; `IntentQueue` und die Weltfunktionen führen sie in
mehreren Minuten aus (physischer Weg, `LIFE_TAKE`, `LIFE_EAT`). Erst ein
wirklich verbuchtes Essen bestätigt das Ziel. Fremde Personen sind nicht
reserviert; vorhandene Pflege-, Nahrungs-, Auftrags- und Navigationsregeln
bleiben aktiv. Bei bestehender Absicht findet keine neue Zielplanung statt.
Dringende Pflege, fehlende Angebote, veraltete Weltversionen oder frische
Fehlschläge verhindern neue Vorschläge. Frische Fehlversuche lösen eine
begrenzte Denkpause von 30 Simulationsminuten aus; der WorldStore bleibt
weiter die einzige Wahrheit. Der Zustand einer laufenden Absicht übersteht
SQLite-Neustarts; ohne das Flag werden bestehende Absichten weiterhin
kanonisch abgewickelt, aber keine neuen Pilotziele begonnen.

### Reproduzierbare Nachweise

- `npm --prefix simulation run test:goal-pilot`: reine, datensparsame
  Planungsprüfungen plus echter P07-Lauf mit Abbruch und Neustart.
- `npm --prefix simulation run test:goal-pilot:compare`: Seed 17, P07,
  **100 Minuten pro Variante**. Ohne Pilot aß Lea in diesem Zeitfenster
  nichts. Mit Pilot: `PANTRY`-Absicht, 79 Minuten bis zur ersten Mahlzeit,
  `TAKE` und `EAT` im kanonischen Journal, Ziel bestätigt, kein Doppelauftrag.
  Das ist ein Einzelvergleich, kein allgemeiner Wirksamkeitsnachweis.
- Beide neuen Testdateien sind in `test:world` und `test:controller`;
  der Vergleich ist Bestandteil des erweiterten Qualitätsprofils.

**Nächster Entwicklungsschritt:** Nach belastbaren P07-Vergleichsläufen
weitere Zieltypen (`CULTIVATE`, `EARN`, sozialer Kontakt) ebenfalls durch
bestehende Fachaktionen ausführen lassen, anschließend die Auswahl zwischen
konkurrierenden Zielen aus persönlichem Motiven und verifizierter Erfahrung
steuern. Vorher nicht die komplette Offline-Entscheidungslogik austauschen.
