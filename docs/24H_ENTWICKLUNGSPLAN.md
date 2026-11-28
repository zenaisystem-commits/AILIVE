# AI Living World – 24-stündige Entwicklungsserie

**Aktualisiert:** 17.11.2026 · **Zeitzone:** Europe/Amsterdam  
**Automatische Läufe:** 17.11., 06:00–18.11., 05:00 (24 stündliche Aufrufe)  
**Abschlussbericht:** 18.11., 06:00  
**Startbasis:** `AI_Living_World_Sprint_A_Stabilized.zip`, anschließend jeweils **neuester nachweislich geprüfter Stand** im Ordner `/AI-Living-World-Entwicklung/`.

## Regeln für jeden Entwicklungslauf

- Genau **eine** fortlaufend entwickelte `ai-living-world-main`-Welt. Keine H5/H6/H7-Weltvarianten; Test-Seeds dürfen ausschließlich temporäre, danach gelöschte Fixture-Datenbanken verwenden.
- Vor Änderung den neuesten tatsächlich verfügbaren Stand laden und Quellcode, Startwege, Tests und kürzliche Änderungen prüfen. Bei fehlendem Zugriff keine Parallelversion aus einem veralteten ZIP produzieren.
- Nach Codeänderung gezielte Tests und passende Regression; real nicht geprüfte Teile als offen benennen. Keine erfundenen LLM-/Browser-Erfolge.
- Alle NPC-Handlungen beeinflussen nur über autorisierte Kommandos den kanonischen WorldStore. Keine zweite Weltwahrheit in UI, KI oder Skript.
- Nur eine kleine zusammenhängende Änderung pro Lauf; Erkenntnis, Tests, offene Risiken und Ablageort dokumentieren.
- Neuestes Projekt-ZIP sowie kurzes Übergabeprotokoll persistent in `/AI-Living-World-Entwicklung/` ablegen. Keine API-Schlüssel, `.env`-Dateien mit Secrets, `world.sqlite`, SQLite-WAL/SHM-Dateien oder persönlichen Spielstände veröffentlichen.
- Fehlgeschlagene Tests und neue Blocker haben Vorrang vor weiteren Features. Stundenintervalle begrenzen die **Versuche**, nicht garantierte Feature-Fertigstellungen.

## Abhängigkeitsgeordneter 24-Punkte-Backlog

1. Mehr-Seed-Langlaufprüfer: Weltzeit, Ressourcenbilanzen, Journal/Neustart, reproduzierbare Berichte; zunächst Smoke.
2. Den vollständigen 72h-Test mit Seeds 17/41/73 durchführen oder sinnvoll aufteilen; Leistungs- und Fehlerursachen dokumentieren.
3. Zusätzliche Worst-Case-Seeds und Knappheit prüfen; Ressourcen- und Geldinvarianz gegen alle Statusübergänge.
4. Historische Regressionen gegen denselben aktiven Kern erweitern, ohne Legacy-Welten zurückzubringen.
5. Crash-/Reopen-Matrix mitten in Bewegung, Essensabsicht, Arbeit und Garten; kein Phantom-Erfolg.
6. Intent-Timeout/Cancellation und erneute Entscheidung nach Misserfolg; kein Endlosversuch.
7. Ereignis- und Entscheidungs-Trace vereinheitlichen: Ursache → Absicht → akzeptierter Auftrag → bestätigte Wirkung.
8. Modellaufrufkosten und Limits pro Agent/Welt/Sim-Zeit messen; nicht gemessene Nutzung als `unknown`.
9. Gemini-Provider-Smoketest **nur** bei konfigurierten gültigen Schlüsseln; sicherer Offline-Fallback.
10. Trigger-/Cooldown-Strategie für soziale, knappe und kreative Entscheidungen (keine Dauerabfragen).
11. Bereits vorhandenen Relationship-Read-Model-Vertrag prüfen, Quellen und Sichtbarkeit pro Person begrenzen.
12. Individuelle Erinnerungen zur Auswahl relevanter historischer Erfahrungen lesen; kein Gedankenlesen.
13. Hybrid-Entscheidungsplaner gegen Hunger, Schlaf, Bad, Hilfe, Arbeit vergleichen und doppelten Skriptwettlauf vermeiden.
14. Ein überprüfbarer Kontaktversuch: Annäherung ist noch kein tatsächliches Gespräch.
15. Kontakt/Antwort in kanonischem Journal erfassen; Abwesenheit und Ablehnung zulassen.
16. Soziale Hilfe-Anfrage aus realer Knappheit, nicht aus geskripteter Begegnung.
17. Angebot, Annahme und tatsächliche Übergabe auf Rechte, Nähe und Bestände prüfen.
18. Beziehungsänderung nur nach bestätigten Ereignissen und subjektiver Bewertung.
19. Wissensweitergabe/Vertrauen/Quelle aus bestehenden Memory-/Relationship-Modulen ohne zweite Datenbank.
20. Beziehungs-Inspector: Was weiß der NPC? Was wurde bestätigt? Warum diese Entscheidung?
21. 72h-Sozialsimulation mit mehreren Seeds und ausdrücklich negativen Ausgängen.
22. UI-Smoke mit echter Browserinteraktion, Screenshot und Vergleich mit dem autoritativen Journal.
23. End-to-End-Regression über Neustart, Intent, soziale Reaktion und Ressourcen-Transfer; Migrationen dokumentieren.
24. Konsolidieren, Tests erneut ausführen, Projektstand mit sauberem ZIP und Übergabebericht freigeben.

**Priorität vor Nummerierung:** Ein Lauf darf bei seinem Thema bleiben, wenn ein Defekt nicht behoben ist; er soll nicht einen der Punkte als „erledigt“ markieren, bloß weil eine Stunde vergangen ist. Vor neuen umfangreichen Mechaniken zuerst Stabilität und Nachvollziehbarkeit sicherstellen.

## Finale Auswertung (18.11.2026, 06:00)

Für jeden der 24 Durchläufe: tatsächlich ausgeführter Schritt, Tests, Ergebnis/Blocker und neue Datei. Danach gemeinsam: neuester geprüfter Gesamtstand, offene Defekte, Tests/Nichttests und drei nächste Prioritäten. Kein erfundener Fortschritt aus bloßen Planpunkten.
