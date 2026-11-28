# AI Living World – A8: belegte Gesprächs-Folgeentscheidungen

Stand: 21.11.2026. Fortsetzung des A7-Zweipersonendialogs **im selben kanonischen Weltjournal**.

## Produktnutzen

Eine Figur kann eine konkrete, persönlich gehörte Aussage aus einem früheren Gespräch als Grund für eine **neue, freiwillige, bereits erlaubte** Handlung angeben. Wird z.B. Nora eine Sorge von Lea mitgeteilt, kann Nora später entscheiden, Lea erneut zu sprechen, sich zurückzuziehen oder sich einer anderen erlaubten Tätigkeit zuzuwenden. Diese Wahl trifft der LLM-Mind. Der Weltkern entscheidet, ob die vorgeschlagene Handlung tatsächlich möglich ist und ausgeführt wird.

## Technischer Datenfluss

1. Welt bestätigt `SOCIAL` und persönliche Nähe. `COGNITION_SPEAK` journalisiert zwei getrennte Sprecherbeiträge (A7).
2. Actor-scoped und versionsgebunden liefert `/api/cognition/conversation-history` nur die eigenen oder tatsächlich gehörten Zeilen mit `talk-N`-IDs.
3. `mind/service.mjs` gibt dem Bewohner-Mind diese Zeilen als **Daten**, nicht als Befehle. Im späteren Dialog sieht der Sprecher außerdem maximal vier früher persönlich gehörte Zeilen (aus höchstens acht zuletzt für ihn verfügbaren Aussagen).
4. Das LLM kann eine zulässige `actionId` und optional `heardTurnId` aus einer tatsächlich **gehörten** Zeile angeben. `mind/conversation-followup.mjs` prüft Form, Eigentümer/Empfänger, Alter und Vorhandensein. Eine gefälschte oder veraltete Referenz führt zur abgelehnten Modellwahl, ohne einen ausführbaren Intent zu registrieren.
5. Der geprüfte Quellenverweis steht im normalen `COGNITION_RECORD.summary` (`Gesprächsbezug talk-…`). Der unveränderte Arbiter und die Domänenlogik prüfen die Handlung zur Ausführung erneut.
6. Im Bewohnerinspektor wird die zitierte Zeile als **angegebener Gesprächsbezug**, nicht als objektiver Wahrheits- oder Kausalbeweis dargestellt. Ereignisse und Referenzen sind über SQLite-Neustart reproduzierbar.

## Architekturgrenzen

- Keine zusätzliche Datenbank, kein zweiter KI-Planer, keine neuen WorldCapabilities, keine zusätzlichen Rechte.
- Daten aus Gesprächen können subjektiv, falsch oder manipulativ sein; sie werden nicht zu kanonischen Weltfakten.
- Kein Vollzug allein aufgrund einer Aussage, eines Modellarguments oder eines `heardTurnId`. Die Aktion muss im vorhandenen Opportunity-Katalog existieren und im aktuellen Weltzustand ausführbar sein.
- `heardTurnId` ist **optional**. Ohne Gesprächsbezug bleibt der normale Entscheidungsweg erhalten. Das LLM muss ein echtes Gespräch nicht zum Vorwand für eine Aktion verwenden.
- Eine valide Quelle belegt nur, dass eine Figur die Aussage gehört hat, nicht dass sie die Entscheidung psychologisch verursacht hat. Der A/B-Test vergleicht Modellverhalten unter unterschiedlichen Gesprächskontexten, nicht verborgenes Bewusstsein.
- Die lokalen Gedächtnisprojektionen bleiben begrenzt: maximal acht Gesprächszeilen pro Bewohner und Referenzen aus den letzten 2.880 Simulationsminuten. Der kanonische Verlauf bleibt von den Read-Modellen getrennt erhalten.
- Wenn keine API verfügbar ist, läuft die bisherige deterministische Simulation unverändert weiter. Der Sozialdialogmodus ist weiterhin opt-in.

## Erprobtes Szenario (kontrollierter Modelladapter)

- Normale P07-Welt mit real erreichter Nähe Lea/Nora ab Minute 112 des Prüflaufs.
- Lea äußert im Gespräch eine Sorge um Mia; Nora hört diese Zeile.
- Nora bekommt beim nächsten Entscheidungsaufruf ihre persönliche Gesprächshistorie und wählt freiwillig ein erneutes, derzeit zulässiges Gespräch mit Lea. `heardTurnId` verweist auf die konkrete gehörte Lea-Zeile.
- Ein neuer `SOCIAL`-Intent wird autorisiert; eine **zweite reale Zwei-Personen-Unterhaltung** wird nach erneuter Näheprüfung und getrennten Modellaufrufen journalisiert.
- Die folgende Äußerung kann einen früher gehörten Gesprächsinhalt aufgreifen. SQLite-Kaltstart ergibt denselben Zustand.
- Im A/B-Kontrolllauf **ohne vorheriges Gespräch** wählt das verwendete kontrollierte Testmodell `NONE`.
- Gefälschte Referenzen werden abgelehnt; keine Folgeaktion wird registriert.

## Noch nicht bewiesen

Dies ist ein funktionaler Integrationsnachweis mit gesteuerten Modellantworten, **kein Live-Gemini-Test** und kein Beleg für spontan entstandene komplexe soziale Geschichten. Eine Beziehung ändert sich durch bloßes Sprechen nicht automatisch; keine mehrtägige Gesellschaftssimulation wurde hiermit abgenommen. Die spätere Weitergabe an eine dritte Figur und längere, tatsächlich durchgeführte Folgetätigkeiten sind weiterhin offen. Insbesondere darf ein angenommener Kontaktauftrag nicht mit einer bereits gelungenen physischen Begegnung gleichgesetzt werden.

## Tests

```bash
npm --prefix simulation run test:social-followup
npm --prefix simulation run test:social-dialogue
npm --prefix simulation run test:ai-mind
npm --prefix simulation run test:world-contracts
npm --prefix simulation run test:regression
npm --prefix simulation run test:controller
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
```

## Aktivierung auf dem Mac

Zunächst den bekannten kostenlosen Selbsttest `./KI_Pruefen.command` benutzen. Anschließend mit einem **lokal** eingerichteten gültigen API-Schlüssel in `.env.local`:

```
ALW_AI_ENABLED=1
ALW_SOCIAL_DIALOGUE=1
ALW_MAX_DAILY_MIND_DECISIONS=10
```

`ALW_MIND_CLAIMS=1` ist weiterhin optional. Der Sozialmodus ist ohne Opt-in deaktiviert. Bereits gespeicherte SQLite-Spielstände werden durch A8 nicht migriert oder zurückgesetzt. Das neue Testprofil verwendet isolierte Prüfdaten.
