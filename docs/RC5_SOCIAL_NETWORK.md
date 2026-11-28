# Alpha 0.1 RC5 — First Home · Social Network

Presentation-only follow-up to RC4. The local authorized resident dossier now contains a focal, interactive relationship network; the existing Social tab offers direct navigation. No new state, endpoint, dependency, AI call, or write. The public view displays only the access explanation; it never receives the private network through this UI.

## Semantics and scope

- Perspective is directed from the selected resident to another resident. Known edges have both familiarity (0–100) and inclination (−100 to +100), validated against the existing domain. Unknown edges are dashed and never represented by invented zero scores. The number of encounters counts completed contacts according to `simulation/src/core/domain-contacts.ts`, not invites or inferred proximity. A declined contact can produce a known negative edge with zero completed encounters.
- Contact history is limited to the already delivered 12-contact dossier excerpt; invitations, declines, expiry, interruptions and completion remain distinct. Partner selection shows the evidence for that partner; opening the partner dossier clears the original perspective and requires its own authorized load. The graph shows at most six other residents per page. Accessible list alternative. No claims about mutual friendship, shared work, trust, teaching, or a full social history.
- Existing dossier request identity, selected actor, world identity, token and public-mode guards remain in force. Clearing the dossier removes the private network DOM, including on world rewind, resident or token change and public downgrade. No new persistent browser storage. The existing manual snapshot timestamp remains authoritative.
- Chromium tests use captured real Alpha API data; the initial snapshot has no known edges. Unit fixtures test signed values and unknown, invited and declined contacts. Not a real-time browser-to-server integration or evidence of actual long-term relationship development.

## Next

Practical device acceptance remains open. Research handoff should reuse the existing research store, with explicit provenance. Future collaboration and learning links require separately verified evidence (shared project participation is not friendship). No new engine features before Stable. RC1 48-hour proof inherited, not repeated; live LLM/macOS/Safari and long-term weekly run remain open.
