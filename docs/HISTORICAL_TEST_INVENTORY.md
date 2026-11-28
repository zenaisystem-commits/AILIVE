# Inventar der historischen SDK-Tests (Stand 17.11.2026)

Quelle: `AI_Living_World(1).zip`, darin `simulation/tests/`. **77 historische Testdateien** insgesamt.

- **Übernommen und automatisch im aktuellen `npm run check` ausgeführt:** 3 Testdateien / 24 Einzeltests für Memory, Relationships und Planning.
- **Nicht übernommen / noch nicht gegen den aktuellen Stand geprüft:** 74 Dateien. Ihre Namen werden hier zur späteren Auswahl dokumentiert.
- Keine alten Weltstarts oder Studio-Anwendungen wurden ins aktive Projekt übernommen. Historische Test-Fixtures können eigene temporäre Welten für isolierte Unit-Tests erzeugen; das ist **kein zusätzlicher produktiver Spielstand**.

| Testdatei | Status |
|---|---|
| `action-ledger-v2.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `action-ledger-v3.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `app-service.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `appraisal.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `audit-prototype-and-execution-ids.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `bootstrap.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `canonical-compatibility.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `capabilities.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `contact-lifecycle.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-adaptive-work.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-balance-monitor.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-contact-attention.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-contact-boundaries.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-contact-long-run.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-context.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-copy-on-write-replay.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-daily-routine.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-decision.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-history-lifecycle-v4.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-incremental-validation.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-individuality-beta.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-individuality-phase1.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-individuality-phase2.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-integrated-world-qa.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-long-run.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-memory.test.mjs` | In `test:regression` integriert ✅ |
| `domain-multistep.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-planning.test.mjs` | In `test:regression` integriert ✅ |
| `domain-priorities.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-promise-trust.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-readonly-projections.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-relationships.test.mjs` | In `test:regression` integriert ✅ |
| `domain-rest-recovery.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-review-hardening.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-commitments.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-contacts.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-decisions.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-initiative.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-meetings-v7-appraisal.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-meetings-v7-execution.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-meetings-v7.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-multiseed.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-offers.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-planning.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-social-visits.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-temporal-consistency.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-work-fairness.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-work-routine.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `domain-world-interactions.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `encounters.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `engine.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `initial-needs-v2.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `intelligence.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `learning.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `light-presence.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `living-society.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `llm-integration.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `llm-router.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `observed-presence.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `offline.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `optimizations-v10-cache.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `p051.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `personality.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `portable-memory.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `portable-personality.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `scheduler-canonical-cache.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `scheduler.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `sdk.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `social-graph.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `social-network.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `social-origins.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `social.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `stabilization.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `test-runner.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `v7-longrun-qa.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `verified-checkpoints.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
| `version-contracts.test.mjs` | Inventarisiert, noch nicht einzeln geprüft |
