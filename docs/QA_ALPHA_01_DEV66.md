# DEV66 – Kitchen & Cooking / QA

Basis: unverändertes geliefertes DEV65-Archiv. Ein kanonischer Garden-Ledger und bestehender Simulationszeitvertrag; keine neue Datenbank. Neue und bestehende Alpha-Welten mit sortenbezogenem Erntebestand aktivieren die Funktion einmalig durch `GardenCookingEnabledV1`; alte Ereignisse behalten ihre ursprünglichen Regeln. Ein Downgrade erfordert eine Sicherung vor der Aktivierung.

## Mechanik
- Zwölf Rezepte, 4–21 Minuten; Vorbereitung und ggf. Kochen. Exklusive Sitzung am Küchenvorrat mit konkreter Positionskachel. Zutaten bleiben bis zum Abschluss physisch im bestehenden Ledger, sind aber für Rohverzehr und Saatgutgewinnung nicht verfügbar.
- Der Start benötigt reale Zutaten, den bisherigen Zwei-Einheiten-Puffer, passenden Hunger, Anwesenheit und freie Kapazität. Nach dem Start werden nur aufeinanderfolgende bestätigte Modellminuten gezählt. Doppelte Minuten werden abgelehnt; fehlende Minute, Bewegung, Pflegebedarf oder konkurrierende Aktivität kann die Sitzung beenden. Abbruch gibt alle Zutaten frei, Abschluss verbraucht sie exakt einmal und senkt Hunger über den bestehenden Mahlzeitenbeleg.
- Fortschritt über bestehende NPC-Kommandos, vom Host pro Tick angestoßen; kein eigener System-Observer-Vertrag wie bei DEV65. Gemeinsamer optionaler Aufgaben-Arbiter und lokale Autonomie respektieren die Sitzung. Kein globaler Lock für alle denkbaren Befehle.
- Dashboard zeigt aktives Rezept, Phase und Fortschritt; Figurenanimation nur bei frischer bestätigter Anwesenheit. Keine neuen Sprite-Dateien.

## Nachweise
- 56/56 gezielte Regressionstests (Garten, Bedarf, Saatgut, Archivierung, Übergabe, Möbelnutzung, Aufgaben-Arbiter, Mahlzeitenlernen und neue Kochtests).
- 42/42 zusätzliche Tests (alle zwölf Rezepte, echte im Domain-Fixture gepflanzte und geerntete Zutaten, Bestandsvalidierung je Minute, Animation, Renderer, Dashboard-Semantik; teilweise überlappende Tests). Nach zusätzlicher Kochpose: 9 Animationstests, siehe Testlauf.
- SQLite: einmalige Aktivierung, kaltes Wiederöffnen und gleicher Journalnachweis, erneute Aktivierung abgelehnt. Kein kompletter SQLite-Kochlauf mit Neustart in aktiver Sitzung; die Kochmechanik wurde in kontrollierten Domain-Fixtures überprüft. Keine autonome Langzeitabnahme.
- Grenzdiagnose: 6 CONFIRMED, 2 LIMIT. Parallele Gartenarbeit und sortenbezogenes Saatgut offen; Kochen als zeitabhängiger Prozess bestätigt (isolierte Fixtures).

## Grenzen
Ein Küchenplatz am bestehenden Kühlschrank-Landmark, keine getrennten Arbeitsplatten/Herde/Öfen, keine Energie- oder Wasserabrechnung, keine fertigen Mahlzeiten im Inventar, keine Ausgabe an andere Personen und kein Verderb. Zubereitungsabschluss und Essen bleiben atomar. Zutaten werden bei Abbruch vollständig freigegeben, kein Teilverbrauch. Zeitwerte sind vorläufig. Alte Gärten ohne typisierte Erntebestände werden nicht migriert. Mac-/Live-Browser, vollständige Systemregression, echte KI-Provider und Mehrtageläufe nicht geprüft. DEV67 soll die zwei noch offenen Gartengrenzen adressieren.
