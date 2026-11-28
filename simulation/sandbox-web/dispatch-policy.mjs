/** Auditable, side-effect-free activation gates for existing decision loops.
 * This does not decide what residents want, grant rights, open a new world,
 * or create a parallel scheduler. Only the canonical host executes actions.
 */
import {readFileSync} from 'node:fs';
const POLICY=JSON.parse(readFileSync(new URL('../../architecture/policies/activation.json',import.meta.url),'utf8'));
const CANONICAL_GATES=Object.freeze({
  governance:'PERSISTED_GOVERNANCE',
  settlement:'AUTO_DEVELOPMENT_WITH_ARBITRATION',
  goalPilot:'OPT_IN_GOAL_PILOT',
  residency:'AUTO_DEVELOPMENT_ACTIVE_LAYOUT',
  catchment:'AUTO_DEVELOPMENT_ACTIVE_LAYOUT',
  needDecisions:'OPT_IN_NEEDS_ACTIVE_LAYOUT'
});
const PREDICATES=Object.freeze({
  PERSISTED_GOVERNANCE:x=>x.governed,
  AUTO_DEVELOPMENT_WITH_ARBITRATION:x=>x.autoDevelopment&&(x.governed||!x.mindActive||x.mindResidentOnly===true),
  OPT_IN_GOAL_PILOT:x=>x.goalPilotCount>0,
  AUTO_DEVELOPMENT_ACTIVE_LAYOUT:x=>x.autoDevelopment&&x.activeLayout,
  OPT_IN_NEEDS_ACTIVE_LAYOUT:x=>x.enableNeedDecisions&&x.activeLayout
});

export function validateDispatchActivationPolicy(policy=POLICY){
  if(policy?.schemaVersion!==1||!policy?.gates||typeof policy.gates!=='object'||
    !policy.compatibility||policy.compatibility.authority!=='READ_ONLY_GATES_NOT_PERMISSIONS')
    throw new Error('INVALID_DISPATCH_ACTIVATION_POLICY');
  const required=Object.keys(CANONICAL_GATES);
  if(Object.keys(policy.gates).length!==required.length||
    required.some(key=>policy.gates[key]!==CANONICAL_GATES[key]||!Object.hasOwn(PREDICATES,policy.gates[key])))
    throw new Error('UNKNOWN_OR_MISSING_DISPATCH_GATE');
  return true;
}

/** Fail closed on unknown gate configuration and nonsensical input.
 * Return a fresh frozen snapshot: never mutate a world or modify flags.
 */
export function resolveDispatchGates(context,policy=POLICY){
  validateDispatchActivationPolicy(policy);
  if(!context||['governed','autoDevelopment','mindActive','activeLayout','enableNeedDecisions']
    .some(key=>typeof context[key]!=='boolean')||
    (context.mindResidentOnly!==undefined&&typeof context.mindResidentOnly!=='boolean')||
    !Number.isSafeInteger(context.goalPilotCount)||context.goalPilotCount<0)
    throw new TypeError('INVALID_DISPATCH_CONTEXT');
  return Object.freeze(Object.fromEntries(Object.entries(policy.gates)
    .map(([name,predicate])=>[name,!!PREDICATES[predicate](context)])));
}
