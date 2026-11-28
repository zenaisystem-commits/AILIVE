# Alpha 0.1 RC4 — First Home · Resident Dossier

Presentation-only follow-up to RC3. No new intelligence, no new state, no write API, no new dependencies. The RC1 48-hour proof is inherited, not repeated. The practical macOS/Safari and live-LLM gates remain open.

## Implemented

- Personal chronicle in the resident inspector: non-routine events from the already loaded public feed, exact actor match, up to 8 rows, time and sequence, loaded coverage explicitly stated. No full biography or inference about motives. A missing event does not imply the action never happened.
- Individual hunger chart: open via the inspector or history tab; follows the selected resident. Uses the same session-only time axis and bounded history as RC3, 900 samples (600 plotted), at most the first 128 residents per sample. Missing values remain missing. World identity, version rewind and backwards clock clear the series; no persistence or extra requests.
- Existing authenticated `/api/alpha/resident` response rendered as five separate collapsible groups: confirmed activity and registered intent, outcomes, confirmed memories, interests and voluntary practice, and contacts/one-sided relationship estimates. Snapshot timestamp and version remain visible. Explicit manual fetch, existing authorization, no LLM call. Actor, world, token and request identities are checked before displaying a response. Switching selection clears the loaded evidence; a transition to public mode clears and hides it.
- The private response supplies at most 12 memories, outcomes, practice receipts and contacts; no full life history, no new personality inventory or skill model. The personal hunger series is public snapshot data, not a private dossier projection. No inference of reciprocity from directed relationship values.

## Next increments

1. Stable: practical device acceptance remains the priority. Do not equate fixture tests with a live Safari run.
2. Living Minds: reuse authorized evidence to surface goals, actual skill gains and personality data only when the corresponding projections are verified; present decision sources, action and outcome separately. No reconstructed inner monologues.
3. Research handoff: selected event/time window -> explicit research note using existing research store. Plan a permission-filtered, bounded projection; include world/version/time range, evidence IDs, and distinguish observation from hypothesis. No auto-patching or new database.
4. Living Community: connect directed relationship data, obligations, employment and goods flow when those domains are mature; then add map overlays with bounded rendering.
