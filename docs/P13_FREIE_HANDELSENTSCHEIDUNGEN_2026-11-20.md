# P13 – Eigene Handelsideen und unabhängige Entscheidungen

## Was jetzt wirklich implementiert ist

Die vorhandene Mind-Perzeption bietet einem Bewohner zusätzlich zu den normalen Tätigkeiten diese **unverbindlichen** Optionen an:

- `TRADE_PROPOSE:resident:category:attempt`: Der Bewohner **kann** vorschlagen, für eine von fünf Händlerkategorien nach einem Kontakt zu suchen. Es muss kein Händler sein. Die vorhandenen Bedürfnisse bleiben vorrangig. Der Vorschlag ist ausdrücklich nur eine Bitte um gemeinschaftliche Zustimmung.
- `TRADE_VOTE:resident:proposalId:YES` und `...:NO`: Jeder wahlberechtigte, noch nicht abstimmende Bewohner **kann** selbst zustimmen oder ablehnen. Beide Optionen erhalten dieselbe modellseitige Grundpriorität. `NONE` bleibt möglich.
- Mind wählt mit eigener, nachprüfbarer Modellantwort **eine** angebotene Option oder `NONE`. Strenge Prüfung der ausgewählten ID, aktueller Weltversion, Bewohner-ID und Offenheit des Vorschlags; anschließende autoritative `COMMUNITY_PROPOSE`/`COMMUNITY_VOTE`-Einträge im **einen vorhandenen WorldStore**.
- Ein abgewiesener Mind-Vorschlag kann die Entscheidung als `REJECTED` im Cognition-Journal nachvollziehbar dokumentieren; dies ist kein Händlereignis.

Keine automatische Trader-Priorität, kein erzwungener Bauhändler am Anfang und keine Pflicht zur Zustimmung. Die bestehenden Persönlichkeitsmerkmale modulieren nur die Wahlmöglichkeiten im Modell-Prompt; sie schreiben keine Berufsrolle vor. Lebensnotwendige Aufgaben haben weiterhin Vorrang. Mind-Eingaben verwenden die bisherige Quoten-/Providerverwaltung.

## Autoritätsgrenzen

**Nicht umgesetzt:** Wirkliche Händlerbesuche, Lieferungen, Baustoffbestände, bestätigte Handelskontakte, Beschaffungsszenen, neue Baugeometrie, Marktstand-Arbeiten, Selbstzweck-Ökonomie. Auch eine genehmigte Einladung erschafft keinen Händler und keinen neuen Gegenstand. Die bisherige abstrakte Lebensmittellieferung wird nicht nachträglich als Person ausgegeben.

Ohne aktive Mind-Provider-API entstehen aus diesen neuen optionalen Handelsentscheidungen **noch keine automatisch gewählten Aktionen**. Die Offline-Policies kümmern sich weiterhin um die Grundversorgung; sie erfinden keine Händlerentscheidung. Externe Provider-Credentials wurden weder benötigt noch gespeichert.

Maximal vier offene Abstimmungen werden pro Wahrnehmung als Wahloptionen angeboten, damit die Modell-Prompts begrenzt bleiben. Weitere Vorschläge bleiben im kanonischen Journal erhalten. Bei voller Kapazität des bestehenden Gemeinschafts-Journals werden keine zusätzlichen Kontakte vorgeschlagen.

## Geänderte Module

- `simulation/sandbox-web/trade-deliberation.mjs`: persönliche, unverbindliche und begrenzte Handelsoptionen (nur Lesen).
- `simulation/sandbox-web/cognition-bridge.mjs`: Angebote in die bestehende Mind-Perzeption aufgenommen.
- `simulation/sandbox-web/server.mjs`: `/api/cognition/choices` zeigt dieselben Angebote wie die Perzeption.
- `mind/decision-priorities.mjs`: Vorschlag/Abstimmung in die individuelle Sortierung aufgenommen, YES/NO symmetrisch.
- `mind/service.mjs`: Exakt ausgewählte Handelsidee oder Stimme wird über die existierenden, validierenden HTTP-Endpunkte journalisiert.
- `simulation/sandbox-web/trade-deliberation.test.mjs`: vollständiger Test mit lokalem Modell-Mock ohne Netz-/API-Kosten.

## Ausführbare Prüfungen

```
node --test simulation/sandbox-web/trade-deliberation.test.mjs simulation/sandbox-web/settlement-development.test.mjs mind/decision-priorities.test.mjs mind/service.test.mjs
node --test simulation/sandbox-web/market-projects.test.mjs simulation/sandbox-web/resident-task-arbiter.test.mjs simulation/sandbox-web/world-identity.test.mjs
```

Gezielte Suite: 17/17 bestanden. Unabhängige Regressionen: 13/13 bestanden. Nach der Kapazitätsabsicherung werden die betroffenen Tests nochmals ausgeführt.

## Nächster sinnvoller Schnitt

Kontaktaufnahme mit tatsächlichem, unabhängig agierendem externem NPC: bekannter Weg/Adresse, Erreichbarkeit, mögliche Ablehnung und Kosten; erst bei nachweisbarer Antwort ein reales Angebot. Anschließend autorisierte Bestellung, Geldtransfer, Transport und Lagerung; danach eine kleine handwerkliche Reparatur oder Lagerkiste mit echten Materialien und Zeit. Weitere Bauvorhaben ergeben sich aus Bewohnerzielen und Ressourcen, nicht aus einem starren Freischaltbaum.
