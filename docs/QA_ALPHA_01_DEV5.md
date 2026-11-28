# Alpha 0.1 DEV.5 – Anpassung bei fehlender Nahrung (25.11.2026)

Basis DEV.4, formale Freigabe PARTIAL. Host-Verhaltenskorrektur für bestehende PANTRY-Absichten und persönliche Zielsteuerung (auch andere aktivierte Zielpiloten); keine Änderung des kanonischen Kerns, TypeScript, kompilierten dist-Modulen, Alpha-Profils oder Persistenzformats. Alte Ereignisse bleiben unverändert, aber zukünftige Entscheidungen einer geöffneten Welt können sich ändern. Alte versionierte Prüfläufer-Fixtures nicht über diese Änderung fortsetzen.

## Befund und Korrektur
- Ausgewählte Nahrung ist keine Reservierung. Bei fehlendem Artikel wird PANTRY an freier Entscheidungsgrenze invalidiert, selbst wenn keine neue Wahl angeboten wird. Laufende Wege werden nicht abgebrochen; eigener Bestand und bereits bestätigte Mahlzeit haben Vorrang. Bestehende Fristen, Rechte, Care- und Bewegungsprüfung bleiben erhalten.
- Die 30-Minuten-Sperre einer PANTRY_EMPTY-Invalidierung betrifft bei der Zielwahl nur denselben Artikel, wenn eine andere konkrete, aktuell angebotene Nahrung existiert. Andere Fehlergründe und Sperren bleiben erhalten. Keine direkte Neuzuteilung, keine synthetischen Vorräte oder Mahlzeiten; erneute Registrierung mit eigener Trace-ID und kanonischen TAKE/EAT-Kommandos. Keine pauschale Abschaffung des Cooldowns.
- Zwei neue Regressionstests in resident-goal-pilot.test.mjs und cognition.test.mjs. 12 + 19 gezielte Tests PASS, 9 Architektur-/Vertragsgates PASS. Node 22.16.0 Linux. Initialer Syntaxfehler in einer Klammer korrigiert vor erfolgreichen Tests. Keine neue QUICK-/FULL-Abnahme.

## Freier A/B-Lauf
Zwei frische Alpha-Welten, Seed 17, 631 simulierte Minuten (480–1111), keine injizierten Zustände oder NPC-Kommandos. Headless `app.advance(1)` mit identischer Profilkonfiguration, kein automatischer Watchdog-Lauf. Beide vollständige strikte Verifikation und erneute Öffnung mit exakt gleichem Proof pro Variante. Referenzhash identisch mit historischem DEV.4 Beobachtungslauf. Rohberichte `QA_ALPHA_DEV5_PANTRY_BEFORE.json`, `QA_ALPHA_DEV5_PANTRY_AFTER.json`. Reproduktionsskript `simulation/scripts/verify-pantry-replan.mjs` (Pfad zur jeweiligen Projektversion, Ausgabepfad, Minuten, Seed). Erfasst die Vorräte vor/nach der Minute eines Abschlusses, nicht alle Ereigniszwischenstände; Ledger-Ring kann bei sehr vielen gleichzeitigen Ereignissen Einträge verlieren.

| Bewohner | Altes Brot-Vorhaben invalidiert | Alte nächste bestätigte Apfelmahlzeit | Neue nächste bestätigte Apfelmahlzeit | Zeit bis zur Mahlzeit alt → neu |
|---|---:|---:|---:|---:|
| Lea | 563 | 765 | 564 | 202 → 1 min |
| Tim | 566 | 608 | 580 | 42 → 14 min |

Vorher und nachher bleiben die Brot-Invalidierungen ehrlich sichtbar. Referenz: vor und nach beiden Invalidierungsminuten 4 Äpfel vorhanden. Neu: bei Lea 4, bei Tim 3 Äpfel. Die erneute Apfelabsicht wurde jeweils in der nächsten Minute registriert. Neue Mahlzeiten sind kanonisch bestätigt; keine zusätzlichen Ressourcen. Beide Welten beginnen gleich, erste vier Brotmahlzeiten identisch. Gesamtzustand erwartungsgemäß verschieden.

| Endzustand | DEV.4 | DEV.5 |
|---|---:|---:|
| Journalereignisse | 4419 | 4354 |
| Registrierte Absichten | 27 | 25 |
| Bestätigte Absichten | 21 | 20 |
| Invalidiert | 2 | 2 |
| Gescheitert | 0 | 1 |
| Kühlschrank Brot/Apfel | 1/2 | 2/5 |
| Hunger Jonas | 63 | 63 |
| Hunger Lea | 32 | 32 |
| Hunger Mia | 61 | 61 |
| Hunger Nora | 32 | 68 |
| Hunger Sarah | 29 | 42 |
| Hunger Tim | 71 | 36 |

Lokaler Erfolg; keine allgemeine Verbesserung der Versorgung nachgewiesen. Weitere Auswirkungen (Noras/Sarahs Hunger, zusätzliche gescheiterte Absicht) und Mehrseed-/Mehrtageregression offen. Kein Nachweis reduzierter Gesamtwege. Bekannte Erholungsursachen unverändert, ebenso Mac-/Browserabnahme, Lockfile-Build, QUICK, FULL, 24/72h Mehrseed und Beobachtung bis tatsächlichem Stillstand. Keine Spielstände, Schlüssel oder privaten Logs im Release.
