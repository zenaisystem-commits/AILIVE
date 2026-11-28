# P1b – Vor freiwilligem Nahrungstransport die eigenen Grundbedürfnisse prüfen

Stand: 20. November 2026 · Grundlage: `AI_Living_World_P1_2026-11-20.zip`.

## Beobachtung, nicht nur Vermutung

Ein regulärer P07-Hostlauf mit Seed 17 (480–840 Simulationsminuten, keine Mind-/Provider-Anfragen und keine Operatoraktionen) zeigte, dass Jonas bei Simulationsminute 537 für den Transport von Lebensmitteln eingeteilt wurde, obwohl sein Hunger ungefähr 80 betrug und die Küche noch essbare Lebensmittel enthielt. Bis Minute 690 blieb er mit diesem Auftrag belegt und erreichte Hunger 85; er aß erst in Minute 736. Vor dem Eingriff hatten alle sechs Personen bis Minute 840 gegessen und zwei bezahlte Aufträge abgeschlossen. Die Welt war also funktionsfähig, priorisierte jedoch eine freiwillige Gemeinschaftsaufgabe ungünstig.

## Geänderter Hostpfad

Datei: `simulation/sandbox-web/food-supply-policy.mjs`.

- Bei **neuer** `LIFE_SUPPLY_ASSIGN`-Vergabe prüft die Policy die vorhandenen Küchenvorräte inklusive eingelagertem Gemüse sowie Hunger, Blasendrang und Hygiene des Bewerbers.
- Ist in der Küche noch Essen vorhanden, kommt ein Bewohner nur infrage, wenn Hunger höchstens 70 und Blasendrang unter 73 liegt und keine andere dringende Grundbedürfnissperre besteht. Die Hungerreserve liegt acht Punkte unter der normalen Hunger-Schwelle von 78. Beide Reserven sind heuristische Startwerte, keine wissenschaftlich kalibrierten Konstanten.
- Ist **kein** essbares Küchenessen vorhanden, darf akuter Hunger die dringend notwendige Nachschubfahrt nicht grundsätzlich verbieten. Andere akute Bedürfnisse und die bisherigen Beschäftigungs-, Kollisions- und Wegprüfungen bleiben maßgeblich.
- Das WorldStore-Kommando `LIFE_SUPPLY_ASSIGN` prüft weiterhin alle tatsächlichen Vorbedingungen. **Kein** Gegenstand, Essensbeleg, Arbeitsfortschritt oder Geld wird durch die Host-Policy erzeugt.
- **Keine Änderung** an laufenden Transportaufträgen, an der kanonischen Fachdomäne, an Journalevents oder an der Persistenz. Ein bestehender Auftrag wird weiterhin nach den bereits gültigen Fachregeln abgeschlossen oder abgebrochen.

## Ergebnis des vergleichbaren 360-Minuten-Laufs

Unveränderter P1-Host vs. neuer P1b-Host, beide P07, Seed 17, 480–840, gleiche Weltkonfiguration, jeweils neue flüchtige Testwelt:

| Beobachtung | P1 vorher | P1b nachher |
| --- | --- | --- |
| Erste bestätigte Mahlzeit Jonas | Minute 736 | Minute 537 |
| Erste bestätigte Mahlzeit Mia | Minute 669 | Minute 541 |
| Personen mit bestätigter Mahlzeit | 6 von 6 | 6 von 6 |
| Maximal beobachteter Hunger Jonas | 86 | 79 |
| Maximal beobachteter Hunger Mia | 82 | 78 |
| Maximaler Hunger aller Personen | 86 | 86 |
| Abgeschlossene bezahlte Aufträge | 2 | 2 |
| Erst beobachtete neue Nachschubfahrt | Jonas, Startminute 537 | Sarah, Startminute 573 |
| Nachschub vollständig ausgefallen? | Nein | Nein |

Der Vergleich beweist eine veränderte kausale Auftragsvergabe im Testfall, **nicht** eine allgemeine Verbesserung aller Bewohner oder die langfristige Ernährungssicherheit. Durch veränderte Entscheidungen entstehen erwartungsgemäß andere weitere Handlungsspuren. Die Transportkette blieb aktiv: Nach Sarahs erstem Transport konnte später Nora einen weiteren beginnen.

## Geprüft

- Neu: `food-supply-priority.test.mjs` – Heuristik an Grenzwerten, Sofortversorgung vor Einteilung, erneute Nachschubvergabe und kalt wiedereröffnete P07-Testwelt mit identischer `world.verify()`-Projektion.
- Gezielt in separaten Läufen: **38 Node-Tests bestanden, 0 fehlgeschlagen** (Versorgungspriorität, Arbeit, Arbiter, Restart, Garten, Essenshilfe, Erinnerungen). Ein zusätzlich gestarteter kombinierter Lauf überschritt das Laufzeitlimit nach zunächst 16 bestandenen Tests; die betroffenen Suites wurden anschließend separat erfolgreich geprüft. Kein vollständiger Projekttestsweep.
- `tools/check-runtime-build.mjs`, `simulation/scripts/verify-boundary.mjs`, `simulation/scripts/verify-current-world.mjs` und drei Python-Tests des Auswertungswerkzeugs bestanden.
- Der vollständige 360-Minuten-Vergleich verwendete flüchtige Testwelten. Der separate P07-Regressionstest nutzte eine temporäre SQLite-Datei, schloss sie und öffnete sie mit `createSandboxServer` erneut ohne Angabe der Layoutrevision.

## Bewusst offen

Eine bereits laufende Lieferung wird durch hohen Hunger nicht umgeplant. Dringende Toiletten-/Essenskonflikte, deren Wartezeiten, langfristige Ressourcenregeneration und begrenzte Historien sind weitere Aufgaben. Der hier verwendete 360-Minuten-Test ersetzt weder einen 72h-Multiseed-Langlauf noch einen Knappheits- oder Provider-End-to-End-Test. Bestehende Nutzerwelten wurden nicht geöffnet, migriert oder überschrieben.

## Fokussiert wiederholen

```sh
node --test --test-concurrency=1 simulation/sandbox-web/food-supply-priority.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/livelihood.test.mjs simulation/sandbox-web/resident-task-arbiter.test.mjs simulation/sandbox-web/restart-determinism.test.mjs simulation/sandbox-web/social-food-dispatch.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/garden-need-priority.test.mjs simulation/sandbox-web/life-social-evidence.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/house-experience.test.mjs
node tools/check-runtime-build.mjs
(cd simulation && node scripts/verify-boundary.mjs && node scripts/verify-current-world.mjs)
```
