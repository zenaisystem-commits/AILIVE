# Eko A5 – Belegbasiertes Strategielernen bei realen Mahlzeiten

**Stand:** 21.11.2026 · Ausgangspunkt: Eko A4 · implementierter, bewusst kleiner Pilot, **kein** allgemeines wissenschaftliches Experimentiersystem.

## Entscheidung und bestehende Alternativen

Die Werkstatt bietet zurzeit genau ein erlaubtes Produktionsrezept. Ein vermeintlicher Wechsel zwischen alternativen Herstellungsverfahren wäre erfunden. A5 verwendet deshalb eine vorhandene, wiederkehrende Situation: Ein hungriger Bewohner kann legal Brot oder Äpfel aus persönlichem Vorrat oder der Haushaltsküche konsumieren. Am Markt existiert bereits eine P16-Mahlzeitenpräferenz für den günstigeren Apfel. Beides nutzt jetzt dieselbe reine, begrenzte Auswertung persönlicher EAT-Abschlussbelege.

- `simulation/sandbox-web/meal-strategy-learning.mjs` ist **rein lesend** und wählt niemals selbst eine Aktion. Eine Alternative darf nur aus tatsächlich verfügbarem Vorrat stammen und darf nicht dazu führen, dass der aktuelle Hunger über der Notfallschwelle verbleibt.
- Zwei zeitlich verschiedene erfolgreiche **eigene** EAT-Abschlussbelege innerhalb der letzten 2.880 simulierten Minuten reichen für eine vorläufige Präferenz. Andere Bewohner, doppelte IDs, gleichzeitige Belege, `TAKE` statt `EAT`, zukünftige und abgelaufene Zeitpunkte zählen nicht. Ein späteres unzureichendes EAT-Ergebnis derselben Nahrung falsifiziert die frühere Präferenz, bis zwei **neue** erfolgreiche Mahlzeiten folgen.
- Für `LIFE_TAKE`/`LIFE_EAT` ist das Ziel, die stärkere Nahrung zu schonen, solange die schwächere nachweislich ausreicht. Der Standard bleibt unverändert, außer `ALW_MEAL_LEARNING=1` wurde gesetzt.
- Beim `MARKET_BUY` gilt weiterhin das P16-Ziel günstiger zu kaufen. Die bisherige individuelle Erfahrungsregel ist auf die gemeinsame Evidenz-Auswertung umgestellt; Geld, Lager, Verkäufer und Weg werden nach wie vor von der vorhandenen Fachdomäne geprüft.
- Der fachliche Ursprung ist `world.lifeState().history` aus dem bereits geprüften WorldStore. Eine frei erfundene LLM-Erinnerung, ein eigener Kommentar oder ein subjektiver A4-Claim kann **nicht** als EAT-Abschlussbeleg durchgereicht werden. Die reine Funktion kann isoliert mit Testdaten geprüft werden, verifiziert selbst jedoch keine extern gelieferten Objekte als kanonisch: Die Vertrauensgrenze liegt bewusst beim vorhandenen Fachadapter.

## Verträge und Integration

- `architecture/contracts/decision-strategies.json`: deklarativer, read-only Katalog der genau zwei bekannten Strategien; **keine** Gewährung neuer Aktionen oder Berechtigungen.
- `tools/verify-strategy-contract.mjs`: verweigert unbekannte Strategien, erfundene Befugnisse, unzulässige Belegquellen und fehlende Kopplungen an die implementierte Policy.
- `resident-food-policy.mjs`, `need-decisions.mjs` und `local-market-policy.mjs` bleiben in ihren bisherigen Rollen; weder Arbiter noch Domänenreducer wurden ersetzt.
- `server.mjs` nimmt `enableMealLearning` als streng booleschen Opt-in entgegen. Der normale `launcher.mjs` akzeptiert `ALW_MEAL_LEARNING=0|1`, prüft den Schalter vor dem Start und verweigert Lernoptionen im isolierten Verifikationsmodus.
- Keine neue Datenbank, keine zusätzlichen persistierten Zustände, kein geändertes Journalformat, keine Migration. Berechnete Strategien sind aus dem bestätigten Historienzustand nach einem Neustart wieder rekonstruierbar.
- Die Strategie ändert **nicht** die Nahrungseffekte (Brot = 35 Punkte, Apfel = 22 Punkte), Kosten, Bestände, Weglängen, Zutrittsrechte oder Dringlichkeitsschwellen. Die autoritative Aktion wird weiterhin durch `prepareLifeAction`/`prepareMarketAction` geprüft und kanonisch ausgeführt.

## Nachweise und Grenzen

Der isolierte A/B- und Ablationstest baut echte `LIFE_TAKE` und `LIFE_EAT`-Ereignisse über `prepareLifeAction` und `applyLifeEvent` auf. Bei identischem Bestand wählt der Bewohner ohne Pilot Brot und mit zwei erfolgreichen Apfel-Mahlzeiten einen Apfel. Die gewählte Aktion wird tatsächlich ausgeführt; der Apfelbestand nimmt um eine Einheit ab, Brot bleibt unverändert. Ein späterer Apfel, der bei hoher Notlage nur bis Hunger 78 hilft, führt zur konservativen Brotentscheidung zurück. Es werden keine fiktiven Lernepisoden in das Produktionsjournal geschrieben.

Separat prüft der SQLite-Integrationstest einen realen P07-Host mit aktiviertem A5, anschließendem Kaltneustart und identischem Weltzustand. Dieser Test erzeugt **nicht** die zwei für den Strategieumschlag benötigten Mahlzeiten; die fachlichen Ablationstests und die SQLite-Neustartprüfung liefern unterschiedliche, klar abgegrenzte Nachweise.

**Nicht nachgewiesen:** neues Werkstattverfahren, aktives Hypothesen-Experimentieren durch LLMs, bessere Alltagsversorgung über mehrere Tage, reale KI-Provider-Läufe und Selbstorganisation einer Stadt. A4-Claims werden nicht automatisch mit den Domänenbelegen vermischt. Wenn zukünftige Produktionsdomänen zwei reale Alternativen anbieten, kann dieselbe Art begrenzter Auswertung auf ihre eigenen bestätigten Fachbelege übertragen werden, mit separater fachlicher Sicherheitsprüfung.

## Wiederholbare Checks

```sh
npm --prefix simulation run test:meal-strategy
npm --prefix simulation run test:world-contracts
npm --prefix simulation run test:regression
npm --prefix simulation run test:controller
node tools/verify-strategy-contract.mjs
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
```

Testmodus auf dem Mac (im Projektordner, ohne erforderlichen KI-Provider):

```sh
ALW_MEAL_LEARNING=1 ./Starten.command
```

Die Welt wird nicht zurückgesetzt. Für isolierte `--verify-p07`-Läufe ist A5 wie A3 standardmäßig gesperrt, damit der neutrale Referenzlauf vergleichbar bleibt.

## Nebenbefund: alter Garten-Testmock

`garden-need-priority.test.mjs` hatte bereits in A4 einen einzelnen roten Test: Ein Stub führte erfolgreich eine Gartenaktion aus, lieferte aber anders als der echte `npc.submit` keine Rückgabebestätigung. So wurde die Mahlzeiten-Projektion im Stub nicht aktualisiert. Ausschließlich im Testmock ist jetzt ein Erfolgsbeleg nach erfolgreich angewendetem Domänenevent ergänzt. Das behebt den falschen Testfehler, **ohne** die reale Gartenlogik zu ändern.
