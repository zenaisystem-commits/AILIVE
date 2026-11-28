## Aktueller Checkpoint DEV69a

Freiwillige Koordination: vorhandene V3/V5-Mechanismen in drei isolierten autonomen SQLite-Versuchen geprüft; private Vereinbarungsübersicht implementiert. Nächster Gate DEV69a2: echte physische Haushaltsaufgabe, Zustimmung, Kapazitäts- und Bedürfnisprüfung sowie Langzeitgrenzen. Normen erst aus wiederholten gemeinschaftlichen Erfahrungen; keine neue Autorität oder Standardfreigabe. [Gate](DEV69a_COORDINATION_GATE.md).

## Aktueller Checkpoint DEV68f4c4

Separater MAINTENANCE-Pilot umgesetzt: neue Arbeitsaufnahme berücksichtigt reale Verschleißreserven. Nächster Gate: repräsentativer Verschleiß, autonome Reparatur, alternative Arbeitsplätze, kombinierte Krisen (DEV68f4d), dann Erfahrungslernen (DEV68f5). Keine Standardfreigabe; technische Regeln und gesellschaftliche Gesetze getrennt. [Gate](DEV68f4c4_MAINTENANCE_GATE.md).

# Adaptive World Architecture – DEV68f3b3
Stand 25.11.2026. Ausgangspunkt DEV68f3b2. Entwurf für weitere Phasen; die Diagnose-Schritte b3a/b3b sind implementiert. Keine neue Engine, keine neue Weltwahrheit.

## Quellen und Übertragung
- Li et al. (2021), Lifelong Multi-Agent Path Finding: https://ojs.aaai.org/index.php/AAAI/article/view/17344 — begrenzter Planungshorizont, erneute Planung bei Veränderungen; keine zentrale Kontrolle der Bewohner.
- Collaborative optimization of task scheduling and multi-agent path planning (2023): https://doi.org/10.1007/s40747-023-01023-5 — Aufgaben und realistische Wege gemeinsam bewerten, nicht Luftlinie optimieren.
- Park et al. (2023), Generative Agents: https://doi.org/10.1145/3586183.3606763 — Beobachtung, Gedächtnis, Reflexion und Planung; LLM liefert Vorschläge, keine kanonische Wahrheit.
- Crawford/Ostrom, A Grammar of Institutions: https://doi.org/10.2307/2082975 — Adressaten, Handlung, Bedingungen, normative Modalität und mögliche Konsequenzen; formelle Regeln und informelle Normen unterscheiden.
- Laws, norms, and IAD: https://doi.org/10.1017/S1744137417000030 — Regeln in der Praxis können von Gesetzen abweichen.
- Grimm et al. (2020), ODD: https://doi.org/10.18564/jasss.4259 — Zweck, Annahmen, Ablauf, Initialisierung, Submodelle und prüfbare Modellziele dokumentieren.

## Stammbaum: bestehende Zweige zuerst verbinden
| Zweig | Bestehende Quelle | Nächste Brücke | Grenze |
|---|---|---|---|
| Logistik | domain-life, domain-property, domain-garden, logistics-capabilities | Transportbelege, reale Wegkosten, Korb/Wagen, Puffer | Kein zweites Inventar |
| Handlungswahl | resident-task-arbiter, food-supply-policy, route-preview, task-interruption | Zeitbudget, Unterbrechung, Wiederaufnahme, Opportunitätskosten | Keine Zwangsqueue |
| Vitalität | activity-policy, domain-house-care, life-policy | Belastung, Erholung, reale Leistungsgrenzen | Keine irreversible Mortalität vor Versorgungsabnahme |
| Finanzen | domain-economy, domain-local-market, financial-reaction-policy, resource-awareness | verfügbare Mittel nach Verpflichtungen, Reichweite, Prognose | Keine Kontoreplik, keine Allwissenheit |
| Lernen | learning-capabilities, decision-strategies, mind | Erfolg/Misserfolg anhand Quittung, Kontext und Vertrauen | Keine erfundenen Fakten oder direkten Mind-Schreibrechte |
| Gesellschaft | domain-community-consent, domain-governance, scoped-authority, activation | Regeln, Normen, begrenzte Mandate, Konflikte | Technische Rechte bleiben WorldStore |
| Betrieb/Stadt | work-capabilities, domain-construction, domain-workshop, work-role-catalog | Gebäude als Anbieter von Diensten, Arbeitsbedarf, Personal, Öffnungszeiten und Kosten | Keine automatischen Mitarbeiter oder Waren |
| Forschung | research-experiments, verification, tools/studio | A/A, A/B, Replay, mehrere Seeds, ODD | Kein Beobachter steuert Welt |

