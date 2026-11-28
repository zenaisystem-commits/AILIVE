# P12 – Erste Handelskontakte für eine organisch wachsende Siedlung

## Was neu ist

- Kanonische, lesende Übersicht der **bereits tatsächlich vorhandenen** Lebens- und Versorgungsmöglichkeiten.
- Fünf mögliche externe Handelskontakt-Arten (Alltag, Bau, Werkzeuge, Einrichtung, Lebensmittel).
- Eine Figur kann einen Kontakt vorschlagen; die Bewohner können über das bestehende `COMMUNITY_PROPOSE` / `COMMUNITY_VOTE` im einzigen WorldStore abstimmen.
- Ergebnis und Stimmen sind im bestehenden Journal persistiert, überprüfbar und nach einem Neustart identisch.
- Antworten unterscheiden zwischen Zustimmung, tatsächlichem Händlerkontakt und echten Warenlieferungen. Nichts wird automatisch freigeschaltet oder herbeigeschafft.
- Wiederholungsversuche sind nach Ablehnung begrenzt erlaubt, nie durch Überspringen eines Abstimmungsversuchs.

## Dateien

- `simulation/sandbox-web/settlement-development.mjs`: Projektion, Handelsarten, Eingabeprüfung, Einladung und Votum.
- `simulation/sandbox-web/server.mjs`: drei neue Endpunkte; bestehende Endpunkte bleiben erhalten.
- `simulation/sandbox-web/settlement-development.test.mjs`: neue gezielte Regressionstests.
- `docs/P12_SELBSTVERSORGUNG_HANDEL_UND_ERSTE_BAUVORHABEN.md`: dokumentierte Startoptionen und nächste Schritte.

## Endpunkte (Operator-Token erforderlich)

- `GET /api/settlement/development`
- `POST /api/settlement/traders/propose`
  ```json
  {"actorId":"lea","expectedVersion":10,"idempotencyKey":"trade-propose-abcdefgh1234","category":"building","attempt":1}
  ```
- `POST /api/settlement/traders/vote`
  ```json
  {"actorId":"mia","expectedVersion":11,"idempotencyKey":"trade-vote-abcdefgh1234","proposalId":"trade-<sha256-derived-id>","vote":"YES"}
  ```
  Die Beispiel-Versionen sind **Platzhalter**: jeweils die aktuelle Weltversion und die vom Server bestätigte `proposalId` verwenden.

## Verifikation

`node --test simulation/sandbox-web/current-world.test.mjs simulation/sandbox-web/household-procurement.test.mjs simulation/sandbox-web/settlement-development.test.mjs simulation/sandbox-web/market-projects.test.mjs`

10/10 bestanden (2026-11-20). Geprüft: bestehende World-/Haushaltsfunktionen, Marktplatz-Zustimmung, neue Handelsvorschläge, Nein-Stimme, invalide Eingaben, Weltversion, kein phantomhafter Händler/Bestand, Cold-Reopen + Journal-Verifikation.

## Noch NICHT implementiert

- Händler werden nicht wirklich eingeladen, reisen nicht an und liefern keine Waren; die Zustimmung bestätigt nur die **Kontaktanbahnung als Ziel**.
- Keine zusätzlichen Handwerksrezepte, keine Baumaterial-Bestände, keine neuen Bauflächen oder physischen Bauten.
- Keine automatisch generierten Händlerentscheidungen durch die KI. Dafür muss der neue Katalog als spätere, physisch überprüfte Mind-Intentionsoption integriert werden.
- Der existierende Marktplatz-Bauplan bleibt eine visuelle Planung, nicht die reale Karte.
- Kein vollständiger 72-Stunden-Langlauf in diesem fokussierten Schritt.

## Bestehende Spielstände

`world.sqlite` wird nicht gepackt oder verändert. Keine stille Migration, keine zweite Welt, kein Reset.
