# DEV70d9 – Vorausschauende Aufgabenkoordination (Pilot)

25.11.2026 | IMPLEMENTATION_IN_PROGRESS / FOUNDER_OPT_IN_ONLY

## Ursachenbeleg
Der unveränderte P07-Test lieferte bei Minute 571; nach 100 Minuten war keine Montage erfolgt. Temporäre Diagnose des unveränderten Dispatchers: Lea Minute 580, 59 Wegschritte, Hunger 72, Blase 73, Hygiene 44. Minute 630 unterwegs Hunger 74, Blase 77, Hygiene 42. Bei Ankunft verhinderte der Bedarf die Arbeitsaufnahme; Jonas wurde bei Minute 660 mit Blase 82 auf einen 35 Schritte langen Weg geschickt. Eine Momentaufnahme der Bedürfnisse genügt für lange Wege nicht.

## Umsetzung
- `catchment-work-policy.mjs`: konservative Projektion anhand vorhandener Bedarfsraten (Hunger je 30, Blase je 15, Hygiene je 25 Minuten), gerundet nach oben, Strecke plus eine Arbeitsminute. Die Pflegekonstanten spiegeln derzeit die Core-Werte und müssen bei Änderungen synchron gehalten werden. Kein Zwang, kein neuer Zustand, keine künstliche Zeit-/Bedürfnisänderung. Vor-Ort-Arbeit bleibt nach tatsächlichem Bedarf erlaubt; Teilfortschritt bleibt erhalten.
- `house-supply-policy.mjs`: nur erreichbare und voraussichtlich arbeitsfähige Anläufe an den Brunnen vorschlagen. Bei fehlender Bereitschaft weiter warten.
- `travel-interruption-policy.mjs`: bei gelieferter, offener Installation den Weg zum Brunnen auch für tatsächlich erreichbare Nahrung/Pflege unterbrechen können; kein eigener Unterbrechungstyp. Bekannte andere Aufgaben am Brunnen ausgenommen. Die Zielnähe ist lediglich ein Indiz, keine beweisbare Aufgaben-Provenienz. Das vorhandene `INTERRUPT_LOCAL` validiert Bedarf, Weg und Zustand und bleibt alleinige Autorität.
- Kein neuer Core-Code, keine Änderung des Journalschemas oder der früheren Tests. Kein dauerhafter personenbezogener Auftrag; Ermittlung der Arbeitswilligkeit und Prognose bleiben heuristisch. Keine neue Dauerreservierung.

## Nachweis
46/46 gezielte Node-Tests (2 neue, 44 bestehende). Der zuvor rote `settlement-capacity.test.mjs` besteht unverändert, inklusive Montage innerhalb 100 Minuten nach Lieferung, 12 bestätigten Arbeitsminuten, Geld-/Wasserbilanz, Erinnerung und SQLite-Kaltstart. Dieser Test nutzt vorbereitete Abstimmungen und einen abschnittsweise direkt vorgerückten Weltzeitgeber; nur die anschließende Montage läuft frei mit Host-Dispatcher. V1/V2-Tests aus DEV70d8 bleiben grün.

`node --test --test-concurrency=4 catchment-work-policy.test.mjs settlement-capacity.test.mjs founder-water-catchment.test.mjs founder-authority.test.mjs water-station-access.test.mjs resident-task-arbiter.test.mjs governance.test.mjs dispatch-policy.test.mjs travel-interruption.test.mjs task-interruption.test.mjs work-continuation-policy.test.mjs` (aus `simulation/sandbox-web`).

`node scripts/verify-long-run.mjs --layout P07 --minutes 90 --seeds 17,41,73` (aus `simulation`): 3/3 PASS, jeweils Zwischen- und finaler Kaltstart; siehe `DEV70d9_SMOKE_EVIDENCE.json`. Dies prüft Standardprofil-Invarianten über 90 Minuten, nicht die Gründeraktivierung, keinen vollständigen Wasser-/Wirtschaftskreislauf und nicht die langfristige Versorgung.

## Offen / nächster Schritt
Weiterhin keine Standardaktivierung der Gründerregeln. Kein Zugriff auf produktiven Spielstand, keine zweite produktive Welt, kein Reset. Keine Live-LLM-Tests. Allgemeine Verpflichtungs-Provenienz, freiwillige Übergabe nach Unterbrechungen, subjektives Wissen, vollständiger Berechtigungsaudit und autonomer Transport zum Tank fehlen noch. Als Nächstes gezielte längere Mehrseed-Läufe im Gründerprofil mit tatsächlichem Versorgungs- und Außenwirtschaftskreislauf; beobachten, nicht künstlich retten.