Statische Importgrenzen in blocks.json bleiben unverändert. Neue Imports nur entlang des erlaubten Graphen. Dispatcher-Owner bleibt server.mjs; schmale Ports, kein allgemeiner Admin-Port. Aktivierung ist keine Autorisierung. Persistierte Events nur durch validierte Domain-Befehle; Read-Models und Forschung erhalten keine Schreibrechte. Technische Policy-Versionen sind getrennt von Weltgesetzen.

## Reihenfolge und Gates
1. DEV68f3b3a: Diagnose (implementiert): optionale Minutenbeobachtung im bestehenden Freilauf, Phasen, beobachtete Positionswechsel und Nichtwechsel, unbekannte Intervalle, überlappende Bedarfssignale, abgeschlossene Belege. Nichtwechsel ist kein bewiesenes Warten; Positionswechsel ist kein Beweis für Fortschritt zum Ziel. Noch keine exakte Tür-/Umwegkausalität. A/A Vergleich mit Standardlauf. Keine neuen Weltaktionen.
2. DEV68f3b3b (implementiert; Seed 17): korreliere kanonische Bewegungsbelege und Türereignisse über Actor/Intent/Task; tatsächliche Weglänge gegen erlaubte Route, Unterbrechungen und erfolglose Versuche; Aufgaben-Provenienz nur falls bestehende Intent-Daten unzureichend, dann versionieren. Test historische Seeds und Unterbrechungen bei bereits gebundener Fracht.
3. DEV68f3b3c: Erntekorb als Eigentums-/Leihobjekt aus domain-property, Traglast und Verschleiß beim tatsächlichen Abholen validieren. Kapazität pro Auftrag einfrieren; verlorener/defekter Korb darf Fracht nicht vernichten. Keine Paralleltransporte vor eindeutiger Reservierung, Übergabe und Bilanz. A/B gegen Baseline, danach Puffer und Bündelung als getrennte Versuche. Keine pauschale Erhöhung der Bewegungsgeschwindigkeit. 6h Seeds 17/41/73 (isolierte alternative Profilfixtures statt Änderung des produktiven Markers), dann 24h und 72h. Vergleiche Liefermenge, Median/P90 Dauer, unterversorgte Personenminuten, Vorratsreichweite, Gartenfortschritt, Erholung und soziale Zeit. Go: messbar bessere Versorgung ohne Ressourcenfehler, Regression oder Verschlechterung kritischer Bedürfnisse; nicht nur schnellere Wege. Schwellen vor Lauf festlegen, alle Seeds berichten.
4. DEV68f3c: biologische Reserven und allmählicher Leistungsabfall, Schwellen/Hysterese, erreichbare Hilfe, kein Hungertod als erste Maßnahme. DEV68f3d: persönliche/Haushaltsprognosen mit fälligen Zahlungen, Einkommen unsicher, Mindestreserve, Alternativen und lokaler Kenntnis. DEV68f4: kontrollierte Liefer-/Geräte-/Personalengpässe. DEV68f5: Lernen anhand eigener nachweisbarer Ergebnisse, bounded confidence, Vergessen, unterschiedliche Präferenzen; kein LLM pro Minute. Jede Phase isoliert, Regression, Replay, begrenzter Freilauf und Abnahme.
5. Institutionen-Pilot erst nach Basis-Gate: Gemeinschaft erkennt wiederkehrenden Konflikt, Vorschlag, Diskussion, Zustimmung, dokumentierte Regel, Geltungsbereich, Überprüfung und Aufhebung. Bestehende community-consent und governance getrennt beibehalten; Alpha-Profil aktiviert beide Siedlungsautomatik und Governance nicht automatisch. Keine Änderung bestehender Wahlregeln ohne versioniertes Experiment.
6. Gebäude/Dienste: zuerst ein kleiner lokaler Laden, mit Nachfrage, Kapital, Grundstück, Ausstattung, Waren, Öffnungszeiten, Arbeitsrollen, Personalbewerbung, Vertrag, Lohn, Qualifikation, Vertretung, Kosten, Insolvenz/Stilllegung. Danach Gym, Bar, Club, Kino, Park, Bahnhof, Verwaltung als Varianten derselben Dienst-/Arbeitsverträge. Personal muss physisch anwesend, verfügbar und geeignet sein; Dienst fällt sonst aus. Bahnhof schafft Kontakt- und Aufnahmegelegenheiten, keine NPC-Erzeugung ohne Admission. Kein Gebäude muss zwangsläufig entstehen.

