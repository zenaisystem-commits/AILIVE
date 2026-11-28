import type { CharacterProfile } from './personality.js';
import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
/** P0.8a: records only first-hand, validated SocialEncountered events. No decisions/traits/expectations use these scores. */
export declare const APPRAISAL_SCHEMA_VERSION: 1;
export declare const APPRAISAL_RULE_VERSION: 1;
export declare const APPRAISAL_HISTORY_LIMIT: 16;
export type EncounterRole = 'INITIATOR' | 'PARTNER';
export interface EncounterAppraisal {
    schemaVersion: 1;
    ruleVersion: 1;
    sourceEventId: string;
    profileSourceEventId: string;
    personId: string;
    counterpartId: string;
    at: number;
    locationId: string;
    needsUpdatedAt: number;
    needsSnapshot: {
        energy: number;
        social: number;
        stress: number;
    };
    role: EncounterRole;
    valence: number;
    terms: {
        contact: number;
        socialNeed: number;
        initiative: number;
        quiet: number;
        stress: number;
        fatigue: number;
        role: number;
    };
}
export interface AppraisalLedger {
    count: number;
    lastValence: number | null;
    recent: EncounterAppraisal[];
}
export interface AppraisalState {
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    byNpc: Record<string, AppraisalLedger>;
}
/** Pure integer evaluation of an observed meeting, using the participant's own needs and static traits.
 *  The social need snapshot is the already-persisted agent state, not a fabricated emotion. */
export declare function evaluateEncounterAppraisal(profile: CharacterProfile, needs: AgentRuntime['needs'], role: EncounterRole): {
    ruleVersion: 1;
    valence: number;
    terms: {
        contact: number;
        socialNeed: number;
        initiative: number;
        quiet: number;
        stress: number;
        fatigue: number;
        role: number;
    };
};
/** Explicit host opt-in; never inferred from imports, old events or character descriptions. */
export declare function prepareAppraisalEnable(state: WorldState): Change;
export declare function initialAppraisalState(state: WorldState, eventId: string): AppraisalState;
/** Called exclusively by the SocialEncountered reducer after the normal encounter provenance checks. */
export declare function recordEncounterAppraisals(state: WorldState, event: DomainEvent): void;
export declare function validateAppraisalState(state: WorldState): void;
/** Deliberately host/developer-only: not part of public cards, NPC views or actor ports. */
export declare function appraisalDebugView(state: WorldState, personId: string): AppraisalLedger;
