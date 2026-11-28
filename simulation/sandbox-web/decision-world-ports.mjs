/** Strictly attenuated views for existing autonomous decision branches.
 * The canonical WorldStore remains the only journal writer and final validator.
 * A port does not provide hostile-JS sandboxing; only the trusted server creates
 * one. No policy or config may grant a capability absent from EXPECTED.
 */
import {readFileSync} from 'node:fs';
import {assertScopedOperation} from './capability-scope.mjs';
import {permittedDecisionRead} from './port-read-contract.mjs';

const POLICY=JSON.parse(readFileSync(new URL('../../architecture/policies/decision-port-scopes.json',import.meta.url),'utf8'));
const EXPECTED=Object.freeze({
 settlement:Object.freeze({
  jurisdictionId:'community-development',
  readMethods:['frame','constructionState','governanceState','householdState','communityConsentState',
   'lifeState','careState','propertyState','livelihoodState','citySurveyState','waterState','gardenState',
   'civicGreenState','localMarketState','cottageState','supportedHousingProspects','housingOffers',
   'housingUnits','housingBuildFinance','needsCottage','marketWorkerOnDuty','constructionWorkerBlock',
   'constructionWorkerOnDuty','workshopWorkerOnDuty','marketSellerPresent','assessHousingPosition'],
  actorReadMethods:['personality'],
  actorCommands:['COMMUNITY_POSITION','COMMUNITY_VOTE','COMMUNITY_PROPOSE','COMMUNITY_SEARCH_SUPPLIER','CONSTRUCTION_VOLUNTEER'],
  controlCommands:[],actorScope:'CURRENT_RESIDENTS'
 }),
 procurement:Object.freeze({
  jurisdictionId:'outside-household-food',
  readMethods:['frame','householdState','lifeState','cottageState','localMarketState','careState','waterState','governanceState','founderAuthorityState'],
  actorReadMethods:['personality'],actorCommands:['HOUSEHOLD_ORDER','FOUNDER_MANDATE_SET'],
  controlCommands:['HOUSEHOLD_ARCHIVE','HOUSEHOLD_MARKET_SUPPLY','HOUSEHOLD_DELAY_DELIVERY','HOUSEHOLD_DELIVER'],
  actorScope:'CURRENT_RESIDENTS'
 })
});
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const plain=(v)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v,fields)=>plain(v)&&Object.keys(v).length===fields.length&&fields.every(k=>Object.hasOwn(v,k));
const denied=code=>{throw Object.assign(new Error(code),{code});};
const copy=v=>v==null?v:structuredClone(v);
const validId=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(v);
const validText=(v,max=160)=>typeof v==='string'&&v.length>0&&v.length<=max;
const validVersion=v=>Number.isSafeInteger(v)&&v>=0;

/** Runtime policy is exact-match, never an extensible permission registry. */
export function validateDecisionPortPolicy(policy=POLICY){
 if(policy?.schemaVersion!==1||!plain(policy.ports)||
    Object.keys(policy.ports).length!==Object.keys(EXPECTED).length||
    policy.security?.unknownMethods!=='DENY'||policy.security?.unknownCommands!=='DENY'||
    policy.security?.actorSpoofing!=='DENY'||policy.security?.crossJurisdiction!=='DENY'||
    policy.security?.canonicalValidation!=='REQUIRED'||policy.security?.settingsCannotGrantRights!==true)
  denied('SCOPE_POLICY_INVALID');
 for(const [branch,expected] of Object.entries(EXPECTED)){
  const rights=policy.ports[branch];
  if(!plain(rights)||Object.keys(rights).length!==Object.keys(expected).length||
   Object.entries(expected).some(([key,value])=>Array.isArray(value)?!same(rights[key],value):rights[key]!==value))
   denied('SCOPE_POLICY_INVALID');
 }
 return policy.ports;
}

const PROPOSAL=(action)=>{
 const fields=['type','actorId','proposalId','areaId','summary'];
 if(Object.hasOwn(action,'housingProspectId'))fields.push('housingProspectId');
 if(!exact(action,fields)||action.areaId!=='courtyard-commons'||
    !validText(action.proposalId,160)||!validText(action.summary,200)||
    (Object.hasOwn(action,'housingProspectId')&&!validId(action.housingProspectId)))return false;
 const construction=/^(Hoflager\|v1\|trade-[a-f0-9]{24}|Bauvorhaben\|v2\|[a-z0-9-]+\|[a-z0-9-]+\|trade-[a-f0-9]{24}|Stadtbau\|v1\|[a-z0-9-]+\|[a-z0-9-]+\|[a-z0-9-]+\|trade-[a-f0-9]{24})$/;
 return construction.test(action.summary)||/^Haendlerkontakt\|v1\|building\|([1-9]|1[0-6])$/.test(action.summary);
};