## Entwurf Institutionen (nicht aktiviert, keine Rechtsfreigabe)
Technische Invarianten: keine Ressourcen aus dem Nichts, keine Identitätsfälschung, kanonische Autorisierung, deterministisches Replay. Weltregeln hingegen sind normaler Weltzustand, können gebrochen, bestritten oder geändert werden. Technisch ungültige Befehle werden abgelehnt; soziale Regelverstöße können zulässige Handlungen mit sozialen Folgen sein, sofern die Domäne sie erlaubt. Grundrechte/Schutzregeln des Szenarios explizit von frei veränderlichen Normen unterscheiden. Ein späterer Regelvertrag braucht stabile ID, Version, Urheber, Legitimation/Abstimmungsbeleg, Adressat, Handlung, Erlaubnis/Pflicht/Verbot, Bedingungen, Bereich, Beginn/Ende, Ausnahme, Konfliktauflösung, Folgen und Einspruch. Keine beliebig ausführbaren Skripte. Mandate verleihen nur ausdrücklich freigegebene, begrenzte Domänenaktionen, niemals Engine-Adminrechte. Rechte bei Ablauf/Widerruf erneut prüfen; keine automatische Strafe durch bloße Behauptung. Informelle Normen leben im sozialen Modell, nicht als harte Weltvalidierung. Beispiel gemeinsamer Vorratsraum: Aufteilung, freiwillige Arbeitsverteilung, Konflikt und Revision; keine zentrale Regierung notwendig. Später mehrere Haushalte, Unternehmen, kommunale Ämter und verschiedene Regierungsformen als Szenarien, nicht vorbestimmte politische Entwicklung.

## Sicherheit und Forschungsabnahme
Vor jedem neuen Modul: vorhandenen Owner/Port suchen; Datenquelle, Leser, Schreiber, Gültigkeit, Aktivierung, Negativtests und Replay beschreiben. Unbekannte Rechte ablehnen. Keine LLM- oder Developer-Agent-Freigabe von Weltbefehlen. Developer Agent arbeitet auf separatem Branch/isolierter Kopie; menschliche Review vor Merge, keine Secrets/Spielstände im Release. ODD pro Versuch: Hypothese, Seed, Version, Startzustand, Kontrollgruppe, Intervention, Messgrößen, Abbruchkriterium, Ergebnis/Limitierung. Keine Freigabe bei Timeout. Vollständige QUICK/FULL, Mac/Browser und Langlauf bleiben separate Gates. Keine schleichende Migration bestehender Spielstände.

## Checkpoint DEV68f3b3b
[Ergebnisse und Sicherheitsgates](DEV68f3b3b_LOGISTICS_GATE.md) · [Messbeleg](DEV68f3b3b_ROUTE_PROOF.json). Neue Belegverknüpfung rein beobachtend, A/A-Kontrolle identisch. Korb-Pilot, Multi-Seed und Langläufe offen.

## Checkpoint DEV68f3b3c1
[Safe Basket Cargo – implemented core contract and remaining gates](DEV68f3b3c1_BASKET_GATE.md). Controlled explicit SQLite pilot passed, autonomous selection/acquisition and research A/B remain DEV68f3b3c2.

## Checkpoint DEV68f3b3c2a
[Transport Decision Intelligence](DEV68f3b3c2a_DECISION_GATE.md). Actor-specific utility preview and explicitly enabled held-basket dispatch implemented. No autonomous stored acquisition, production activation or research A/B yet. Next: isolated research-save profile and complete acquisition/return lifecycle.

