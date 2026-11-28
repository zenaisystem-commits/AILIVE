# QA – vorhandene Agenten-Eigeninitiative im Vergleich

**22. November 2026 · Neue Diagnose und Regressionstests · keine Produktionsverhaltensänderung**

## Ausgeführte Prüfungen

| Prüfung | Ergebnis | Geltungsbereich |
| --- | --- | --- |
| `test:agency:ablation` | **1/1 PASS** | 3 Minuten, Seed 17, drei Varianten, 3 SQLite-Neustarts |
| Separater Drei-Seed-Kurzvergleich | **9/9 Variantenläufe PASS** | Seeds 17, 41, 73 × je 3 Minuten, jedes Journal geprüft und kalt gestartet |
| Ein-Seed-Praxistest | **3/3 Variantenläufe PASS** | Seed 17 × je 60 Minuten; Weltprüfung, Mahlzeitenbeleg, SQLite-Kaltstart |
| Gesamtes QUICK-Profil | **369/369 Tests, 33/33 Schritte PASS** | Neuer Test enthalten; 107,3 Sekunden, ununterbrochen |
| Architektur, Projektvertrag, Build-Fingerabdruck | **PASS** | Bestehender Architekturstandard unverändert |
| Mehrseed-Langvergleich 60 Minuten | **OFFEN: TIMEOUT** | Kein Bericht, daher kein PASS und kein Vergleichsergebnis |
| FULL und 30-Tage-Mehrseed-Emergenz | **OFFEN** | Nicht in dieser Runde ausgeführt |

## Beobachtung im 60-Minuten-Lauf, Seed 17

| Modus | Eigene Ziel-Pilot-Registrierungen | Bestätigte Ziel-Pilot-Folgen | Mahlzeiten insgesamt | Leitung angelegt |
| --- | ---: | ---: | ---: | --- |
| bisherige automatische Entwicklung | 0 | 0 | 1 | ja |
| offen, Pilot aus | 0 | 0 | 1 | nein |
| offen, vorhandener Pilot aktiv | 2 | 1 | 2 | nein |

Die *bestätigte* Pilot-Nahrungshandlung hat ihren tatsächlichen Beleg im normalen `life.history` desselben Bewohners und ist damit keine erfundene Buchung. Die zweite Zielintention war am Ende des Fensters noch offen. Die differierende Mahlzeitenzahl ist **kein Maß für bessere Persönlichkeit, Kreativität oder gesellschaftliche Emergenz**.

## Reproduzierbarkeit und Nachvollziehbarkeit

- `simulation/scripts/verify-agency-ablation.mjs`: ausschließlich bestehende Host- und Goal-API; drei Konfigurationen, echte Weltprojekte, getrennte temporäre SQLite-Dateien.
- `simulation/scripts/verify-agency-ablation.test.mjs`: kalter Neustart, Berechtigungs- und Abschaltgrenzen, Hash und Weltidentität.
- `test-reports/agency-ablation-3-seed-short.json`: maschinenlesbare Kurzläufe (eigene Testwelten, kein echter Spielstand).
- `test-reports/agency-ablation-seed17-60min.json`: maschinenlesbarer Ein-Seed-Lauf mit Mahlzeitenbelegen.
- `test-reports/latest-quick.json`: vollständige Testläufer-Abnahme der Arbeitskopie.

## Entscheidung für die nächste Runde

1. **Nicht** automatisch alle Agenten-Piloten im produktiven Start aktivieren.
2. Die nächste technische Frage ist der End-to-End-Nachweis bestehender Eko-Erfahrung: eine belegte Erfahrung soll zu einer erkennbar anderen **autorisierten** Wahl führen und nach dem Neustart kausal nachvollziehbar bleiben.
3. Keine neuen Architekturports, keine zweite Ziel-/Gedächtnisverwaltung, keine verpflichtende Stadtgründung; vorhandene Verträge zuerst instrumentieren.
4. Einen langen Mehrseed-Test nur dann als PASS melden, wenn alle Seeds vollständig abgeschlossen und ihre Belege gespeichert sind.
