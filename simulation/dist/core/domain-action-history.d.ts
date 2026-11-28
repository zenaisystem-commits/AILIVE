/** Canonical domain action history; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { ActionExecutionV1 } from './capabilities.js';
/** Private projection view, not the full audit archive. */
export declare function recentActionExecutions(s: DomainStateV2): ActionExecutionV1[];
