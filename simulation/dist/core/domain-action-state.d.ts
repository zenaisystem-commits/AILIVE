/** Canonical domain action state; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { ActionExecutionV1 } from './capabilities.js';
export declare function activeExecutions(s: DomainStateV2): ActionExecutionV1[];
export declare function runningAction(s: DomainStateV2, actorId: string): ActionExecutionV1 | undefined;
