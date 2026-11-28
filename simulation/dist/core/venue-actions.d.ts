import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
/** A small, factual P1.7 action loop. No goal completion or conversational claims. */
export type VenueActionKindV1 = 'DANCE' | 'LISTEN_TO_MUSIC';
export interface VenueActionSessionV1 {
    id: string;
    personId: string;
    locationId: string;
    kind: VenueActionKindV1;
    startedAt: number;
    endsAt: number;
    startTaskId: number;
    finishTaskId: number;
}
export interface VenueActionProofV1 {
    phase: 'START' | 'RESOLVE';
    session: VenueActionSessionV1;
    result?: 'COMPLETED' | 'INTERRUPTED';
    reason?: 'ATTENDED' | 'LEFT' | 'DUTY' | 'CLOSED';
}
export interface VenueActionResultV1 {
    id: string;
    personId: string;
    kind: VenueActionKindV1;
    locationId: string;
    at: number;
    result: 'COMPLETED' | 'INTERRUPTED';
    reason: string;
    sourceEventId: string;
}
export interface VenueActionsStateV1 {
    contractVersion: 1;
    active: Record<string, VenueActionSessionV1>;
    completedCount: number;
    interruptedCount: number;
    recent: VenueActionResultV1[];
}
export declare function initializeVenueActions(): VenueActionsStateV1;
/** Intents are not work schedules; the result only occurs after 30 uninterrupted minutes. */
export declare function proposeVenueAction(state: WorldState, agent: AgentRuntime, at: number, startTaskId: number, finishTaskId: number): VenueActionProofV1 | null;
export declare function resolveVenueAction(state: WorldState, agent: AgentRuntime, at: number, finishTaskId: number): VenueActionProofV1;
export declare function venueActionChange(state: WorldState, proof: VenueActionProofV1): Change;
/** A completed action changes basic needs; it does not award personal-goal progress. */
export declare function applyVenueAction(state: WorldState, event: DomainEvent): void;
export declare function validateVenueActionEvent(state: WorldState, event: DomainEvent): void;
export declare function validateVenueActionsState(state: WorldState): void;
