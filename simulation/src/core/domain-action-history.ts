/** Canonical domain action history; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import type {ActionExecutionV1} from './capabilities.js';
/** Private projection view, not the full audit archive. */
export function recentActionExecutions(s:DomainStateV2):ActionExecutionV1[] {
  const a=s.actions;return !a?[]:a.schemaVersion===2||a.schemaVersion===3?[...a.recent,...Object.values(a.active)]:Object.values(a.executions);
}
