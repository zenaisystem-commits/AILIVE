# P07 – Freier Leitungslauf und Haushaltsentwicklung (21.11.2026)

## Prüfkontext

Geprüft wurde das hochgeladene Paket `AI-LIVING-WORLD.zip` unter Linux mit Node.js
v22.16.0 (experimentelle Node-SQLite-Schnittstelle). Es wurde **keine** existierende
Nutzerwelt aus dem Mac-System geöffnet oder geändert. Der in der ursprünglichen Übergabe
genannte macOS-Temp-Pfad liegt nicht im Archiv. Stattdessen entstanden voneinander
getrennte, frische SQLite-Prüfwelten im OS-Temporärverzeichnis.

Die Tests benutzen ausschließlich normale Spielaktionen (`autoDevelopment:true`,
`enableGovernance:true`), keine vorgewählten NPC-Stimmen oder manuell angelegte
Bauvorhaben. Reproduzierbarkeit und Architektur wurden nicht anhand der Begleittexte,
sondern durch ausführbaren Code und das kanonische SQLite-Journal geprüft.

## Direkt bestandene Checks

- `node tools/check-architecture.mjs`: 209 Produktionsdateien, keine unerlaubten Imports.
- `node tools/check-runtime-build.mjs`: 117 Buildmodule konsistent.
- `node --test simulation/sandbox-web/governance.test.mjs`: 2/2 Tests bestanden.
- `npm --prefix simulation run test:cottage`: 1/1 gezielter Haushaltstest bestanden.
- `node --test tools/check-architecture.test.mjs`: 7/7 Tests bestanden.

## Identischer Startstand und Leitungseinfluss

Seed 17, Startminute 480. Bei `foundingDraw:0` wird Jonas ausgelost
(Schwerpunkt `COMMUNITY`), bei `foundingDraw:1` Lea (`BUILD`).

| Journalbefund | Jonas | Lea |
| --- | ---: | ---: |
| Erster Apfelkauf | 12 Einheiten, Min. 481 | 8 Einheiten, Min. 481 |
| Erster Brotkauf | 12 Einheiten, Min. 572 | 8 Einheiten, Min. 572 |
| Erste Baustoffsuche | Min. 1158 | Min. 561 |
| Geräteschuppen fertig | Min. 2523 | Min. 1222 |
| Ereignisse bei Min. 1920 | 10.283 | 11.016 |

Der Seed-17/Jonas-Zustand bei Minute 1920 stimmt exakt mit der übergebenen
Ereigniszahl 10.283 überein. Beide Läufe nutzen denselben Anfangsseed, nicht
dieselbe SQLite-Datei. Die unterschiedlichen Daten belegen einen anderen
Entscheidungsverlauf; eine langfristige Überlegenheit einer Persönlichkeit kann
daraus nicht abgeleitet werden.

Unter Jonas wurde der Geräteschuppen bei Min. 2523 abgeschlossen.
Darauf folgte der Marktstand (Projektregistrierung Min. 2631, Abschluss vor Min. 3600).
Die Projektfolge entstand ohne Testinjektionen.

## Freie Wahl: erfolgreicher Wechsel, Amtsentscheid noch offen

Im unmanipulierten Jonas-Lauf öffnete die erste reguläre Wahl bei Minute **4800**
(`GovernanceElectionOpenedV1`, seq 29475). Die sieben zum Zeitpunkt
wahlberechtigten Bewohner stimmten bei Minuten **4801 bis 4807** selbständig ab.
Die Wahl wurde bei Minute **4808** geschlossen (`GovernanceElectionClosedV1`,
seq 29551), Wahlbeteiligung **7/7**, Siegerin **Nora** mit **4 Stimmen**; Tim
bekam **3 Stimmen**. Nora löste Jonas ab, Mandat `ELECTED`, nächste Wahl
bei Minute 9128. Die separat auf dem vollständigen Haushaltslauf beobachtete
zweite Wahl öffnete bei Minute **9128** und endete bei **9136** mit
**7/7 abgegebenen Stimmen**, erneut zugunsten Noras.