function isDevelopmentProposal(world,id){
 const proposal=world.communityConsentState()?.proposals?.[id];
 if(!proposal)return false;
 // Housing discussion is a permitted settlement responsibility; trade and
 // construction ballots must belong to the building category, not unrelated
 // community questions. The canonical domain still verifies proposal IDs.
 return !!proposal.housingProspectId||
  /^(Hoflager\|v1\||Bauvorhaben\|v2\||Stadtbau\|v1\||Haendlerkontakt\|v1\|building\|)/.test(proposal.summary??'');
}
function validateSettlementAction(world,action){
 const basic=type=>exact(action,['type','actorId',...type])&&type.every(k=>validText(action[k],160));
 switch(action.type){
  case 'COMMUNITY_POSITION':return basic(['proposalId'])&&
   !!world.communityConsentState()?.proposals?.[action.proposalId]?.housingProspectId;
  case 'COMMUNITY_VOTE':return exact(action,['type','actorId','proposalId','vote'])&&
   validText(action.proposalId,160)&&['YES','NO'].includes(action.vote)&&
   isDevelopmentProposal(world,action.proposalId);
  case 'CONSTRUCTION_VOLUNTEER':return basic(['projectId']);
  case 'COMMUNITY_PROPOSE':return PROPOSAL(action);
  case 'COMMUNITY_SEARCH_SUPPLIER':{
   if(!basic(['proposalId']))return false;
   // No general/furnishing/food merchant search through the construction branch.
   const p=world.communityConsentState()?.proposals?.[action.proposalId];
   return !!p&&/^Haendlerkontakt\|v1\|building\|([1-9]|1[0-6])$/.test(p.summary??'');
  }
  default:return false;
 }
}
function validateProcurementAction(world,action){
 if(action.type==='FOUNDER_MANDATE_SET'){
  const authority=world.founderAuthorityState?.(),now=world.frame().simMinute;
  return exact(action,['type','actorId','scope','expiresAt'])&&action.scope==='PROCUREMENT'&&
   !!authority?.founderIds.includes(action.actorId)&&Number.isSafeInteger(action.expiresAt)&&
   action.expiresAt>now&&action.expiresAt<=now+60;
 }
 return exact(action,['type','actorId','food','quantity'])&&
   ['bread','apple'].includes(action.food)&&Number.isSafeInteger(action.quantity)&&
   action.quantity>=1&&action.quantity<=12;
}
function validEnvelope(command){
 return exact(command,['expectedVersion','idempotencyKey','action'])&&
   validVersion(command.expectedVersion)&&validText(command.idempotencyKey,128)&&plain(command.action)&&
   validText(command.action.type,70);
}

function createDecisionPort(world,branch,policy=POLICY){
 const rights=validateDecisionPortPolicy(policy)[branch];
 if(!world||typeof world.frame!=='function'||typeof world.npc!=='function')
  throw new TypeError('SCOPE_WORLD_INVALID');
 const scope=op=>assertScopedOperation({jurisdictionId:rights.jurisdictionId,
  categories:[branch.toUpperCase()],operations:[...rights.actorCommands,...rights.controlCommands]},
 {jurisdictionId:rights.jurisdictionId,category:branch.toUpperCase(),operation:op});
 const port=Object.create(null);
 // No raw references: the projection and query results are detached from the store.
 for(const name of rights.readMethods){
  if(typeof world[name]==='function')port[name]=(...args)=>{
   if(!permittedDecisionRead(name,args))denied('SCOPE_READ_DENIED');
   return copy(world[name](...copy(args)));
  };
 }
 port.npc=(id)=>{
  if(!validId(id)||!world.frame().residents.some(p=>p.id===id))denied('SCOPE_ACTOR_DENIED');
  const actor=Object.create(null);
  if(rights.actorReadMethods.includes('personality'))actor.personality=()=>copy(world.npc(id).personality());
  actor.submit=command=>{
   if(!validEnvelope(command))denied('SCOPE_COMMAND_INVALID');
   scope(command.action.type);
   if(command.action.actorId!==id||!world.frame().residents.some(p=>p.id===id))denied('SCOPE_ACTOR_DENIED');
   const valid=branch==='settlement'?validateSettlementAction(world,command.action):
    validateProcurementAction(world,command.action);
   if(!valid)denied('SCOPE_COMMAND_INVALID');
   // The canonical store checks balances, consent, location, version, and idempotency.
   return world.npc(id).submit(copy(command));
  };
  return Object.freeze(actor);
 };
 if(branch==='procurement')port.householdControl=command=>{
  if(!validEnvelope(command)||!exact(command.action,['type']))denied('SCOPE_COMMAND_INVALID');
  scope(command.action.type);
  if(typeof world.householdControl!=='function')throw new TypeError('SCOPE_WORLD_INVALID');
  return world.householdControl(copy(command));
 };
 return Object.freeze(port);
}
export const createSettlementPort=(world,policy)=>createDecisionPort(world,'settlement',policy);
export const createProcurementPort=(world,policy)=>createDecisionPort(world,'procurement',policy);
