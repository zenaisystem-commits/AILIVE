import type { Change, DomainEvent, WorldState } from './types.js';
export interface ConfirmedSocialActV1 {
    contractVersion: 1;
    kind: 'HELP_GIVEN';
    performerId: string;
    recipientId: string;
    locationId: string;
    observation: 'HOST_CONFIRMED_IN_PERSON';
    underlyingEvidenceEventId: null;
}
export declare const SOCIAL_ACTION_EVENTS: Set<string>;
/** Opt-in is a committed event. Older worlds never acquire this field by default. */
export declare function prepareSocialActionEnable(state: WorldState): Change;
/** A separate committed opt-in prevents altering historical hashes for pre-02c HELP_GIVEN events.
 * No retroactive memory creation: only acts confirmed after this event are projected. */
export declare function prepareSocialExperienceEnable(state: WorldState): Change;
/** Deliberately restricted to direct trusted-host attestation in V1.
 * Future source-event references require separate cross-event verification. */
export declare function prepareSocialAct(state: WorldState, request: ConfirmedSocialActV1): Change;
export declare function validateSocialActionEvent(state: WorldState, event: DomainEvent): void;
export declare function applySocialActionEvent(state: WorldState, event: DomainEvent): void;
export declare function validateSocialActionState(state: WorldState): void;