## Checkpoint DEV68f3b3c2b
[Autonomous Tool Logistics](DEV68f3b3c2b_ACQUISITION_GATE.md). Shared-cabinet acquisition/return implemented, research profile seed-bound, paired Seed 17 six-hour runs passed. Eight vs four delivered, first delivery 15 minutes later, competing garden work delayed. Default unchanged. Next c3: multi-seed, longer runs, exact welfare and custody metrics.

## Checkpoint DEV68f3b3c3
[Systemic Efficiency & Welfare](DEV68f3b3c3_WELFARE_GATE.md). Mehrseed-Freiläufe und schreibfreie Personenminutenmessung im bestehenden Forschungsblock; keine Änderung der NPC-Entscheidungen oder Produktionsaktivierung. Nächster Kandidat: vorausschauende Aufgabenfähigkeit und Rückgabekonkurrenz, anschließend Langzeitabnahme.

## Checkpoint DEV68f3b3c4
[Predictive Task Feasibility](DEV68f3b3c4_FEASIBILITY_GATE.md). Schreibfreie Prognose und Belegkorrelation; nächster Schritt: vor der Auftragsannahme echte Kandidaten mit vollständigem Korbweg vergleichen, anschließend abgesicherter Pilot.

## Checkpoint DEV68f3b3c5
[Predictive Supply Preference](DEV68f3b3c5_PREDICTIVE_GATE.md). Isolierter Auswahlpilot implementiert; Seed 73 A/B ohne messbare Änderung. Nächster Schritt: tatsächliche Kandidaten und Entscheidungsgründe beobachten, danach gezielte Systemverbesserung und Langzeitabnahme. Standard und Gesetze unverändert.

## Checkpoint DEV68f3c1
[Biological Reserves](DEV68f3c1_BIOLOGICAL_RESERVES_GATE.md). Wiederverwendbare Aktivitätsszenarien in Host und Forschungsbeobachtung; keine Aktivierung. Nächste Schritte: echte Aktivitätsbelege und individuelle Erholung kalibrieren, zeitliche Koordination, dann Finanzprognose.

## Checkpoint DEV68f3c2
[Activity & Recovery Evidence](DEV68f3c2_RECOVERY_GATE.md): kanonische Aktivitäts- und Erholungsbelege verbunden. Nächster Schritt: Nachtbelege und begrenzte Alltagsplanung, dann Finanzen. Keine Aktivierung.

## Checkpoint DEV68f3c3
[Predictive Daily Planning](DEV68f3c3_DAILY_PLANNING_GATE.md): begrenzte Zeitvarianten im vorhandenen Host und Forschungsprofil; keine aktive Verschiebung. DEV68f3d: Finanzprognosen auf vorhandenen Konten, Reservierungen und belegbaren Verpflichtungen; Alltagsplanung später als isolierter Verhaltensversuch.

## Checkpoint DEV68f3d3
[Financial Purchase Preference](DEV68f3d3_PURCHASE_GATE.md): begrenzter, isolierter Kaufpilot für persönliche Marktkonten und Dekoration, kanonische Buchungsprüfung im Domänenfixture. Nächster Schritt d4: persistenter Knappheitsvergleich mit realen persönlichen Konten, Einkommen und Lieferungen. DEV68f4 Krisen, DEV68f5 Lernen und Gesellschaftsroadmap bleiben erhalten.

## DEV68f4a – Krisenforschung
Erster isolierter Lieferverzögerungsversuch im Verification-Zweig; [Vertrag und offene Gates](DEV68f4a_CRISIS_GATE.md). Keine neue Produktionsautorität. Nächste Versuche: echte Ressourcenknappheit, Gerätedefekte, Einkommensunterbrechung, kombinierte Belastungen. Erst nach empirischer Abnahme Anpassungspräferenzen aktivieren.

## Checkpoint DEV68f4c2
[Autonomous Failure Response](DEV68f4c2_AUTONOMOUS_OUTAGE_GATE.md): zwei 60-Minuten-Freiläufe nach kontrollierter Vorbereitung. Keine beobachtete Reparatur; Bedarfslast als mögliche, nicht nachgewiesene Ursache. Nächstes Gate: natürliche Verschleißentwicklung / repräsentative Bedürfnisse, Wartungsentscheidung und Alternativen transparent beobachten; dann kombinierte Krisen DEV68f4d und Lernen DEV68f5. Standard unverändert.

