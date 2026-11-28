# RC20 QA8 — Return and order recovery (Freeze OPEN)

## Reproduced defects
- An overdue or worn borrowed tool could not be returned when its owner carried three other objects. The maintenance dispatcher skipped the contract even if the owner could legally store an item in the household cabinet.
- An aborted (or ready) service with insufficient receiving capacity selected only the first apparently unlocked item. A canonical storage rejection could prevent it from considering other objects.

Both new tests fail on the QA7 policy and pass on the corrected policy (see `RC20_QA8_evidence/before.txt` and `after.txt`). The new shared `makeReturnSpace` helper uses the existing storage action and skips active loan/service locks. No changes to ownership, fees, repayment, the journal schema, domain rules, ports or dependencies. The owner is still subject to the existing eligibility filter, cabinet access and canonical storage rules. No forced transfer, artificial cancellation, or universal return-liveness guarantee.

## Evidence and limits
- The two defect fixtures use the real P07 domain prepare/apply/validation functions and maintenance port, with controlled actor positions; not full autonomous route or SQLite tests. The second injects a canonical `PROPERTY_RESERVED` rejection at the storage boundary to exercise the retry, rather than setting up an actual competing reservation. It confirms the service refund occurs only after actual return. The first confirms the exact loaned item returns with unchanged household balance.
- A new real SQLite household-order regression verifies delayed delivery, cancellation, full restoration of cash/market escrow, no depot addition, exact duplicate cancellation, rejection of a stale versioned delivery, successful subsequent apple delivery, and two cold reopens. It does not imply arbitrary unversioned privileged requests are safe. No household production changes were necessary.
- All 100 targeted tests pass (eight files covering maintenance, work ports, maintenance foresight, household procurement, market renewal, retail employment, task recovery and adaptive supply). Both new regression files are explicitly included in the existing quick/full runner through one combined group. This group increases the regular plan size by one; it does not add a user start path.
- Architecture: 441 production source files, 32 permitted edges, zero cycles or boundary violations. Runtime fingerprints 155/155; packer unit tests 3/3.

## Remaining gates
Full current suite, 48h current offline run, complex movement permissions, additional stale leases and goal/intent lifecycles, remaining procurement domains, competing construction/civic/market jobs, dedicated green-space/workshop/admission long runs, pinned TypeScript 5.9.3, native device and live-provider acceptance. This release is not a freeze or a claim that every cancellation path has been verified. No live-world databases bundled or modified.

## Independent QA8 offline run
480/2880 minutes, 33/33 identical samples, both cold-reopen checkpoint proofs identical to QA7, 3590 journal events. No external AI or manual actor commands. Report remains PARTIAL. The TypeScript build with available 5.8.3 passes and the distributed JS fingerprint remains unchanged. Pinned 5.9.3 not verified.
