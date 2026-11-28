export { recordWorldObjectCompletion } from './domain-object-completion.js';
import type { Change } from './types.js';
import type { ActionPackV1 } from './capabilities.js';
import type { DomainEventV2, DomainStateV2, WorldContext } from './domain-v2.js';
export interface WorldObjectV1 {
    id: string;
    kind: 'HOME' | 'WORK' | 'SOCIAL';
    contextId: string;
    actionId: string;
    targetId?: string;
    appeal: number;
    tags?: string[];
}
export interface WorldInteractionConfigV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    enabled: true;
    intervalMinutes: number;
    cooldownMinutes: number;
    minUtility: number;
    objects: WorldObjectV1[];
}
/** Opt-in V2 leaves every V1 archived decision and event unchanged. */
export interface WorldInteractionConfigV2 extends Omit<WorldInteractionConfigV1, 'ruleVersion'> {
    ruleVersion: 2;
}
/** V3 adds character-specific preferences and bounded habituation. */
export interface WorldInteractionConfigV3 extends Omit<WorldInteractionConfigV2, 'ruleVersion'> {
    ruleVersion: 3;
    habitWindowMinutes: number;
    habitPenalty: number;
}
export type WorldInteractionConfig = WorldInteractionConfigV1 | WorldInteractionConfigV2 | WorldInteractionConfigV3;
export interface WorldInteractionOptionV1 {
    objectId: string;
    kind: WorldObjectV1['kind'];
    actionId: string;
    targetId: string | null;
    available: boolean;
    reason: string | null;
    needBenefit: number;
    durationCost: number;
    repeatCost: number;
    appeal: number;
    utility: number | null;
    /** Only emitted under V3: auditable personality and own-experience contributions. */
    traitAffinity?: number;
    memoryAdjustment?: number;
    habituationCost?: number;
}
export interface WorldInteractionTraceV1 {
    actorId: string;
    at: number;
    contextId: string;
    phase: 'FREE' | 'WORK' | 'REST' | null;
    choice: 'ACTION' | 'STAY' | 'UNAVAILABLE';
    objectId: string | null;
    options: WorldInteractionOptionV1[];
}
export interface WorldInteractionStateV1 {
    schemaVersion: 1;
    config: WorldInteractionConfig;
    lastChoices: Record<string, WorldInteractionTraceV1>;
    lastAttempts: Record<string, Record<string, number>>;
    recentCompletions?: Record<string, {
        objectId: string;
        actionId: string;
        at: number;
    }[]>;
}
export declare function validateWorldInteractionConfig(c: unknown, contexts: WorldContext[], pack?: ActionPackV1): asserts c is WorldInteractionConfig;
export declare function initialWorldInteractions(config: WorldInteractionConfig): WorldInteractionStateV1;
/** This is an environmental offer, NOT an authorization to act. */
export declare function objectOffersAction(s: DomainStateV2, actorId: string, actionId: string, targetId: string | null): boolean;
export declare function evaluateWorldInteractions(s: DomainStateV2, actorId: string, startDelayMinutes?: number): WorldInteractionTraceV1;
export declare function ownWorldInteraction(s: DomainStateV2, actorId: string): WorldInteractionTraceV1 | null;
export declare function nextWorldInteractionChange(s: DomainStateV2, task: {
    id: number;
    at: number;
    personId: string;
}): Change;
export declare function applyWorldInteractionChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function validateWorldInteractionState(s: DomainStateV2, configurationAlreadyChecked?: boolean): void;
