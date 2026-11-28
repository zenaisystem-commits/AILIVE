# DEV70d22 – First Home: Studio test handoff

Feature-Freeze: no changes to simulation, mind, dashboard or persistence. The existing privacy-filtered CLI report is now available through Studio > Werkzeuge > Berichte > Testbericht zum Teilen erstellen. Uses the same fixed CLI action and operation lock. The file path is displayed in the local activity log. No automatic upload. Exit 2 means a report was generated with incomplete observations, not a successfully verified world or an export failure. Exit 1 remains failure. The CLI is unchanged.

## Verification

Node 22.16.0, Linux. Fresh extracted DEV70d21 source; tests ran in isolated directories. 18/18 Node tests across alpha-first-start, alpha-share-report, studio/menu-server and studio/recovery-center. Real studio integration in a project path containing spaces: offline world with six residents, rejection of share export while running, clean stop, closed report matching observed sample count, partial fixture yields exit 2 and no residual lock, original SQLite bytes unchanged by partial export, backup/recovery and restart. Existing browser integration was not rerun; syntax checks passed. Seven static gates passed (411 production files; 129 TypeScript modules matched fingerprint). No new dependencies, no world migration.

The prior 24-hour Alpha Home proof in DEV70d19 remains historical evidence, not a new long run. Real macOS startup and browser interaction on the user's device remain unverified. No stable release claim. Further changes should be based on practical user-run evidence or reproducible release blockers.
