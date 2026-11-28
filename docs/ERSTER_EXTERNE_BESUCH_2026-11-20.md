# AI Living World · Erster externer Besucher (P3-Vertikalschnitt)

**Stand: 20. November 2026.** Implementierung im bereits bestehenden P07-Weltkern und SQLite-Journal. Kein zusätzlicher WorldStore und keine Migration eines Nutzerspielstands.

## Tatsächlich umgesetzt

- Drei aus dem Startzustand bekannte, fest zugeordnete Außenkontakte (`tessa` zu Lea, `emil` zu Jonas, `aylin` zu Mia). Das ist ein begrenztes Kontaktverzeichnis, **keine dynamische Weltbevölkerung**.
- Die Einladung ist eine kanonisch validierte, idempotente Aktion `EXTERNAL_VISIT_INVITE` eines passenden Bewohners. Der Host bietet zusätzlich einen **operator-authentifizierten Testauslöser** `/api/visitors/invite` an, der denselben Bewohner-Port verwendet.
- `ExternalVisitorInvitedV1` im Weltjournal; nach 30 Simulationsminuten wird der Gast am Hofeingang sichtbar. Weitere `ExternalVisitorAdvancedV1`-Ereignisse protokollieren das Fortbewegen auf öffentlichem Gelände (`WALKING_IN`, `WAITING`, `MET`, `WALKING_OUT`, `LEFT`). Eine Begegnung `MET` erfordert nachgewiesene räumliche Nähe zum Gastgeber, sonst erfolgt die Abreise ohne fiktives Treffen.
- Gäste haben getrennte Visit-IDs, Standorte und zeitliche Zustände, aber **keinen Zugang zu Bewohnerfähigkeiten, Kassen, Inventar, Betten oder privaten Zimmern**. Die sechs echten Bewohner bleiben sechs.
- Begrenzung: ein aktiver Gast, maximal zwölf historisch gespeicherte Besuche in dieser ersten Fassung, Wiederholungssperre pro Kontakt (ein Simulationstag).
- Der gemeinsame Planer kann eine freiwillige Einladung als eine mögliche Tätigkeit neben Arbeit, Garten und Handel berücksichtigen. Eine mögliche Einladung wird dadurch **nicht erzwungen**.
- Dashboard-Karte, Besuchspanel und Chronik zeigen den Gast mit nachprüfbaren Ereignissen; die Einzugs-Vorprüfung führt `knownVisitor` und `physicalVisit` als getrennte Nachweise. Weder ein Besuch noch gute Versorgung ist eine Aufnahmegenehmigung.

## Prüfungen und nachgewiesene Reichweite

`npm --prefix simulation run test:external-visits` prüft in einer frischen isolierten P07-SQLite-Welt einen autorisierten Einladungsaufruf, unberechtigte Anfragen und falsche Kontaktbeziehungen, den tatsächlichen Weg, den Gaststatus ohne Bewohnerrechte, die Abreise ohne fiktives Treffen, Kaltstart mit identischer Gastposition und Endzustand sowie die vollständige WorldStore-Journalverifikation. Der reine Politiktest prüft die freiwillige Einladungsoption, Nicht-Verfügbarkeit, Ruhepräferenz, Wiederholungssperre und Sperrzeiten. `admission-evidence.test.mjs` prüft, dass die Aufnahme auch **nach physischem Besuch** nicht versehentlich freigeschaltet wird.

Diese Tests belegen einen **funktionsfähigen kontrollierten Besuch**. Ein Besuch, der im unmanipulierten Mehrtageshaushalt spontan begonnen wird und zu einem beidseitig bestätigten Treffen führt, ist **noch nicht belegt**. Es gibt ebenfalls **noch keine** externe Antwort/Absage, belastbare Bekanntschaftsentwicklung oder rechtmäßige Umwandlung zum siebten Bewohner.

## Technische Anschlussstellen

| Verantwortlichkeit | Code |
| --- | --- |
| Visit-Domäne / journalisierte Übergänge | `simulation/src/core/domain-external-visits.ts` |
| Weltaktionen und Replay | `simulation/src/core/domain-v2.ts` |
| Weltzugriff / read-only Visit-Projektion | `simulation/adapters/living-core.mjs`, `simulation/src/read-models/domain-public.ts` |
| Freiwillige Entscheidung | `simulation/sandbox-web/external-visitor-policy.mjs`, `resident-task-arbiter.mjs` |
| Physischer Fortschritt im Welt-Takt | `simulation/sandbox-web/server.mjs` |
| Aufnahmebelege ohne Aufnahmefreigabe | `simulation/sandbox-web/settlement-capacity.mjs` |
| Nachweise | `simulation/sandbox-web/external-visitors.test.mjs`, `admission-evidence.test.mjs` |

## Was als Nächstes erforderlich ist

1. **Eigenständige Besuchsentscheidung:** Gast kann begründet annehmen oder ablehnen; Einladung und Antwort sind getrennte, verifizierbare Weltaktionen.
2. **Soziale Begegnung:** Gastgeber erkennt den Gast, kann seine freie Tätigkeit sinnvoll auf eine Begegnung ausrichten, führt ein wirkliches Treffen mit subjektiver Erinnerung aus. Abbruch und Nicht-Treffen bleiben gültig.
3. **Rechtskonformer Einzug:** beidseitiger Aufnahmeentscheid, belegte Ressourcen und Bett, atomarer Residentenstatus in der bestehenden Welt. Danach mehrtägige Eigenversorgung und SQLite-Replay.
4. **Zweiter Haushalt:** erst nach bestätigtem Einzug und erster Nachbarschaftsverbindung.

Weiterhin offen und unverändert: autonomer Marktkauf mit vollständigem Replay; großer 72h-/14d-Langlauf; echter Mac-GUI-Browsertest; vollständiger Live-KI-Provider-Check. Ohne diese Meilensteine ist die Gesellschafts- und Stadtvision **noch nicht** bei 50 %.
