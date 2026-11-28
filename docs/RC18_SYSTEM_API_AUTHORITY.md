# RC18 — System & API Authority

## Scope
One existing simulation, journal and public start (`Starten.command`). No new domain rules, dependencies or startup paths. `http-authority.mjs` owns admission only and cannot execute commands. The server applies the result before routing. The old repeated Bearer check is removed. Canonical host, origin-form target, method, credential and observation mode are checked. Non-canonical paths (including encoded path names, dot segments, backslashes, fragments and absolute URLs) are rejected; normal query parameters remain supported. JSON request bodies must be objects. Unknown asset names fail closed. No URL-controlled destination or new public API. The web gateway rejects identical operator/bridge credentials and bridge secrets shorter than 32 characters; its four public endpoint allowlist remains unchanged.

## Authority matrix
| Identity | Scope |
|---|---|
| Anonymous loopback | Existing public state/clock/health/events/visitors/scenarios/AI status/city survey and terrain previews; allowlisted static assets |
| Observation mind credential | GET perceive, opportunities, recall, claims; POST heartbeat, intent, record (all `/api/cognition/...`); no arbitrary commands |
| Operator, observation mode | Existing authenticated read models; no HTTP mutations |
| Operator, explicit non-observation host | Existing validated operator commands (research/test and trusted legacy in-process launcher configurations); not the regular Studio observation mode |
| Hosted bridge | Separate credential; GET state/clock/health/events only; never forwards the operator credential |
| System host | Canonical simulation schedule, privileged operations through existing WorldStore validators |

## Direct system calls reviewed in server.mjs
- `gardenControl` (`GARDEN_ARCHIVE`), `lifeControl` (`LIFE_ARCHIVE`), `contactControl` (`ARCHIVE_CONTACTS`), `communityControl` (`COMMUNITY_ARCHIVE`): minute scheduler, existing thresholds and pending evidence guards.
- `visitorControl`, `residencyProspectControl`: only after due checks; `reviewRoomOffer`: canonical due decision, then layout refresh.
- `cognitionControl` (`COGNITION_SPEAK`): existing protected non-observation operator route; intent/record use the existing cognition bridge. `openLife`: validated non-observation operator route. No generic system command is accepted from HTTP.
- Other system/actor operations remain in the existing scoped ports or trusted internal factory. This is not a JS/OS sandbox. `app.world` and direct in-process research helpers remain trusted, not public API. Older movement port purpose restrictions still need review.

## Evidence
- 38/38 targeted Node tests: HTTP access, actual observation host no unauthorized journal changes, operator test mode, cognition, founder authority, architecture, hosted bridge, crash/restart. `RC18_API_TESTS.txt`. First gateway test attempt was cancelled due to a pre-existing fixture issue (excluded docs required by the project contract; child cleanup could wait on an already-exited child). Fixed fixture and reran without relaxing production checks.
- Additional architecture test rejects widening or deleting HTTP admission ownership. See `RC18_ARCHITECTURE_TESTS.txt` (overlaps prior tests).
- RC18 isolated 240 minutes seed 17: `RC18_OFFLINE_4H.json`. RC17 report and RC18 report match exactly after ignoring `wallSeconds`: 17 samples, 1737 events, state hash `84e4ec1f1733812ea8456905f3adc555d7df3e0645b2b728cea53f8c2b5b9502`, verified cold reopen. No fresh long-run claim.
- 155 unchanged compiled-runtime fingerprints; 0 runtime import cycles; packer tests 3/3. No new TS build required by host-only change; pinned TS 5.9.3 verification still outstanding.

## Next
Architecture Freeze candidate: verify remaining movement-purpose restrictions, trusted in-process research and legacy configurations; record authoritative extension points, remove genuinely redundant mechanisms without breaking journal replay; then full suite, pinned compiler, 48h free run, longer civic-green/workshop evidence and native/Live-LLM acceptance. Do not equate static gate success or a 4h run with full acceptance.