## Checkpoint DEV68f4c3
[Maintenance Foresight](DEV68f4c3_MAINTENANCE_GATE.md): tatsächliche Auswahlbelege und reine Verschleißprognose. Keine Verhaltensaktivierung. Alle 60 Wartungspässe ohne geeignete Kandidaten; nächste Phase repräsentative natürliche Wartung, freiwillige zeitliche Koordination, danach kombinierte Krisen und Lernen.

## Checkpoint DEV68f5b
[Reflective Strategy Formation](DEV68f5b_REFLECTION_GATE.md): kontextgebundene Hypothesen aus eigener Praxis, revidierbar und zeitabgewertet. Nächstes Gate: kanonisch wiederholte Erfahrungen und begrenzte optionale Strategiewirkung, danach individuelle Persönlichkeitsentwicklung. Keine neuen Befugnisse oder Weltgesetze.

## Checkpoint DEV68f5b2
[Experience-driven Decisions](DEV68f5b2_REFLECTIVE_PRACTICE_GATE.md): isolierte, kleine Reflexionspräferenz für neue Hauswerkstatt-Zuteilung, kontrollierte Auswahlwirkung. Nächstes Gate: reale wiederholte kanonische Erfahrungen und Persönlichkeitsinterpretation (DEV68f5c), keine Freigabe ohne repräsentative Prüfung. Gesellschaft, Gebäude und Stadtentwicklung bleiben erhalten.

## Checkpoint DEV68f5c
[Personality-dependent Practice Interpretation](DEV68f5c_PERSONAL_INTERPRETATION_GATE.md): aktuelles eigenes Charakterprofil moduliert begrenzte Reflexionspräferenz. Keine neuen Trait-Mutationen. Nächster Fokus: kanonische wiederholte Erfahrungen, reale unterschiedliche Handlungsauswahl und revidierbare Strategien über mehrere Tage; anschließender Ausbau über bestehende Persönlichkeitsentwicklung, dann DEV69.

## Checkpoint DEV68f5c2
[Longitudinal Learning Research](DEV68f5c2_LONGITUDINAL_GATE.md): tatsächliche Wiederholungen von beobachteten Hypothesen und Vergabe unterscheiden. Nächste Schritte: reale Entdeckungsgelegenheiten und Zeitbudget, differenzierte Trainings-/Berufspraxis; soziale Erfahrungsentwicklung DEV68f5d auf vorhandenen privaten Belegen. Keine Freigabe allgemeiner Lernwirkungen ohne repräsentativen Nachweis.

## Checkpoint DEV68f5d
[Social Experience Evidence](DEV68f5d_SOCIAL_EXPERIENCE_GATE.md): eigene Kontakt-, Vereinbarungs- und Hilfebelege, Rollen und Kontext; keine Vertrauensmutation. Nächstes Gate DEV68f5d2: kontextbezogene revidierbare Zuverlässigkeitshypothesen, anschließend Informationsglaubwürdigkeit und freiwillige soziale Präferenzen.

## Checkpoint DEV68f5d2
[Contextual Social Reflection](DEV68f5d2_CONTEXTUAL_TRUST_GATE.md): eigene revidierbare Erwartungen pro Partner, Handlung, Ort und Ziel, keine neue Vertrauensmutation; kontrollierter Nachweis von Gegenbelegen und Erholung. Nächstes Gate DEV68f5d3: subjektive Informationsglaubwürdigkeit auf vorhandenen Claim-Ports, unabhängige Belege und Datenschutz. Freiwillige Präferenzen erst nach repräsentativer Prüfung.

## Checkpoint DEV68f5d3
[Information Credibility & Rumor Provenance](DEV68f5d3_CLAIM_CREDIBILITY_GATE.md): private Herkunftsauswertung ohne Wahrheits- oder Unabhängigkeitsannahme. Nächstes Gate: konkrete Ereignisanker und eigene Gegenbelege (DEV68f5d3b), danach freiwillige soziale Entscheidungen. Gesellschaft, Gebäude und Stadtentwicklung bleiben erhalten.

