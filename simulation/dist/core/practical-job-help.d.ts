import type { AgentRuntime, Change, DomainEvent, EngineTask, WorldState } from './types.js';
export declare const PRACTICAL_HELP_EVENTS: Set<string>;
export declare const PRACTICAL_HELP_MINUTES = 5;
export declare const PRACTICAL_HELP_CREDIT = 4;
export declare const PRACTICAL_HELP_ENERGY_COST = 2;
export type PracticalHelpOffer = {
    contractVersion: 1;
    model: 'CoLocatedJobHelpV1';
    stepTaskId: number;
    finishTaskId: number;
    ownerId: string;
    helperId: string;
    goalId: string;
    jobId: string;
    locationId: string;
    jobStartedAt: number;
    startedAt: number;
    endsAt: number;
};
export type PracticalHelpSession = PracticalHelpOffer & {
    status: 'ACTIVE' | 'COMPLETED' | 'INTERRUPTED';
    sourceStepEventId: string;
    startedEventId: string;
    resolvedEventId?: string;
    creditedMinutes?: number;
};
export type PracticalFinishProof = {
    contractVersion: 1;
    finishTaskId: number;
    at: number;
    goalId: string;
    helperId: string;
    ownerId: string;
    completed: boolean;
    reason: 'COLOCATED_AND_WORKING' | 'INTERRUPTED';
    startedEventId: string;
};
export declare function preparePracticalHelpEnable(s: WorldState): Change;
/** Read only: only co-located NPCs with a social tie, sufficient energy and a
 * genuinely running goal can volunteer. No automatic teleport or implicit consent. */
export declare function planPracticalHelp(s: WorldState, agent: AgentRuntime, at: number, stepTaskId: number): Omit<PracticalHelpOffer, 'finishTaskId'> | null;
export declare function activePracticalHelp(s: WorldState, id: string, at: number): PracticalHelpSession | null;
export declare function startPracticalHelpChange(s: WorldState, offer: PracticalHelpOffer): Change;
export declare function expectedPracticalFinish(s: WorldState, task: EngineTask): PracticalFinishProof | null;
export declare function resolvePracticalHelpChange(s: WorldState, proof: PracticalFinishProof): Change;
export declare function validatePracticalHelpEvent(s: WorldState, e: DomainEvent): void;
export declare function applyPracticalHelpEvent(s: WorldState, e: DomainEvent): void;
export declare function validatePracticalHelpState(s: WorldState): void;
