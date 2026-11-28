/** A2-02g: developer-local replay audit of *real* scheduler contact choice points.
 * Never changes the production policy, persisted state, memory, or public API.
 * Every candidate set is collected from the exact pre-step state and the step's
 * post-decision agent, just as communication.ts plans the committed action.
 */
import type { DomainEvent, WorldState } from './types.js';
export declare const CONTACT_OPPORTUNITY_AUDIT_VERSION: 1;
export interface ContactOpportunityChoice {
    stepEventId: string;
    at: number;
    senderId: string;
    reason: string;
    candidateCount: number;
    committedRecipientId: string | null;
    baselineId: string | null;
    existingLearningId: string | null;
    directHelpId: string | null;
    counterfactualLearningChanges: boolean;
    counterfactualHelpChanges: boolean;
    candidateScores: {
        counterpartId: string;
        reason: string;
        base: number;
        existingLearning: number;
        verifiedHelp: number;
        total: number;
        rootIds: string[];
    }[];
}
export interface ContactOpportunityAudit {
    model: 'ContactOpportunityAuditV1';
    schemaVersion: 1;
    scope: 'TRUSTED_DEVELOPER_LOCAL';
    readOnly: true;
    policyActivated: boolean;
    worldId: string;
    version: number;
    simMinute: number;
    steps: number;
    npcSteps: number;
    scheduledInitials: number;
    eligibleCounts: Record<string, number>;
    eligibilityStatus: Record<string, number>;
    realChoices: number;
    competingDecisions: number;
    learningWouldChange: number;
    helpWouldChange: number;
    evidenceBackedCompetingDecisions: number;
    examples: ContactOpportunityChoice[];
    totalExamples: number;
    parityVerified: true;
    notes: string[];
}
/** Run on a *complete, trusted* archive. The caller should also validate store integrity.
 * Fail closed on an event / pre-state mismatch, or divergence from committed MessageScheduled.
 */
export declare function auditContactOpportunities(events: readonly DomainEvent[], expected: WorldState, { maxExamples }?: {
    maxExamples?: number | undefined;
}): ContactOpportunityAudit;
