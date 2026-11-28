/** Least-privilege, read-detached governance boundary.
 * The governing dispatcher gets a purpose-built port, NEVER the raw WorldStore.
 * The WorldStore is still the final authority for event creation and replay.
 * This is NOT an OS/JS sandbox; only the authorized caller may possess `world`.
 */
import {readFileSync} from 'node:fs';
import {assertScopedOperation} from './capability-scope.mjs';
export {assertScopedOperation} from './capability-scope.mjs';

const POLICY=JSON.parse(readFileSync(new URL('../../architecture/policies/scoped-authority.json',import.meta.url),'utf8'));
const EXPECTED=Object.freeze({
 jurisdictionId:'community-governance',
 readMethods:['frame','governanceState','livelihoodState','constructionState'],
 actorReadMethods:['personality'],
 actorCommands:['GOVERNANCE_VOTE'],
 controlCommands:['GOVERNANCE_OPEN_ELECTION','GOVERNANCE_CLOSE_ELECTION'],
 actorScope:'CURRENT_ELECTORATE'
});
const EXACT=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const denied=(reason)=>{throw Object.assign(new Error(reason),{code:reason});};

export function validateScopedAuthorityPolicy(policy=POLICY){
 const p=policy?.ports?.governance;
 if(policy?.schemaVersion!==1||!p||Object.keys(policy.ports).length!==1||
   policy.security?.unknownMethods!=='DENY'||policy.security?.crossJurisdiction!=='DENY'||
   policy.security?.unknownCommands!=='DENY'||policy.security?.actorSpoofing!=='DENY'||
   policy.security?.canonicalValidation!=='REQUIRED'||
   Object.keys(p).length!==Object.keys(EXPECTED).length||
   Object.keys(EXPECTED).some(key=>Array.isArray(EXPECTED[key])?
     !EXACT(p[key],EXPECTED[key]):p[key]!==EXPECTED[key]))
  denied('SCOPE_POLICY_INVALID');
 return p;
}

const copy=(value)=>value==null?value:structuredClone(value);
const validId=(id)=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(id);
const exact=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
 Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const validCommand=(value,kind)=>exact(value,['expectedVersion','idempotencyKey','action'])&&
 Number.isSafeInteger(value.expectedVersion)&&value.expectedVersion>=0&&
 typeof value.idempotencyKey==='string'&&value.idempotencyKey.length>0&&
 value.idempotencyKey.length<=128&&
 exact(value.action,kind==='actor'?['type','actorId','candidateId']:['type']);

/** The only exposed capabilities are those explicitly granted to governance.
 * Every actor call is checked against the *current* electorate; no cached mandate.
 */
export function createGovernancePort(world,policy=POLICY){
 const rights=validateScopedAuthorityPolicy(policy);
 if(!world||typeof world.frame!=='function'||typeof world.npc!=='function'||
   typeof world.governanceControl!=='function'||rights.actorScope!=='CURRENT_ELECTORATE')
  throw new TypeError('SCOPE_WORLD_INVALID');
 const scope=operation=>assertScopedOperation({jurisdictionId:rights.jurisdictionId,
   categories:['GOVERNANCE'],operations:[...rights.actorCommands,...rights.controlCommands]},
   {jurisdictionId:rights.jurisdictionId,category:'GOVERNANCE',operation});
 const actor=(personId)=>{
  if(!validId(personId))denied('SCOPE_ACTOR_DENIED');
  const g=world.governanceState();
  if(!g?.election?.electorate?.includes(personId))denied('SCOPE_ACTOR_DENIED');
  const actual=world.npc(personId);
  return Object.freeze({
   personality:()=>copy(actual.personality()),
   submit:(command)=>{
    if(!validCommand(command,'actor'))denied('SCOPE_COMMAND_INVALID');
    scope(command.action.type);
    // The elector and candidate must still be eligible at submit time.
    // A handle created earlier never freezes its initial permissions.
    const current=world.governanceState()?.election;
    if(!current||current.openedAt!==g.election.openedAt)
     denied('SCOPE_JURISDICTION_DENIED');
    if(command.action.actorId!==personId||!current.electorate?.includes(personId)||
       !current.electorate?.includes(command.action.candidateId))
     denied('SCOPE_ACTOR_DENIED');
    return actual.submit(copy(command));
   }
  });
 };
 const port={};
 for(const method of rights.readMethods){
  if(typeof world[method]!=='function')throw new TypeError('SCOPE_WORLD_INVALID');
  Object.defineProperty(port,method,{enumerable:true,value:()=>copy(world[method]())});
 }
 Object.defineProperty(port,'npc',{enumerable:true,value:actor});
 Object.defineProperty(port,'governanceControl',{enumerable:true,value:(command)=>{
  if(!validCommand(command,'control'))denied('SCOPE_COMMAND_INVALID');
  scope(command.action.type);
  // WorldStore decides whether opening/closing is actually due.
  return world.governanceControl(copy(command));
 }});
 return Object.freeze(port);
}
