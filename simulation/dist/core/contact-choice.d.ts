/** P1.6-A2 observational contact-choice model. Pure, developer-local proof only.
 * The production scheduler/communication policy is NOT wired to this module.
 */
import type { AgentRuntime, WorldState } from './types.js';
import type { Conversation } from './intelligence-types.js';
export type ContactReason = Conversation['reason'];
export type ContactEligibilityStatus = 'NO_INTELLIGENCE' | 'PENDING_DUE' | 'QUIET_OR_BUSY' | 'INITIATIVE_LIMIT' | 'NO_ELIGIBLE_CONTACT' | 'ELIGIBLE';
export interface EligibleContactCandidate {
    counterpartId: string;
    reason: ContactReason;
    memoryIds: string[];
    familiarity: number;
    trust: number;
    sympathy: number;
}
export interface ContactChoiceSnapshot {
    status: ContactEligibilityStatus;
    at: number;
    senderId: string;
    relationCount: number;
    availableRelations: number;
    candidates: EligibleContactCandidate[];
}
export interface ExperienceSignal {
    status: 'ESTABLISHED' | 'UNAVAILABLE';
    source: 'FIRST_HAND_APPRAISAL_LEDGER' | 'NONE';
    effectiveScore: number | null;
    observations: number;
    evidenceIds: string[];
    lastEventId: string | null;
}
export interface ContactChoiceScore {
    counterpartId: string;
    reason: ContactReason;
    memoryIds: string[];
    terms: {
        baseRelation: number;
        experience: number;
        reason: number;
    };
    total: number;
    signal: ExperienceSignal;
}
/** Mirrors communication.ts eligibility before its legacy trust/sympathy ordering.
 * Intended for a read-only audit; parity is checked against committed MessageScheduled.
 */
export declare function collectEligibleContactCandidates(state: WorldState, agent: AgentRuntime, at: number): ContactChoiceSnapshot;
/** Uses only the reducer's validated private first-hand learning ledger, never claims or hearsay. */
export declare function experienceSignal(state: WorldState, ownerId: string, counterpartId: string, at: number): ExperienceSignal;
/** Experimental scoring only: zero reason bonus to isolate the experience term's effect. */
export declare function rankContactCandidates(state: WorldState, ownerId: string, candidates: readonly EligibleContactCandidate[], at: number): ContactChoiceScore[];
