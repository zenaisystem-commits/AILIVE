/** Private host capabilities for care, travel and canonical Mind execution.
 * These are NOT a JS sandbox. Only server.mjs can construct them in production.
 * No new queue/state: authority is derived from the current WorldStore.
 */
import {chooseTravelInterruption} from './travel-interruption-policy.mjs';
import {chooseFoodApproach} from './food-approach.mjs';
import {intentTarget,leisureSocial} from './cognition-bridge.mjs';
import {projectSocialExperience} from './social-experience-evidence.mjs';
import {availableGardenRecipes,GARDEN_COOK_TIMES} from '../dist/core/domain-garden.js';
import {CARE_REQUEST_THRESHOLDS} from '../dist/core/domain-house-care.js';
const deny=()=>{throw Object.assign(new Error('HOST_ACTION_SCOPE_DENIED'),{code:'HOST_ACTION_SCOPE_DENIED'});};
const exact=(a,keys)=>!!a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k));
const sameTile=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const tile=a=>exact(a,['type','x','y'])&&Number.isSafeInteger(a.x)&&Number.isSafeInteger(a.y)&&a.x>=0&&a.y>=0;
const copy=v=>structuredClone(v);
const travelReads=['frame','careState','lifeState','gardenState','waterState','cottageState','propertyState','constructionState','livelihoodState','localMarketState'];
const travelActorReads=['workshopWorkerOnDuty','marketWorkerOnDuty','constructionWorkerOnDuty','constructionWorkerBlock'];
function travelView(world){return Object.freeze(Object.fromEntries([
 ...travelReads.map(name=>[name,()=>copy(world[name]())]),
 ...travelActorReads.map(name=>[name,id=>copy(world[name](id))])
]));}
function softSubmit(world,personId,action,key,softCodes){
 // The caller cannot supply/override actorId through an action object.
 if(!world.frame().residents.some(r=>r.id===personId)||Object.hasOwn(action,'actorId'))deny();
 try{world.npc(personId).submit({idempotencyKey:key,expectedVersion:world.frame().worldVersion,action:{actorId:personId,...action}});return true;}
 catch(e){if(softCodes.includes(e?.code))return false;throw e;}
}
export function createCareExecution(world){
 const state=()=>world.careState();
 const submit=(personId,action,key,softCodes)=>{
  const c=state();if(c?.schemaVersion!==2)deny();
  const own=Object.entries(c.rooms).find(([,s])=>s.reservation?.personId===personId||s.session?.personId===personId);
  const room=c.careRooms.find(r=>r.id===own?.[0]),slot=own?.[1],r=slot?.reservation,s=slot?.session;
  if(action?.type==='CARE_RESERVE'){
   const n=c.needs[personId],kind=n?.bladder>=CARE_REQUEST_THRESHOLDS.TOILET?'TOILET':n?.hygiene<=CARE_REQUEST_THRESHOLDS.SHOWER?'SHOWER':null;
   if(!exact(action,['type','kind','roomId'])||!kind||action.kind!==kind||!c.careRooms.some(r=>r.id===action.roomId&&r.fixtures[kind]))deny();
  }else if(action?.type==='MOVE_LOCAL'){
   if(!tile(action)||!r||s||c.simMinute>=r.requestedAt+120||!sameTile(action,room?.fixtures[r.kind]))deny();
  }else if(action?.type==='CARE_START'){
   if(!exact(action,['type','kind'])||!r||s||r.kind!==action.kind||c.simMinute>=r.requestedAt+120)deny();
  }else if(action?.type==='CARE_FINISH'){
   if(!exact(action,['type'])||!s||s.minutes<(s.kind==='TOILET'?3:6))deny();
  }else deny();
  return softSubmit(world,personId,action,key,softCodes);
 };
 return Object.freeze({submit,
  review:command=>{const c=state();if(!exact(command,['idempotencyKey','expectedVersion'])||command.expectedVersion!==world.frame().worldVersion||!Object.values(c?.rooms??{}).some(s=>s.reservation&&c.simMinute>=s.reservation.requestedAt+120))deny();return world.reviewCare(copy(command));},
  observe:command=>{const c=state();if(!exact(command,['idempotencyKey','expectedVersion','personId'])||command.expectedVersion!==world.frame().worldVersion||!Object.values(c?.rooms??{}).some(s=>s.session?.personId===command.personId&&c.simMinute>s.session.observedAt))deny();return world.observeCare(copy(command));}
 });
}
export function createTravelExecution(world){
 const view=travelView(world);
 return Object.freeze({interrupt(personId,{snapshot,layout,options,key,softCodes}){
  const actor=snapshot.residents.find(p=>p.id===personId),current=world.frame().residents.find(p=>p.id===personId);
  if(!actor||!current||!sameTile(actor.localTile,current.localTile)||!sameTile(actor.localGoal,current.localGoal)||current.transit)return false;
  const reason=chooseTravelInterruption(view,layout,snapshot,actor,options);
  return reason?softSubmit(world,personId,{type:'INTERRUPT_LOCAL',reason},key,softCodes):false;
 }});
}
export function createMindExecution(world,getLayout){
 return Object.freeze({submit(intent,action,key,softCodes){
  const p=world.cognitionState()?.intentLedger?.pending?.[intent?.personId];
  if(!p||!['REGISTERED','ACTIVE'].includes(p.stage)||p.traceId!==intent.traceId||p.kind!==intent.kind||p.food!==intent.food||p.partnerId!==intent.partnerId||JSON.stringify(p.target)!==JSON.stringify(intent.target))deny();
  if(action?.type==='LIFE_EAT'||action?.type==='LIFE_TAKE'){
   const take=action.type==='LIFE_TAKE';
   if(!exact(action,['type','food','receiptId'])||!(take?p.kind==='PANTRY':['EAT','PANTRY'].includes(p.kind))||!['bread','apple'].includes(p.food)||action.food!==p.food||action.receiptId!==`food-mind-${take?'take':'eat'}-${p.traceId}`)deny();
  }else if(action?.type==='INVITE_CONTACT'){
   if(!exact(action,['type','contactId','recipientId'])||!leisureSocial(p)||action.contactId!==p.traceId||action.recipientId!==p.partnerId)deny();
  }else if(action?.type==='MOVE_LOCAL'){
   if(!tile(action))deny();
   const layout=getLayout();
   const target=p.kind==='PANTRY'?chooseFoodApproach({snapshot:world.frame(),layout,personId:p.personId,fridge:world.lifeState().fridge}):intentTarget(world,layout,p);
   if(!sameTile(action,target))deny();
  }else if(action?.type==='GARDEN_COOK_START'){
   // COOK intent: recipe must still be available and stove must be free & functional.
   if(p.kind!=='COOK'||!exact(action,['type','recipeId']))deny();
   const g=world.gardenState(),hunger=world.lifeState()?.hunger?.[p.personId]??0;
   if(!g?.cooking||g.cooking.session||!availableGardenRecipes(g,hunger).includes(action.recipeId))deny();
   const eqState=world.propertyState?.()?.maintenance?.infrastructure?.equipment;
   if(eqState?.job||(eqState&&(eqState.condition?.stove??100)<GARDEN_COOK_TIMES[action.recipeId][1]))deny();
  }else if(action?.type==='TOOL_EQUIPMENT_START'){
   // MAINTAIN intent: the named equipment must still be worn (condition <= 60) and maintenance jobs idle.
   if(p.kind!=='MAINTAIN'||!exact(action,['type','equipment']))deny();
   const m=world.propertyState?.()?.maintenance,eq=m?.infrastructure?.equipment;
   if(!m||!eq||m.job||eq.job||(eq.condition?.[action.equipment]??100)>60)deny();
  }else deny();
  return softSubmit(world,p.personId,action,key,softCodes);
 }});
}
/** Planner gets detached values and at most an actor-bound, read-only projection.
 * Preserve lazy recall: no query unless social preference actually needs it. */
export function createGoalPlanningContext(world,context,{socialExperience=false}={}){
 if(!exact(context,['opportunities','actor','simMinute','recentOutcomes','reservedKinds'])||!context.actor||!context.opportunities||!Array.isArray(context.recentOutcomes))deny();
 const data=copy(context),{id:personId}=data.actor;
 const frame=copy(world.frame());
 if(!frame.residents.some(r=>r.id===personId)||data.opportunities.personId!==personId||data.opportunities.worldVersion!==frame.worldVersion||data.simMinute!==frame.simMinute||data.recentOutcomes.some(e=>e?.personId!==personId))deny();
 if(socialExperience){
  const actual=world.npc(personId);
  const npc=Object.freeze({recall:args=>copy(actual.recall(args)),contactHistory:()=>copy(actual.contactHistory()),commitments:()=>copy(actual.commitments())});
  data.readOwnSocialExperience=()=>{
   const now=world.frame();if(now.worldVersion!==frame.worldVersion||now.simMinute!==frame.simMinute)deny();
   return copy(projectSocialExperience({npc,personId,worldId:frame.worldId,simMinute:frame.simMinute,worldVersion:frame.worldVersion}));
  };
 }
 return Object.freeze(data);
}
