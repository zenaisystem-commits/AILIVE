# AP06.3 – Sicht- und erinnerungsgebundene Neugier (24.11.2026)

## Implementierung
- Optionaler `OPEN_CURIOUS`-Pilot, nur mit Memory V4. Normale Welt, historisches OPEN und Ereignisschemata unverändert. Keine Migration.
- Sichtbarer, noch nicht durch eigene strukturierte Entdeckungen belegter Kataloggegenstand kann kurze erreichbare Annäherungen (1–4 Wegschritte) motivieren. Kein Wissen über verdeckte Objekte; Welt bestätigt erst tatsächliche Ankunft.
- STUDY berücksichtigt mehrere echte Erinnerungsorte, aktuelle direkte Sicht, kürzeren Weg und 180 Minuten zielbezogene Abbruchpause. Vorhandene globale STUDY-Pause und Grundbedürfnisse bleiben erhalten. Noch keine eigenständige Interessenentwicklung oder neue Abbruchautorität.
- ROAM-Pausen (90 Minuten nach bestätigter Ankunft, 30 nach gescheitertem Versuch) werden vor teurer Routensuche ausgewertet. Keine neuen Datenbanken oder Agenten. Keine belastbare Performancebeschleunigung gemessen; Läufe parallel, nicht direkt mit früheren isolierten Laufzeiten vergleichbar.

## Prüfung
61/61 gezielte Tests, 2/2 historische V3-Integrationen, 2/2 V4-Integrationen; sieben Architektur-/Projekt-/Runtime-Gates PASS. Node 22.16.0. Keine TypeScript- oder dist-Änderung, deshalb kein neuer TypeScript-Build. QUICK/FULL nicht komplett ausgeführt. Die V4-Gate-Ergänzung wurde nach Start der Tagesläufe ergänzt und separat im Smoke-Test geprüft; alle Tageswelten liefen bereits mit V4.

## Freie Tagesläufe, je 1440 Minuten, kein Bau/Governance, sechs Bewohner
| Seed | Journalereignisse | ROAM bestätigt | STUDY bestätigt | STUDY gescheitert | Praxisbelege | Kaltstart |
|---|---:|---:|---:|---:|---:|---|
| 17 | 9526 | 25 | 2 | 5 | 0 | PASS |
| 41 | 9129 | 18 | 1 | 8 | 0 | PASS |
| 73 | 9916 | 22 | 3 | 7 | 0 | PASS |

Seed 17 gegenüber AP06.2: 25 statt 20 Erkundungen, 2 statt 1 bestätigte Beobachtung, weiterhin 5 gescheiterte STUDY-Versuche. Jonas und Nora untersuchen Kühlschrank. Seed 41: Tim untersucht Leseplatz; Seed 73: Tim zweimal und Nora einmal Kühlschrank. Insgesamt 65 bestätigte Erkundungen, 6 bestätigte Beobachtungen, 20 gescheiterte Beobachtungen, keine Praxis. Werkstatt meldet in allen drei Welten jede Minute `NO_INTERESTED_WORKER`. Kein freier Werkbank-Nachweis. Seeds 41/73 haben keine gleich langen alten Kontrollläufe; Unterschiede zwischen Seeds sind keine kausalen A/B-Belege.

## Offene Gates und nächster Schritt
- Abbruchursachen genauer trennen: Bedarf, konkurrierender Versorgungsvorgang, fremde Bewegung, Sichtverlust, Zielwechsel. Keine pauschale Unterdrückung von Körperpflege. Beobachtungspausen nicht als Fehler kaschieren.
- Freie Erkundung des Hauses und individuell sinnvolle Freizeit: beobachten, ob Alltagswege überhaupt in die Nähe der Werkbank führen; nicht objektspezifisch erzwingen. Aktuelle Neugier nutzt nur sichtbare Objekte und bestehende ROAM-Ankunftsereignisse, keine beiläufigen neuen Gedächtnisereignisse. Bei ausschließlich blockierten Neuheitszielen ist ein weiteres Fallback zu prüfen.
- 72h über drei Seeds, echte freie Praxis und Wiederholung, Garten-Plot-Identitäten, QUICK/FULL und Mac-Abnahme offen. Kein externes LLM getestet. Standardstart unverändert.

Reproduktion: `node simulation/scripts/verify-free-practice.mjs --minutes 1440 --seed 17 --mode open-curious` (entsprechend 41, 73). Alle drei JSON-Berichte enthalten verifizierte Endzustände, Outcomes, private Gedächtnisprojektionen und Diagnosen.
