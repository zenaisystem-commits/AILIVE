# DEV68f4d – Kombinierte Krisen und Abhängigkeiten

## Stammbaum und Sicherheitsvertrag
- Forschung/Verifikation: `verify-combined-crisis.mjs` kombiniert den vorhandenen Ausfallversuch mit den bestehenden INCOME- und SCARCITY-Profilen; keine neue Engine, kein neues Profil, keine neue Autorität oder Veränderung gesellschaftlicher Regeln.
- `verify-autonomous-outage.mjs` akzeptiert zusätzlich den bereits vorhandenen SCARCITY-Modus, Standard INCOME unverändert. Frische temporäre SQLite-Welten, keine Kopie produktiver Spielstände, kein externer Mind. Nach der kontrollierten Verschleißvorbereitung nur regulärer Host-Freilauf.
- Vier Arme: Depot 48+48 bzw. 2+2; Computer 120 bzw. 0. Seed 17, identische Uhrzeit nach Vorbereitung (690), je 45 Beobachtungsminuten. Kontrollierter Verschleiß durch 120 bestätigte Arbeitsminuten mit Abbrüchen, gesunde Referenz durch Wartezeit. Unterschiedliche Vorgeschichte; ausdrücklich kein reiner Kausalvergleich für Verschleiß. Keine Aktivierung von MAINTENANCE oder COORDINATED.
- Lebensmittel- und Wasserbilanz bei jeder Stichprobe, kanonische Verifikation und Kaltstart bei Minute 23/45. Bestellhistorie muss die Ausgangshistorie erweitern, andernfalls Abbruch der Auswertung. Geldreservierung nicht als endgültige Ausgabe behandeln. Fehlende Reparatur bleibt fehlende Reparatur.

## Beleg
`node simulation/scripts/verify-combined-crisis.mjs all 17 45` (alternativ einzelne Arme über deren IDs). Vollständiger zusammengeführter Beleg: `DEV68f4d_COMBINED_CRISIS_PROOF.json`.

Vier erfolgreiche Freiläufe, insgesamt 180 autonome Minuten, 8 Kaltstarts. Endversionen 1044/1202/1045/1203 (inkl. Vorbereitung, nicht nur Beobachtung). Alle vier: 226/270 Personenminuten mindestens ein kritisches Bedürfnis, 135/270 hoher Hunger; Kühlschrank unverändert 4+4, keine Mahlzeit oder Depotübertragung während des Fensters. Kein Einkommen, keine beobachtete Reparatur. Beide knappen Welten: Jonas bestellt bei Minute 691 je 12 Äpfel für 1440 Cent, Ankunft geplant 781, Beobachtungsende 735; noch keine Lieferung. 58560 Cent verfügbar, 1440 gebunden, 0 endgültig ausgegeben. Normale Welten 60000 Cent verfügbar, keine Bestellung. Defekter Computer bleibt 0; gesunder 120.

25 gezielte Tests (6 neu), sechs Architektur-/Sicherheitsgates, 386 geprüfte Produktionsdateien, 128 Runtime-Kernmodule unverändert. QUICK-Eintrag ergänzt, vollständige Suite nicht ausgeführt.

## Entdeckte Abhängigkeit und Entscheidung
`HOUSEHOLD_ORDER` (domain-household.ts) setzt u.a. lokale Position, Berechtigung, verfügbaren Bestand und Geld voraus, aber keinen funktionsfähigen Computer. Lebensmittelbestellung funktioniert daher auch im Ausfall. Werkzeugbestellung und digitale Arbeit verwenden andere technische Voraussetzungen. Das ist eine bestehende modellierte Abstraktion, keine nachgewiesene bewusste Umgehungsstrategie des Bewohners. Vor künftiger Änderung explizite Beschaffungskanäle (z.B. lokaler Handel, Telefon, Computer), deren Erreichbarkeit, Kosten und Berechtigungen spezifizieren. Keine stillschweigende Einführung einer Computervoraussetzung; sie könnte die Versorgung verschlechtern. Neue Kanalmechanik nicht implementiert.

## Offene Gates
Kurze Beobachtung endet vor Lieferung. Hohe Ausgangsbelastung durch Vorbereitung und nur ein Seed; keine autonome Wiederherstellung, keine Ausfallvermeidung, kein Wohlfahrtsgewinn belegt. Nächster sinnvoller Versuch: repräsentativerer Start, Beobachtungsdauer über Liefertermin und Erholung hinaus, gezielte Messung beobachtbarer individueller Erfahrungen für DEV68f5. Lernbelege nur bei bestätigten, dem jeweiligen Bewohner zugänglichen Ereignissen; unbekannte Ursachen nicht als Gewissheit speichern. QUICK/FULL, Langzeit, GUI/Mac, GitHub offen.
