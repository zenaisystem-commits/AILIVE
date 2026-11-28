# DEV68f4c4 – Preventive Maintenance Preference

## Stammbaum
- Host / Wartung: `maintenance-foresight.mjs` erweitert die bestehende reine Verschleißprognose um die gemeinsame Arbeitsplatzbewertung.
- Host / Arbeit: `resident-task-arbiter.mjs` und `livelihood-policy.mjs` verwenden denselben Vertrag bei neuen Aufträgen. Gemeinsamer Computer nur bei ausreichenden Zustandspunkten (25 für einen neuen Auftrag); andere erreichbare Arbeitsplätze bleiben zulässig. Aktive Aufträge behalten den kanonischen Fortschritt und bevorzugen bei zu wenig Restverschleiß einen erreichbaren alternativen Arbeitsplatz; wenn keiner verfügbar ist, bleibt die bisherige Weiterführung bzw. Stagnationsregel. Keine neue Abbruchregel.
- Host / Forschungsprofil: MAINTENANCE übernimmt INCOME ohne zusätzliche Ressourcenknappheit oder koordinierte Beschaffung. Profilmarker, Seed, offline only, kein Live-Start, kein Standard-Opt-in. Manuelles Kopieren zwischen Modi mit identischer kanonischer Weltkonfiguration ist nicht auf Engine-Ebene unterscheidbar.
- Der vorhandene Wartungsdispatcher bleibt vor neuen Arbeitsaufträgen, Reparaturgrenze 60 unverändert. Keine neue Reservierung, keine neue Autorität, keine neue Gesetzgebung. Keine pauschale Aufhebung von Bedürfnis- oder Intentionsschutz. Prognose nutzt bekannte Verschleißkosten; konkurrierende Nutzung kann den Zustand nach der Auswahl verändern.

## Abnahme
20 gezielte Tests, einschließlich Grenzwerte 0/24/25/60/120, laufende Reparatur, gemeinsam genutzte Auswahl und tatsächlicher Dispatcher mit kontrolliertem Read-View (keine echte Auftragsbuchung), Profil/SQLite-Neustart. Sechs Architektur- und Sicherheitsgates. `node simulation/scripts/verify-preventive-maintenance.mjs`: zwei frische Seed-17-Welten, je 15 Minuten, vier identische `verify()`-Stichproben, je ein erfolgreicher Kaltstart; Gerät noch gesund. Beleg JSON.

## Offene Gates
Keine autonome vorbeugende Reparatur, kein vermiedener Ausfall im Freilauf und kein Wohlfahrtsgewinn belegt. Alternative Arbeitsplätze und laufende Aufträge im Pilot benötigen gezielte persistente Integrationstests. Repräsentative Abnutzungsbedingungen und längere A/B-Läufe vor Freigabe; Standard bleibt unverändert. QUICK/FULL, GUI/Mac, GitHub offen. Danach kombinierte Krisen und Lernen.