Der eigenständige Regierungs-Prüflauf lief nach dem ersten Wechsel bis
**Minute 5760** fort (**36.808** kanonische SQLite-Journalereignisse). Der vollständige
SQLite-Kaltstart reproduzierte sämtliche im Prüfer abgefragten Projektionen
(Leitung und Wahlergebnis, Bau, Haupt- und Zweithaushalt, Wasser) exakt:
`coldOpen:true`, Exit-Code **0**. Dies war **kein** vollständiger separater
`world.verify()`-Replay. Sieben Bewohner
waren vorhanden, beide Gemeinschaftsbauten fertig, kein eigenständiger
zweiter Haushalt.

**Wichtiges Abnahme-Gap:** Nach dem Amtswechsel gibt es bis Minute 5760
keine nachweisbare Projekt-/Material-/Wasser- oder Haushaltsbestellung mit
`actorId: nora`. Die einzige erfasste nachwahlige `HouseholdOrderedV1`-
Bestellung erfolgte bei Minute **5071 durch Emil**. Nora führte jedoch normale
Versorgungsaktionen aus (Brottransport bis Minute 5085), was nicht mit einer
Siedlungsleitungsentscheidung gleichzusetzen ist. Es wäre falsch, den vollen
Meilenstein „gewählte Leitung übernimmt und entscheidet“ damit abzuhaken.

Ein architektonisch relevanter Befund: Die aktuelle
`household-procurement-policy.mjs` bevorzugt die Leitung beim Bestellen,
darf bei Nichtverfügbarkeit jedoch andere verfügbare Bewohner wählen. Die
Domäne lässt diese Haushaltsbestellung zu. Dies schützt die Versorgung,
verwässert aber gegebenenfalls die Erwartung einer ausschließlich durch die
Leitung autorisierten Bestellung. **Kein Codeeingriff ohne Klärung der
gewünschten Delegationsregel**, da sonst vermeidbare Hunger-/Stillstandsrisiken
entstehen können.

## Zuzug und zweiter Haushalt im freien P07-Lauf

Der Außenkontakt **Emil** wurde nach belegten Begegnungen und Zustimmung
unterstützt und bezog bis Minute **3600** das bereits vorhandene freie Zimmer.
Damit wuchs die Gemeinschaft selbstständig von sechs auf **sieben Bewohner**,
ohne eine siebte Startperson zu erzwingen. Die weitere Interessentin **Tessa**
erhielt sechs Ja-Stimmen, aber Emil stimmte bei Minute **4800 mit Nein**.
Ihre erste Kandidatur wechselte auf `REJECTED`.
Die erneute Einladung bei Minute **8188** führte zu einem tatsächlich
bestätigten Treffen bei Minute **8299**. Daraus entstand eine **zweite
Kandidatur**, zu der fünf Personen mit `YES` stimmten. Emil gab bei
Minute **9120** erneut ein `NO` ab. Die siebte Stimme (Lea) war dabei
noch offen; nach der ersten Gegenstimme wechselt der Status bereits auf
`REJECTED`. Da die Aufnahme derzeit Einstimmigkeit
verlangt, wird daraus **noch kein belegter Bedarf für ein zweites Wohnhaus**.
Der Bau wird zu Recht nicht künstlich ausgelöst. Für eine spätere Kandidatur
muss die Gesellschaft eigenständig eine andere Entscheidung ermöglichen.

Nach einer weiteren bestätigten Begegnung startete die Gemeinschaft bei
Minute **9788** eine **dritte Kandidatur** für Tessa; sechs Bewohner hatten
bis Minute 9830 mit Ja gestimmt. Der freie Lauf erreichte Minute **10560**
(volle sieben Simulationstage ab Startminute 480) mit **70.666**
Journalereignissen, sieben Bewohnern und drei abgelehnten Kandidaturen.
Ein zweites Wohnhaus oder ein eigenständiger zweiter Haushalt war nicht
entstanden. Der Prüfer beendete sich deshalb mit **Exit-Code 1** und
`AssertionError: No second household was founded within seven simulation days`.
Das ist ein **fehlgeschlagenes fachliches Entwicklungs-Gate**, kein
Simulationsabsturz während der 7-Tage-Laufzeit. Der Log-Endstand der dritten
Kandidatur ist `REJECTED`; die sechs vorherigen Ja-Stimmen lassen nur Emil
als noch offenen Gegenstimmenden übrig.

