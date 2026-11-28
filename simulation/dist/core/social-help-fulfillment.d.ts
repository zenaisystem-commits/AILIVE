import type { Change, DomainEvent, EngineTask, HelpRequest, WorldState } from './types.js';
export declare const HELP_EVENTS: Set<string>;
export declare function prepareHelpAutonomyEnable(s: WorldState): Change;
/** E2 is independent of host-attested action memory. It never backfills earlier fulfillments. */
export declare function prepareHelpExperienceEnable(s: WorldState): Change;
export declare function requestForHelp(s: WorldState, requestId: string): HelpRequest | null;
/** Injected by the host immediately after the accepted commitment within the same _commit. */
export declare function prepareHelpSchedule(s: WorldState, requestId: string): Change;
/** A scheduled commitment holds the NPC's voluntary agenda close to the appointment. */
export declare function imminentHelp(s: WorldState, personId: string, at: number): HelpRequest | null;
/** Computed before consuming the exact scheduler task, not from an actor-supplied claim. */
export declare function expectedHelpEvidence(s: WorldState, t: EngineTask): WorldState['scheduler']['pendingHelpEvidence'] | null;
export declare function fulfillmentChange(s: WorldState, proof: NonNullable<WorldState['scheduler']['pendingHelpEvidence']>): Change;
export declare function validateHelpEvent(s: WorldState, e: DomainEvent): void;
export declare function applyHelpEvent(s: WorldState, e: DomainEvent): void;
export declare function validateHelpState(s: WorldState): void;
