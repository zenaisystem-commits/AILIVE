# Alpha 0.1 RC3 – First Home · Observation Studio

## Current decision

The primary product is still the living world, not a city editor or an administrative dashboard. RC3 is a presentation-only development on RC2, not Stable and not an expansion of the residents' intelligence. Preserve the existing single world, deterministic journal, authorization, operating locks and local-first setup. The original 48-hour proof is inherited, not repeated. The seven-day run, macOS/Safari and live-LLM gates remain open.

## Implemented in RC3

- A read-only **Analyse** tab inside the world view, beside household and chronicle. Current observations, a question worth examining, and public journal excerpts are clearly separated. Click a signal to filter the relevant domain (not a causal claim). Filter the existing feed by resident, domain, and optional routines; select a resident by clicking their journal row. The displayed source is the currently loaded public buffer (at most 240 events; up to 24 visible matches); counts and timestamps describe only that buffer, not the whole journal. The public feed does not include all internal garden, water and employment transactions. Do not extend access to private events for the UI. No automatic findings, writes or AI calls. A missing event is not a negative result.
- Signals for empty water tank with or without available source, empty or one-sided bread/fruit supply, observed hunger >= 90, exhausted employment offers with no active assignment reported, and ripe crops. These are point-in-time rules, not a full welfare assessment. The questions are fixed prompts for human investigation. No signal means only that none of these rules triggered. Unknown quantities stay unknown.
- The history view adds food (kitchen, produce, depot), water (source and tank), and cumulative earnings. Existing hunger, household balance and activity views are retained. The misleading count of asynchronously received public events per minute is removed from charts; public feed counts remain explicitly limited to the loaded excerpt. The time axis uses simulated minutes rather than sample index. Unknown values do not produce a line through them. The chart legend reports the most recent sampled value, not a fabricated zero. Samples begin with the open world page and stay in memory, up to 900 points (last 600 displayed). World identity changes, version rewind, and backward simulated time discard previous samples. Reloads start a new series: long-term evidence lives in the existing persisted reports, not in browser cache. No new persistence or API endpoints.
- Live snapshot freshness and journal read failures are displayed separately. The existing public observer restriction remains in force. Desktop and mobile continue to use existing dock layout and map.

## Product architecture and next milestones

| Stage | Goal | Data boundary / acceptance |
|---|---|---|
| RC3: live observation | inspect without leaving map, evidence and trend context | read-only projections, no writes, no second world, source coverage visible |
| Alpha 0.1 Stable | actual start and observation on target hardware; fix confirmed usability defects | real macOS/Safari/browser-server validation, restart and report export; no scope growth |
| Alpha 0.2 Living Minds | character dossier with current state, explicitly reported intent, confirmed action, outcome and memories, plus individual trend selection | reuse actor-scoped authorized evidence; distinguish inference from observation; redact private content for public observers; no omniscient mind |
| Research workspace extension | select a time window and pin a reproducible observation; compare to another time range; export narrowly scoped evidence to existing research notebook | use existing report store, research store and investigation jobs rather than parallel databases; version/time provenance and user confirmation; read-only event projection where needed, access review |
| Alpha 0.3 Living Community | relationships, commitments, jobs, businesses and resource flows | actual recorded interactions, cash and inventory reconciliation, no guessed relationships or unearned transactions |
| Alpha 0.4 Living City | district and infrastructure overlays, supply routes, housing and public finances | render real state vs proposals separately; level of detail/aggregation; lazy loading and bounded rendering as population grows |

## UX principles

1. World remains visible by default. Household, Chronik, Analyse, Verlauf and specialist views open on demand; no forced monitoring overlays. The resident inspector remains the place for personal detail, with privacy-aware visibility.
2. Separate four kinds of information: measured state, reported intent, confirmed event, and hypothesis. Do not call a shortage a bug without a reproducible technical contract violation. Show timestamp, scope, missingness and confidence/provenance.
3. Keep the existing Studio as operating/research shell: observation -> evidence -> explicit research note -> local investigation -> reviewed patch -> isolated test -> explicit release. Do not add a competing autonomous coding loop or an alternative save.
4. Local rules before LLMs. No provider requests simply because the view is open. Do not add analytics dependencies or external telemetry; use bounded client-side projections and existing server-side tools. Future large datasets should use paged, permission-filtered queries, not unbounded browser history.
5. Keep the RC1/RC2 renderer and visual assets; dark natural palette, restrained highlights, responsive layout, keyboard focus and clear contrast. Test at desktop and mobile widths; screenshots from fixtures are not a live-browser integration proof.

## Validation / remaining gates

See RC3 release evidence and the existing RC1/RC2 records. The simulation files, assets, mind and memory are unchanged. No new dependencies, migration or reset. Public evidence does not expose all internal work or garden events. The long-term observation-to-research-note handoff, replay scrubber, cross-run comparison and extended individual dossier are proposals, not implemented in RC3. Do not mark Stable without real device acceptance.

## Kurzfassung für den ersten Test

Welt starten, unten **Analyse** öffnen. Ein Hinweis zeigt den beobachteten Sachverhalt und eine Untersuchungsfrage. Per Klick kann der Themenbereich des öffentlichen Journalausschnitts gefiltert werden; ein Bewohnerfilter grenzt die sichtbaren Belege ein. Über **Zeitverlauf ansehen** lassen sich Nahrung, Wasser, Einnahmen und weitere Kennzahlen betrachten. Der Verlauf umfasst ausschließlich die seit Öffnen dieser Seite empfangenen Weltzustände. Die Oberfläche sendet keine Schreibanfragen und ändert weder Entscheidungen noch Ressourcen. Für längere Zeiträume weiterhin die vorhandenen Studio-Auswertungen nutzen.
