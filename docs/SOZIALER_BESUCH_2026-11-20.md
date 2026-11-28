# AI Living World · Sozialer Besuch und überprüfbare Begegnung

**Stand: 20. November 2026 · Basis:** vorheriges Besucher-P3-Paket; dieselbe kanonische Welt und derselbe SQLite-WorldStore.

## Tatsächlich implementiert

- `ExternalVisitorInvitedV2`: Einladung per bestehendem berechtigtem NPC-Port, **kein** automatisches Erscheinen des Kontakts.
- `ExternalVisitorRespondedV1`: eigenständige, deterministische Kontaktentscheidung nach fünf Weltminuten. Tessa, Emil und Aylin haben unterschiedliche verfügbare Stunden. Tatsächlich journalisierte frühere Treffen können die verfügbare Zeit leicht erweitern. Absagen haben Grund und verhindern die Anreise vollständig.
- `ExternalVisitorAdvancedV2`: nur angenommene Einladungen dürfen zur physischen Anreise und nachgewiesenen Begegnung übergehen.
- Gastgeber schützen ein angenommenes Besuchsvorhaben vor neuem freiwilligem Arbeits-/Garteneinsatz. Eine bereits laufende, nicht verbindlich zugesagte Route darf mit dem **neu validierten** Grund `SOCIAL` unterbrochen werden. Das erlaubt weder eine Unterbrechung von bezahlter Arbeit, laufenden Lieferungen, Gartenauftrag, Bau, Verkaufsschicht noch eine Umgehung akuter Bedürfnisse.
- Eine Begegnung mit `MET` verlangt weiter reale benachbarte Kacheln. Nur dieser belegte V2-Status erzeugt ein eigenes Ereignis für eine private episodische Gastgeber-Erinnerung. Bestätigte Treffen verbessern die spätere freiwillige Einladungswertung, Absagen senken sie; keine erfundenen Freundschaftswerte.
- Das Dashboard zeigt neue Antwortstatus. Eine Absage zählt **nicht** als physischer Besuch für die Einzugsvorprüfung. Keine Besucherrechte auf Haushalt, Markt, privates Eigentum oder Bewohneraktionen.
- Historische V1-Ereignisse bleiben über die bisherige Replayregel gesondert behandelt. Sie bekommen insbesondere **keine** nachträglich erfundenen Erinnerungen.

## Überprüft

- TypeScript-Build, Architekturgrenzen und mehrere negative/positive kurze Regeln.
- In einem isolierten Hostlauf (`P07`, Einladung durch Lea, Tessa antwortet zu Beginn mit Zusage) bewegten sich Gast und Gastgeber tatsächlich auf der Karte, bis `MET` bei Simulationsminute 588 entstand. Keine teleportierte Position.
- Ablehnung von Aylin zu Beginn: kein Gast auf der Karte, keine zusätzlichen Bewohnerrechte, nach SQLite-Kaltstart identisch, WorldStore-Verifikation bestanden.
- Der getrennte positive **vollständige** Besuchs-/Memory-/Journaltest überschritt das Laufzeitbudget dieser Umgebung. Seine Abnahme bleibt ausdrücklich offen. Ebenso unbewiesen: autonom vorgeschlagene Einladungen und Kontakte im unmanipulierten Mehrtageshaushalt, vollständige soziale KI und dynamische externe Personen.

## Einschränkungen und nächste Prioritäten

1. Gastantwort ist **regelbasiert**, kein unabhängiger voller Mind-Agent. Die drei Kontakte sind feste Beispiele, keine freibegehbare Stadtbevölkerung.
2. Kein echtes Gespräch und keine gegenseitige langfristige Beziehungsmatrix. Die neue Gastgebererinnerung ist eine überprüfbare Episode, nicht automatisch eine wechselseitige Liebes- oder Freundschaftsbeziehung.
3. Ohne Belege für bedarfsdeckende Versorgung, Wohnrecht, Gast- und Gemeinschaftseinwilligung findet **kein Einzug** statt. Ein siebter NPC wird nicht erzeugt.
4. Der autonome Marktverkauf und die 72h-/14d-Langläufe bleiben offen. Langfristige Performance und Browserdarstellung müssen auf dem echten Mac geprüft werden.

## Einstieg

`npm --prefix simulation run test:external-visits:fast` – gezielter Vertrag und echte Ablehnung/Reopen. `npm --prefix simulation run test:external-visits` – teurerer vollständiger Nachweis. `Starten.command` – normaler Mac-Start mit lokalen Logs.