## Checkpoint DEV68f5d3b
[Belief Correction](DEV68f5d3b_BELIEF_CORRECTION_GATE.md): ereignisbezogene Behauptungen über angenommene Vereinbarungen, private bestätigte Gegenbelege ohne globale Wahrheit oder Rufmutation. Nächster Schritt DEV68f5d4: begrenzte freiwillige soziale Entscheidungen auf Basis eigener Erfahrungen; spätere Belegweitergabe und natürliche Meinungsbildung offen. DEV69–71 unverändert.

## Checkpoint DEV68f5d4
[Voluntary Social Contact Preference](DEV68f5d4_SOCIAL_CONTACT_GATE.md): positive private contact experience may influence an existing voluntary selection in isolated SOCIAL mode, no penalty for refusal or rumor-based decisions. Next DEV68f5e: consolidate existing pilots and establish actual opportunities, natural repeated experiences and consent-preserving behavior before DEV69. Prioritize spatial supply and time bottlenecks. DEV70/71 remain.


### DEV68f5e — Integrated life evidence
Implemented read-only combined activity and exact goal dispatch coverage. Two seeds × 240 min verified; spatial supply and time bottlenecks remain. DEV68f5e2 prioritizes route-purpose evidence and delivery completion before further social preferences. [Gate](DEV68f5e_INTEGRATED_LIFE_GATE.md).


### DEV68f5e2 — Care-aware supply opportunity research
Isolated LIFE pilot, net benefit not demonstrated: later pickup, more travel, no completed deliveries in either six-hour run. Next DEV68f5e2b delivery-leg and care access; do not promote without matched welfare and delivery evidence. [Gate](DEV68f5e2_CARE_WINDOW_GATE.md).

### DEV68f5e2b — Spatial supply research
Read-only canonical path survey; hypothetical shorter sites are not authorized buildings. Preserve shared rights and linked delivery anchors. Next DEV68f5e2c infrastructure scenario and delivery/welfare benefit gate. [Gate](DEV68f5e2b_SPATIAL_SUPPLY_GATE.md).

### DEV68f5e2c — Infrastructure comparison
[Gate](DEV68f5e2c_INFRASTRUCTURE_GATE.md): isolated fixed starting depot, faster deliveries but no overall welfare improvement. No promotion. DEV68f5e2d time-budget and linked-pickup follow-up, then DEV68f5e3.

### DEV68f5e2d — Time allocation and welfare
[Gate](DEV68f5e2d_TIME_ALLOCATION_GATE.md): read-only comparison of four archived runs. No standard promotion. DEV68f5e3 opportunity and care bottlenecks, measurable intervention.

### DEV68f5e3 — Good life opportunity pilot
[Gate](DEV68f5e3_GOOD_LIFE_GATE.md): exact study-arrival reservation and first-block workshop diagnostic; learning activity gain with supply tradeoff. No promotion. Next: study completion and supply/basket liveness.

### DEV68f5e3b — Balanced personal autonomy
[Gate](DEV68f5e3b_PERSONAL_SUPPLY_GATE.md): confirmed study outcomes and exact basket-return first reasons; no automatic promotion. Next safe return continuity and paired welfare/supply gate before DEV69.

### DEV68f5e3c — Shared responsibility
[Gate](DEV68f5e3c_CUSTODY_GATE.md): isolated return-window pilot; partial benefit, no standard promotion. Next collection lease liveness, then DEV69 coordination.

### DEV68f5e3d — Collection lease continuity
[Gate](DEV68f5e3d_CONTINUITY_GATE.md): isolated due-release pilot, preserve care routes and cargo. No standard promotion.

### DEV69a2 — Physical household cooperation
[Gate](DEV69a2_PHYSICAL_COOPERATION_GATE.md): existing voluntary food offers coordinated with actual actor availability; controlled physical consent and transfer, no standard promotion. Next offer liveness and general explicit requests.


### DEV69a2b — Timed voluntary aid
- Isolated COOPERATIONTIMED: expiry and real received-food memory verified, no standard promotion. See DEV69a2b_TIMED_COOPERATION_GATE.md.
- Next DEV69a2c: explicit household help requests and voluntary cancellation; then DEV69a3 recurring coordination.
