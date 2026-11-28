import type { Change, DomainEvent, WorldState } from './types.js';
import type { IntelligenceConfig, IntelligenceState } from './intelligence-types.js';
export declare const INTELLIGENCE_EVENTS: Set<string>;
export declare function ensure(ok: unknown, message: string): asserts ok;
export declare function validateIntelligenceConfig(state: WorldState, c: IntelligenceConfig): void;
export declare function prepareIntelligenceEnable(state: WorldState, config: IntelligenceConfig): Change;
export declare function initialIntelligence(state: WorldState, config: IntelligenceConfig, event: DomainEvent): IntelligenceState;
export type InteractionKind = 'CONVERSATION' | 'SUPPORT' | 'CONFLICT' | 'PROMISE_BROKEN' | 'MEETING';
export declare function prepareInteraction(state: WorldState, actorId: string, partnerId: string, kind: InteractionKind): Change;
/** All extensions are derived from their committed cause; replay never calls providers or a clock. */
export declare function applyIntelligenceEvent(state: WorldState, e: DomainEvent, before?: WorldState): void;
export declare function validateIntelligenceEvent(state: WorldState, e: DomainEvent): void;
export declare function validateIntelligenceState(state: WorldState): void;
export declare function relationshipView(state: WorldState, fromId: string, toId: string): {
    types: string[];
    respect: number;
    attraction: number;
    tension: number;
    reciprocity: number;
    trust: number;
    affinity: number;
    familiarity: number;
};
