# AP06.5c – Versionierte lokale Autonomie (24.11.2026)

Status PARTIAL. Aus AP06.5b fortgesetzt. Neuer optionaler Testmodus `open-stable`: identische Hostkonfiguration wie `open-purpose`, aber persistierte `localSpace.autonomy.schemaVersion: 2`. Die allgemeine Landmarkbewertung berücksichtigt die aktuelle Kachel, wenn sie einem zulässigen Landmark entspricht und der Pfad die Länge eins hat; der beste aktuelle Landmark erzeugt STAY ohne Schrittaufgabe. Explizite Erholungs-, Yield- und soziale Versammlungszweige bleiben unverändert. V2-Sensing nimmt weiterhin sichtbare Personen und Stimmung wahr, setzt aber während einer kanonisch gültigen kurzen STUDY-Beschäftigung keinen freiwilligen APPROACH-Weg. Keine Änderung von Bedürfnisschwellen, Zeit, Lager, Material oder Eigentumsregeln.

Weltidentität: gespeicherte V1 bleibt V1, neue V2 wird beim Wiederöffnen erkannt, ein ausdrücklich abweichender Versionswunsch verweigert den Start. Kein Reset, keine stille Migration, Standard-Neustart unverändert. Die kanonische V1-Planprüfung wurde lediglich in eine gemeinsame Hilfsfunktion extrahiert; historischer V3/V4-Integrationstest mit Kaltstart PASS. Keine neuen externen Abhängigkeiten.

## Freie A/B-Beobachtung
Drei neu ausgeführte 1440-Minuten-Pilotwelten mit Seeds 17, 41, 73; alle striktes Replay, SQLite-Kaltstart und Zustandsvergleich PASS. Referenzen sind die drei bereits verifizierten AP06.5b-Pilotberichte (nicht erneut ausgeführt). Der neue Vergleich prüft Modus, Seed, Dauer, initiale Projektion, Konfiguration (nur Autonomieversion darf abweichen) und identische Bewegungsauditversion V2. Keine Teststeuerung, keine injizierten Erinnerungen/Arbeitsaufträge.

| Seed | TRAVEL alt/neu | REST_WINDOW alt/neu | Ruhewege alt/neu | STUDY bestätigt alt/neu | STUDY gescheitert alt/neu | Praxis alt/neu |
|---|---:|---:|---:|---:|---:|---:|
|17|5648/4911|1660/1619|42/29|4/3|1/0|2/2|
|41|5407/5472|1471/1243|54/21|4/2|1/1|2/3|
|73|6069/5064|888/1955|45/25|4/4|1/0|2/2|
|Summe|17124/15447|4019/4817|141/75|12/9|3/1|6/7|

Je Arm 25.920 Personenminuten. TRAVEL 66,06% → 59,59%, -1677 Personenminuten bzw. -93,17 Min./Bewohner-Tag. Seed 41 +65 Min. TRAVEL (kein universeller Effekt). Autonome REST MOVED-Schritte 3800→2502 (-34,16%); wiederholte Ruheaufträge derselben Person binnen 60 Min. 58→1 (Indikator, nicht automatisch unnötiger Weg). REST_WINDOW 4019→4817, DAY_RECOVERY 183→127, WAIT_UNKNOWN 2241→2706 (nicht als Freizeit zu zählen), SOCIAL_COMMITMENT 107→22 (dokumentierte Bindung, nicht Gesprächsminuten), WAIT_ROUTE 756→752. STUDY 80%→90% der abgeschlossenen Versuche, weniger Versuche und weniger bestätigte Beobachtungen; laufende Intents nicht als beendet gezählt. Über soziale Annäherung zugeordnete STUDY-Abbrüche 1→0; neue Regel blockiert nur die freiwillige Annäherung während belegter gültiger STUDY. Stündlich abgetasteter Hunger maximal 85 je Welt, am Ende Brot/Äpfel vorhanden; keine Gesundheits-/Langzeitgarantie. Unbekannte Wartezeit weiter differenzieren, Ruhe und Sozialkontakte nicht verwechseln.

## Freie Praxis
Alle sieben Receipts: Nora, Hausarbeitsplatz, vorhandenes Kerzenset-Rezept, jeweiliger eigener Beobachtungsbeleg und frühere strukturierte Entdeckung aus begrenztem privatem Recall bestätigt. Erste/zwei weitere Arbeitszeiten Seed 17: 6/5 (Minute 1399/1735), Seed 41: 6/5/5 (1141/1483/1776), Seed 73: 6/5 (1143/1481). Erste freie dritte Übung bestätigt, kein zusätzlicher Zeitgewinn nach dem zweiten Versuch. Keine neue Kompetenzkategorie und keine Aussage über Interessenvielfalt oder freie Bildung anderer Bewohner. Das Ausbleiben weiterer Produktion ist ein gültiges Simulationsergebnis.

## Tests
Node 22.16.0; Build mit vorhandener TypeScript-Version 5.8.3 (Lockfile 5.9.3), Runtime-Fingerabdruck 127 Module erneuert. 5 neue gezielte V1/V2-Tests PASS; 30 zusätzliche Regressionen PASS; 1 Vergleichstest PASS. 7 Architektur-/Runtime-/Lerngates PASS, zusätzlich Projektvertrag PASS. Die neuen Tests sind im QUICK-/FULL-Schritt `activity-coordination` registriert. Drei vollständige Tagesläufe PASS. Die erste Testfassung verwendete uninitialisierte Scheduler-Agenten und eine durch die Karte verdeckte Sichtposition; beide Fixture-Fehler wurden korrigiert und die 5 Tests erneut ausgeführt. Keine Änderung der Produktionsregeln.

QUICK: 447/447 gemeldete Tests, 40/40 Schritte PASS (173.2 s).

## Nächster Schritt
AP06.6: beiläufige Wahrnehmung auf echten Alltagswegen, über eigene bestätigte Sicht mit deduplizierten Erinnerungen, explizit versionsgebunden. Zugleich die gesunkene Sozialbindung und höhere unbekannte Wartezeit untersuchen: reale Kontakte, soziale Annäherung und individuelle Freizeit nicht künstlich erzwingen. Tagesruhe-/Versorgungskoordination weiter messen, insbesondere Seed 41. Nicht noch einmal pauschal Bewegung unterbinden. FULL, 72h pro Seed, sieben Tage, allgemeine Interessenvielfalt und Mac-Betrieb bleiben offen. Keine automatische Aktivierung des Piloten.
