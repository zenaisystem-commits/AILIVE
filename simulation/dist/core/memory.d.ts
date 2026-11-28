import type { DomainEvent, WorldState } from './types.js';
import type { Memory, Provenance } from './intelligence-types.js';
export declare function addMemory(state: WorldState, m: Memory): void;
export declare function memoryFromEvent(state: WorldState, e: DomainEvent, ownerId: string, summary: string, entities: string[], source?: Provenance, importance?: number, emotionalImpact?: number, kind?: Memory['kind'], topic?: string): Memory;
/** The caller's identity must be bound by a trusted host; global private events are never searched. */
export declare function retrieveMemories(state: WorldState, ownerId: string, query?: string, options?: {
    subjectId?: string;
    limit?: number;
    includeUnconfirmed?: boolean;
    includeSocialAction?: boolean;
}): {
    memory: Memory;
    score: number;
}[];
/** Bounded once per local day. Source episodes remain intact; summaries never become world facts. */
export declare function consolidateMemory(state: WorldState, ownerId: string, day: string, event: DomainEvent): void;
/** Generated biography is always a claim. Even compatible wording requires explicit confirmation. */
export declare function biographyClaim(state: WorldState, event: DomainEvent, ownerId: string, text: string): Memory;