Der vorbereitete Isolationstest `npm --prefix simulation run test:cottage`
ist **bestanden**; er belegt separate Haushaltsversorgung nur im vorbereiteten
Szenario. Der echte P07-Langlauf `npm --prefix simulation run test:cottage:p07`
ist damit ausdrücklich **NICHT bestanden**. Als Reaktion wurde nur das
Prüfwerkzeug angepasst: Ein künftig fehlgeschlagener isolierter Langlauf
**bewahrt seine SQLite-Datei und gibt deren Pfad aus**, statt das
entscheidende Journal ungefragt zu löschen. Das Verhalten der
Bewohner-/Wahl-/Bau-Domäne wurde nicht umgeschrieben.

Der Engpass ist konkret: Ein Außenkontakt kann zwar erneut eingeladen
werden und neue Kandidaturen entstehen, aber **die kritische Stimme beruht
weiter auf geringer belegter Vertrautheit mit der Kandidatin**. Die
Siedlung darf nicht allein zum Erreichen des Testziels willkürlich eine
Ablehnung übergehen. Bevor die Bauphase als defekt bezeichnet wird,
müssen freiwillige Begegnungen und eine begründete Neubewertung der
Aufnahmeentscheidung zuverlässig möglich und messbar sein.

## Laufzeit und Speicher – gleiche Testmaschine

Die unabhängig gemessenen Checkpoints im Jonas-Lauf nach der Wahl:

| Bis Simulationsminute | Schrittzeit je 240 Min. | RSS am Checkpoint |
| --- | ---: | ---: |
| 5040 | 31,28 s | 267 MiB |
| 5280 | 29,48 s | 285 MiB |
| 5520 | 27,96 s | 271 MiB |
| 5760 | 27,82 s | 262 MiB |

Das sind Prozess-RSS und Schrittzeiten dieser Linux-Testumgebung, keine
Leistungsprognose für den Mac. Das vollständige kalte Öffnen der Welt mit 36.808 Journalereignissen
war erfolgreich, verursachte aber einen langen CPU-intensiven Wiederaufbau.
Für diesen Teil ist keine separate belastbare Zeitmessung aus dem
fortgesetzten Prüflauf verfügbar; deshalb wird keine Sekundenzahl geschätzt.

## Wiederholbare Ausführung

```bash
node simulation/scripts/verify-governance-freerun.mjs --minutes 5760 --chunk 240 --seed 17 --draw 0
node simulation/scripts/verify-governance-freerun.mjs --minutes 1920 --chunk 240 --seed 17 --draw 1
npm --prefix simulation run test:cottage:p07
```

Die Prüfroutine erzeugt ohne `--database` eine neue isolierte SQLite-Datei im
Betriebssystem-Temp-Verzeichnis und meldet deren Pfad. Mit
`--database /pfad/zu/bestehender-temp-testwelt/world.sqlite` kann nur eine
bereits vorhandene Testdatenbank unter dem OS-Temp-Verzeichnis fortgesetzt werden.
Fehlende oder andere Datenbanken werden abgelehnt. Bestehende normale
Spielstände sind davon ausdrücklich ausgenommen.

Die optionale echte Komplettprüfung des Haushaltsjournals lautet:

```bash
node simulation/scripts/verify-two-households.mjs --strict-replay
```

Sie ist bewusst nicht Bestandteil jedes 240-Minuten-Checkpoints, da vollständiges
Journal-Replay bei zunehmender Historie teuer ist. Ein nicht bestandener
freier Haushaltslauf behält künftig seine isolierte Prüfwelt zur Diagnose;
die erste hier dokumentierte Ausführung wurde noch mit dem alten
automatischen Aufräumverhalten gestartet.

## Noch nicht durch diesen Lauf abgedeckte Gates

- Die freie Wahl **ist belegt**, eine spätere leitungsgebundene Entscheidung der amtierenden Nora **noch nicht**.
- Freier zweiter Haushalt **nach sieben Tagen ausdrücklich NICHT nachgewiesen**; anschließend ein vollständiger eigenständiger Alltag.
- Freiwilliger Markt-Kauf sowie bestätigter sozialer Besuch über die Haushaltsgrenze.
- Strenger Voll-Journal-Replaynachweis bis zu den genannten Meilensteinen.
- Breite 72-Stunden-Multiseed-Prüfung und Live-KI-Provider-End-to-End-Betrieb.

Der zweite Haushalt und die Haushaltsinteraktion sind Voraussetzungen für
den vereinbarten **50-%-Meilenstein**. Frühere isolierte Erfolgstests ersetzen
sie nicht.
