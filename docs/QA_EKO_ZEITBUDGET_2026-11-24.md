# AP06.4 – Zeitbudget und STUDY-Abbruchdiagnostik (24.11.2026)

Ausgangspunkt: AP06.3 ZIP. Nur lesende Diagnoseerweiterung; keine geänderte Weltregel, kein neues Journalereignis, kein automatischer Standardstart des OPEN_CURIOUS-Piloten. TypeScript-Quellen und dist unverändert; bestehender Fingerabdruck (127 Module) und Architekturcheck bestanden. Keine externe LLM-/Mac-Abnahme.

## Implementierung
Siehe [Messvertrag und Folgeplan](PLAN_VOM_UEBERLEBEN_ZUM_LEBEN.md). Das Zeitbudget zählt jede Minute genau einmal für jeden der sechs Startbewohner. Startzustand des Intervalls plus beobachtete Positionsänderung am Ende. Unbestimmter Leerlauf bleibt unbekannt, geschützte Ruhe ist kein Schlafnachweis, Aufgabenbindung keine durchgängig bestätigte Arbeit. STUDY-Audit erfasst Zustand unmittelbar vor dem Terminalereignis; kanonische Gründe bleiben unverändert. Diagnose ist im normalen Server aus.

## Prüfungen
9/9 gezielte Tests (5 neue Diagnose-/Zeitbudgettests und 4 erweiterte freie Prüfläufer-Tests). Vergleich mit und ohne Diagnose im 10-Minuten-Test: gleicher Frame und gleiche kanonische Verifikation. Architektur- und Build-Fingerprint PASS. Vollständiges FULL und 72h pro Seed noch nicht ausgeführt.

## Freie Baseline: 3 × 24h, Seed 17/41/73
Alle drei Läufe einschließlich striktem SQLite-Kaltstart PASS; identische kanonische Zustands-Hashes, Eventanzahlen, Konfiguration und Outcome-Listen wie AP06.3. 6 × 1440 Minuten je Seed, 25.920 Personenminuten insgesamt. Alle Segmente lückenlos und exklusiv; alle 20 terminalen STUDY-Abbrüche besitzen einen Diagnosebeleg, kein Überlauf. Weiterhin 65 Erkundungen, 6 abgeschlossene Beobachtungen und 0 freie Produktionen. Vergleichsbelege: QA_EKO_ZEITBUDGET_VERGLEICH{17,41,73}.json.

| Zeitkategorie | Personenminuten gesamt | Durchschnitt je Bewohner-Tag |
|---|---:|---:|
| Bewegung/Transit | 16132 | 896,2 min |
| Geschützte Ruhe | 5350 | 297,2 min |
| Unbestimmter Leerlauf | 2225 | 123,6 min |
| Warten auf Route | 657 | 36,5 min |
| Warten auf Pflege | 410 | 22,8 min |
| Garten | 363 | 20,2 min |
| Arbeitsbindung | 331 | 18,4 min |
| Pflege | 204 | 11,3 min |
| Versorgung | 149 | 8,3 min |
| Soziale Bindung | 65 | 3,6 min |
| STUDY | 21 | 1,2 min |
| Tageserholung | 13 | 0,7 min |
| Praxis | 0 | 0 min |

Bewegung/Transit 62,24% (ca. 14h56 pro Bewohner-Tag). Auffälliger Befund, kein menschlicher Sollwert; Stichproben erfassen keine zurückgelegte Strecke oder Auftraggeber der Route. Gezielte Herkunfts-/Wegzweckmessung erforderlich, bevor Navigation beschleunigt oder Wege unterdrückt werden. Ruhewerte sind kein Schlafnachweis.

## 20 terminale STUDY-Abbrüche
- 9 STUDY_INTERRUPTED: Bewohner noch am Beobachtungsziel, neues lokales Bewegungsziel (x=41, y=4–6), keine aktive Pflege, kein constructionBlock. Ziele liegen im Küchenbereich. Der konkrete Auftraggeber ist aus dem Snapshot allein nicht bewiesen.
- 8 STUDY_EVIDENCE_UNAVAILABLE: 5 × kanonischer constructionBlock REST, 3 × CARE (Blasenwerte 73/73/80). Ankunft, Kontext, Sicht und Radius waren erfüllt. Dies belegt eine Inkonsistenz zwischen Host und kanonischer Prüfung; es legitimiert nicht die Unterdrückung von Erholung oder Pflege.
- 3 STUDY_ROUTE_INTERRUPTED: nicht am Ziel, keine aktive Route; einmal zusätzlicher REST-Block. Auslöser des Routenausfalls noch nicht eindeutig belegt.

## Regression
QUICK 38/38 Schritte, 418/418 gemeldete Tests PASS (Node 22.16.0). Der Testplan wurde vor Registrierung des neuen Activity-Budget-Schritts gestartet; die fünf neuen Tests und vier aktualisierten Smoke-Tests wurden danach separat erfolgreich ausgeführt. Neuer Schritt ist für künftige QUICK/FULL-Läufe registriert. Sieben Architektur-/Runtime-/Projekt-Gates PASS. FULL nicht gestartet; 72h pro Seed und Mac weiterhin offen. Keine belastbare Performance-Messung (parallel ausgeführte Tests).

## Nächste Priorität
AP06.5: Ursprünge konkurrierender MOVE_LOCAL-Aufträge ermitteln; vorsorgliche Pflege, akute Bedürfnisse und geschützte Ruhe fachlich getrennt behandeln; gemeinsame BEGIN/CONTINUE-Regel, keine stillschweigende Änderung historischer Replay-Regeln. Gezielt Bewegungszweck, Umwege, Pendeln und Wartezeit untersuchen. Keine Freizeitquoten oder künstliche Hobbys erzwingen.
