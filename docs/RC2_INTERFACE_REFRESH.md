# Alpha 0.1 RC2 — First Home · Interface Refresh

Status: local offline release candidate. Same simulation engine, state formats, rules and renderer as RC1. The earlier 48-hour verification is inherited, not repeated. No automatic migration or reset. V2 research remains opt-in. The optional React preview is not the active Studio and was not modified.

## User interface

- Studio: current First Home landing page, direct navigation to world, evaluations, research, safety, saves and reports. Existing routes, confirmation dialogs and operating lock stay in place.
- World: current Alpha 0.1 label instead of the obsolete Dev label; new default household tab uses existing `/api/state` data. Separate kitchen bread/apples, produce inventory, depot, cargo, source and tank; balance, reserved funds, earned income, available commissions, current worker and confirmed minutes; order due time (earliest, including known delay) and crop progress. Unknown values stay unknown, zero stays zero. No additional write endpoints or permissions. Connection loss explicitly marks the last household values stale.
- Visual design: existing dark natural palette, amber highlights, clearer resident cards, improved inspector hierarchy, locally available fonts instead of network font downloads, responsive header and mobile single overlay dock. Reset layout button restores geometry and the household tab without changing the world. Journal, history, stats, operations and specialist tools retained. The renderer and art assets are untouched.

## Tests performed

- 10/10 Node dashboard semantics and clock tests (including two new household projection tests).
- 11/11 Node Studio server and share-report tests (including real isolated Studio operation). The landing-page text assertion was updated to reflect the new wording. No security assertions removed.
- Chromium Studio offline DOM test passed (navigation, settings, recovery, desktop/mobile, no JS errors).
- Chromium world offline DOM test passed using a captured real `ALPHA_HOME_V1` response, local source modules and PNG assets. Checks: six residents, data mapping, observer restrictions, selection, tabs, layout reset, 1440/1024/768/390 widths, connection loss, no write requests and no page errors. Test harness uses offline `about:blank`, fixture API origin/public flag and module loading; it is NOT a live HTTP browser integration test. The browser's direct network navigation was blocked by the execution environment. The actual Alpha API snapshot was obtained independently from an isolated Node server. No player save or secrets used.
- 3/3 release packer unit tests; seven architecture/contract/build gates. Source comparison against the RC1 archive confirms all `simulation/`, `mind/`, `memory/`, `render/` files byte-identical. Full package SHA-256 verification performed by release packer.

## Open gates

Actual macOS and Safari/live browser acceptance, Live-LLM, full week and long-term welfare remain open. No new long-run evidence. Public observer screenshot uses a real captured initial Alpha state, not the live player's state; protected resident details remain available only in the authorized local mode. UI may differ on older browsers. Read `START_HIER_ALPHA.txt` and back up your existing world before a version switch.
