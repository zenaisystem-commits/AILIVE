/** Canonical domain object completion; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
/** Terminal OBJECT_ACTION only, populated by the trusted, verified action reducer. */
export declare function recordWorldObjectCompletion(s: DomainStateV2, e: {
    id: string;
    actorId: string;
    actionId: string;
    contextId: string;
    targetId: string | null;
    status: string;
}): void;
