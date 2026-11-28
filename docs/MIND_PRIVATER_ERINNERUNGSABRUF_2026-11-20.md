# Abschnitt: private Alltagserinnerungen im Mind-Prompt (20.11.2026)

## Umgesetzt

- `GET /api/cognition/recall?personId=…&expectedVersion=…` ist nur mit dem bestehenden Operator-/Mind-Token erreichbar. Der WorldStore-NPC-Port `world.npc(personId).recall` liefert maximal fünf bestätigte Erinnerungen dieser einen Person, auf kompakte, feste Felder projiziert. Kein globaler Memory-Dump im `perceive`-Bundle.
- Der Mind-Service wählt **zuerst** eine Person aus, ruft **nur deren** Erinnerung mit derselben `worldVersion` ab und setzt `MY_VERIFIED_MEMORIES` in den Entscheidungs-Prompt. Berichte und Inferenzen werden als subjektive Inhalte gekennzeichnet, nicht als objektive Wahrheit oder Anweisung.
- Ist das Tageskontingent aufgebraucht, wird kein Speicherabruf durchgeführt. Stale-World-Abfragen (`409`) erfolgen vor dem verbrauchsrelevanten Provider-Aufruf und belasten das Mind-Budget nicht.
- Keine Änderung an Welt, Seeds, Domänen, SQLite-Schema oder deterministischer Basissimulation. Keine zweite Gedächtnisspeicherung. Keine KI-Schlüssel verwendet.

## Gezielte Prüfung

`node --test mind/memory-context.test.mjs mind/service.test.mjs` → **10/10 bestanden** (3 neue Abruf-/Privacy-/Stale-Tests und 7 bestehende Mind-Tests). Kein Gesamttest, kein 72h-Langlauf.

Der neue Test kontrolliert Host-Authentifizierung, ausgewählte Bewohnerkennung und Weltversion, fehlende Fremderinnerungen im gemeinsamen Perzeptionsmodell, die Übergabe der privaten Erinnerung an genau einen Prompt und die Quota-Unverändertheit nach `409`. Bestehender Mock-Provider-End-to-End-Intent-Pfad bleibt erfolgreich.

## Noch offen

- **Kein echter Provider-Aufruf** und keine beobachtete Lernwirkung. Das Prompt enthält jetzt eigene Erfahrungen; ob sich die spätere Auswahl dadurch tatsächlich sinnvoll verändert, ist ungetestet.
- Die Trennung ist rollen-/tokenbasiert im bestehenden Mind-Host. Sie ist keine zusätzliche physische Trennung pro NPC-Prozess.
- Kein autonomes Reflektieren, keine Beziehungserinnerungen im Prompt und keine Diskussionsinhalte.
- Vollständiger 72h-Multiseed-Check unverändert offen; nur gezielte Regressionen durchgeführt.

## Nächster sinnvoller Abschnitt

Vorhandenen Entscheidungswegen einen **einheitlichen, erklärbaren Prioritätsvergleich** geben, ohne ein zweites Planungssystem neben die bestehenden Policies zu setzen. Die Erinnerungen können dann als gewichtete persönliche Präferenz wirken, ohne Grundbedürfnisse oder die kanonische Autorisierung zu übersteuern.
