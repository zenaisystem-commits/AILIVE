# AI Living World – Zuzugskandidaten statt festem siebten Bewohner

Stand: 20.11.2026. Die aktive P07-Welt und ihre bestehenden sechs Bewohner bleiben erhalten. Der freie Raum `room-vacant` samt unzugeordnetem Bett ist eine *Option* zur späteren Aufnahme, keine Spawn-Anweisung. Der neue Entwicklungsstand erweitert **dieselbe** SQLite-Welt um einen Kandidaten-Zustand.

## Tatsächlich umgesetzt

1. **Bestätigte Begegnung:** Nur ein vorhandener, nach realer Anwesenheit mit `metAt` belegter V2-Besuch kann die Grundlage einer Zuzugsdiskussion bilden. Der jeweilige Gastgeber darf nach der Begegnung `RESIDENCE_EXPLORE` anstoßen. Eine begrenzte automatische Regel darf dies als *freiwilliges Vorhaben* wählen; sie handelt nicht gegen akute Bedürfnisse. Eine Operator-Aktion steht zum gezielten Prüfen bereit.
2. **Eigenständige Antwort des Kontakts:** Nach 15 Simulationsminuten schreibt der Host `ResidencyProspectRespondedV1`. Die drei bisherigen Außenkontakte haben deterministische Präferenzen: Tessa ist nach einem bestätigten Treffen grundsätzlich interessiert, Emil und Aylin erst nach zwei. Ein Nein bleibt ein echtes Nein. Eine neue **belegte** Begegnung erlaubt später eine erneute Anfrage, frühestens nach einer Bedenkfrist.
3. **Gemeinschaft statt Automatismus:** Interessierte Kontakte werden in einem versionierten Kandidatenledger geführt. Bestehende Bewohner haben eine einzeln geprüfte Stimme mit eingefrorener Wählerschaft. Ein Nein beendet die Kandidatur, alle Ja-Stimmen ergeben nur `SUPPORTED` – **keine Aufnahme**. Über einen gesicherten Operator-Dialog können Stimmen gezielt getestet werden; autonome Abstimmungen sind noch nicht implementiert.
4. **Rechte und Persistenz:** `ResidencyProspectOpenedV1`, `ResidencyProspectRespondedV1`, `ResidencyProspectVotedV1` werden in den bestehenden WorldStore geschrieben, bei Replay erneut auf ihren Kontext geprüft und öffentlich in der Chronik angezeigt. Kandidaten sind **keine** Bewohner im Personen-/Schedulerregister, besitzen kein Bett, kein Inventar, kein Einkommen und keine Bewohner-/Marktrechte. Missbräuchliche Kommandos werden abgewiesen. Bestehende Journale ohne Kandidatenledger bleiben gültig.
5. **Wohnraumprojektionsschnittstelle:** Die lesende Versorgungsvorprüfung meldet jetzt `availableRooms`, abgeleitet aus unbewohnten Zimmern mit unzugeordnetem Bett, und getrennt davon den Unterstützungsstatus. Die eigentliche Raumzuweisung gibt es noch nicht. Der Ablauf ist für weitere Orte erweiterbar, derzeit enthält P07 nur das eine freie Zimmer.

## Echte Nachweise dieser Runde

- In einem neuen isolierten P07-Spielstand wurde Tessa von Lea eingeladen, physisch getroffen, danach als mögliche Mitbewohnerin angesprochen. Tessa zeigte Interesse, ein anderer Bewohner stimmte zu. Die Kandidatur blieb nach vollständigem SQLite-Kaltstart exakt gleich erhalten, bei weiterhin sechs Bewohnern. Dieser Integrationstest enthält **keine** direkte Zustandsinjektion und keinen künstlichen Bewohner.
- Negativtests: Keine Kandidatur ohne wirkliches Treffen, keine fremde Sponsorenidentität, keine Doppelstimme, keine Abstimmung durch Gäste, Ablehnung durch Kontakt und Gemeinschaft, kein unberechtigter API-Aufruf, keine Person-/Zimmermutation.
- Die Architektur-, Markt- und bisherigen Status-/Browser-Grundlagentests bleiben separate Prüfgates. Der positive Test deckt SQLite-Reopen ab; `world.verify()` über ein langes Journal wird bewusst nicht doppelt aufgerufen und ist **kein** zusätzlicher bestandener Prüfpunkt.

## Nicht implementiert / nicht behaupten

- **Keine reale Aufnahme:** Eine von beiden Seiten und allen stimmberechtigten Bewohnern unterstützte Kandidatur erzeugt noch keine neue Person im lebenden Wohnhaus. Dafür fehlen ein transaktionaler Wohnrechtsvertrag, dynamische Bewohnerregistrierung in **allen** betroffenen Registern, Bett/Schlüssel, Ausstattung/Versorgung, Abreise/Rücknahme, konsistenter Journal-Replay der vollständigen Konversion und anschließende mehrtägige Abnahme.
- **Keine freie Stadtbevölkerung:** Die drei Außenkontakte sind Beispielpersonen. Für neue Haushalte, Händler oder Betriebe sind eine persistente externe Population, Grundstücks-/Wohnraumregister und voneinander unabhängige Orts- und Berufsrollen erforderlich. Die heutige Kandidatendomäne ist eine minimale Vertragsgrenze, nicht ein allgemeiner Städtegenerator.
- **Keine echte soziale KI-Entscheidung des Gastes:** Die Antwort ist zunächst deterministisch und erklärbar. Später können Persönlichkeit, Beziehung und persönliche Ziele über den gleichen validierten Kommandoport einfließen; keine KI darf direkt Wohnrechte oder Menschen erzeugen.
- **Unbewiesene Gesamtketten:** Der erste freiwillige Haushalt-Marktverkauf mit vollständigem Langzeit-Replay, autonomer Einzug, zweiter Haushalt, 72h-Multiseed und Lastverhalten größerer Journale bleiben offen.

## Schnittstellen und Prüfbefehle

- `simulation/src/core/domain-residency-prospects.ts`: einzige kanonische Kandidatenregeln, Status, erlaubte Übergänge.
- `simulation/sandbox-web/residency-prospect-policy.mjs`: freiwilliger Vorschlag nach echtem Treffen.
- `simulation/adapters/living-core.mjs`: nur lesender Kandidatenport und vertrauenswürdige, fällige Antwort.
- `simulation/sandbox-web/server.mjs`: Operator-endpoints mit Token, Bewohneridentität und Weltversion.
- `simulation/sandbox-web/settlement-capacity.mjs`: ausschließlich **lesende** Freizimmer- und Versorgungsdiagnose.
- `dashboard/`: sichtbare Kandidatur, Wahl und Chronikeinträge.

```
npm --prefix simulation run test:residency:fast
npm --prefix simulation run test:residency:p07
node --test tools/mac-live-start.test.mjs
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
```

**Nächster sinnvoller Schritt:** Ein generisches Wohnraum-/Aufenthaltsrechtsregister mit `buildingId`, `roomId`, `personId` und expliziter Belegung schaffen und erst dann die **atomare** Aufnahme eines Kandidaten implementieren. Dabei die aktuelle Gratiszimmer-Möglichkeit unverändert nutzen und jede zusätzliche Immobilie nur als neue Kapazität im selben WorldStore behandeln. Ein Geschäft und ein Wohnsitz sind unterschiedliche Rechte, nicht unterschiedliche NPC-Erzeuger.
