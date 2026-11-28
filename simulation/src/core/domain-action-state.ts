/** Canonical domain action state; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import type {ActionExecutionV1} from './capabilities.js';
export function activeExecutions(s:DomainStateV2):ActionExecutionV1[] {
  const a=s.actions;if(!a)return [];
  return a.schemaVersion===2||a.schemaVersion===3?Object.values(a.active):Object.values(a.executions).filter(e=>e.status==='RUNNING');
}

export function runningAction(s:DomainStateV2,actorId:string){
  return activeExecutions(s).find(e=>e.actorId===actorId);
}
