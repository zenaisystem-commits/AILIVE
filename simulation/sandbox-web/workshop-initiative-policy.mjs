/**
 * Optional, evidence-driven workshop initiative. The existing work capability
 * catalogue declares recipes and stations; the property ledger owns cargo and
 * material transactions; WorkshopLedger owns accepted work. No task queue,
 * stock mirror, auto-teleport, implicit purchase, or second simulation clock.
 *
 * This policy may propose at most ONE action in a world minute. Every request
 * is revalidated by the existing NPC -> WorldStore authority.
 */
import {assemblyRecipeById,practiceProgress} from '../dist/core/workshop-recipes.js';
import {studyCapability,practiceStudyEvidence} from '../dist/core/study-capabilities.js';
import {createHash} from 'node:crypto';
import {projectWorkCapabilities,prepareWorkAction} from './work-capabilities.mjs';
import {prepareLogisticsAction,latestPropertyMovement} from './logistics-capabilities.mjs';
import {canStartElective,electiveBlockReason} from './resident-task-arbiter.mjs';
import {careClosedFor,careBusy} from './care-view.mjs';
import {previewApproach} from './route-preview.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {projectResidentInterests,rankPracticeInterests,rankReflectivePractice} from './resident-interests.mjs';
import {projectIndividualExperience} from './individual-experience-evidence.mjs';
import {reflectPracticeExperience,practiceReflectionAdjustment,interpretPracticeReflection,ownPracticePersonality} from './practice-reflection.mjs';
import {rankWorkCandidatesByExperience,practiceRetryEvidence} from './work-experience-policy.mjs';

const SUPPLY_RECEIPT_PREFIX='prop-craft-supply-';
const softErrors=new Set(['ACTION_BUSY','LOCAL_BUSY','LOCAL_SPACE_INVALID','CONTEXT_BUSY',
 'CONTACT_BUSY','PROPERTY_NOT_AT_STORAGE','PROPERTY_PERSON_UNAVAILABLE',
 'PROPERTY_ITEM_NOT_STORED','PROPERTY_ITEM_NOT_CARRIED','PROPERTY_RESERVED',
 'PROPERTY_HANDS_FULL','PROPERTY_RESERVED_FOR_WORKSHOP','PROPERTY_INVALID_QUANTITY','PROPERTY_RECEIPT_EXISTS',
 'WORKSHOP_BUSY','WORKSHOP_ACTOR_BUSY','WORKSHOP_MATERIALS_MISSING',
 'WORKSHOP_PRACTICE_EVIDENCE_REQUIRED','WORKSHOP_PRACTICE_ALREADY_COMPLETED','WORKSHOP_PRACTICE_LIMIT','WORKSHOP_PRACTICE_UNAVAILABLE','WORKSHOP_NOT_AT_STATION','WORKSHOP_NOT_BUILT','LOCAL_DESTINATION_UNREACHABLE']);
const hash = (...parts)=>createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,24);
const sortIds=(a,b)=>a.id.localeCompare(b.id);
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y;
const near=(a,b)=>a&&b&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
const count=(items,kind,place)=>items.filter(i=>i.kind===kind&&i.location.kind==='STORAGE'&&
 i.location.id===place&&i.owner.kind==='COMMUNITY'&&i.access==='COMMUNITY')
 .reduce((n,i)=>n+i.quantity,0);

function access(world,layout,actor,storage){
 const s=world.frame(),care=world.careState();
 const enclosed=storage.kind==='SHED'&&Object.values(world.constructionState?.()?.structures??{})
  .some(struct=>struct.doorId&&struct.storage?.id===storage.id);
 const already=actor.contextId===storage.contextId&&
  (enclosed?same(actor.localTile,storage):near(actor.localTile,storage));
 if(already)return {status:'AT_STORAGE'};
 const closed=careClosedFor(care,actor.id);
 if(enclosed){
  const route=previewApproach({snapshot:s,layout,personId:actor.id,
   target:{x:storage.x,y:storage.y},careClosed:closed});
  return route?.action?{status:'ROUTE',action:route.action,steps:route.steps}:
   {status:'NO_ROUTE'};
 }
 const route=findWaterStationApproach({snapshot:s,layout,personId:actor.id,
  station:storage,interaction:storage,careClosed:closed});
 if(!route)return {status:'NO_ROUTE'};
 const plan=previewApproach({snapshot:s,layout,personId:actor.id,target:route.tile,careClosed:closed});
 return plan?.action?{status:'ROUTE',action:plan.action,steps:plan.steps}:
  {status:'NO_ROUTE'};
}
// A material assignment ends when the item changes custody. A later loan
// cannot silently reactivate the old supply route, even for the same actor.
function currentWorkshopCargo(property){
 const seen=new Set(),cargo=[];
 for(let n=property.history.length-1;n>=0;n--){
  const r=property.history[n],id=r.resultItemId??r.itemId;
  if(r.kind==='DENIED'||seen.has(id))continue;
  seen.add(id);
  const item=property.items[id];
  if(r.kind==='TAKE'&&r.id.startsWith(SUPPLY_RECEIPT_PREFIX)&&item?.quantity>0&&item.location.kind==='CARRIED'&&item.location.id===r.actorId)cargo.push(r);
 }
 return cargo;
}
function sourceShipment(property,actorId,recipe,siteId){
 const siteReceiptPrefix=`${SUPPLY_RECEIPT_PREFIX}${hash(siteId).slice(0,12)}-`;
 const inputKinds=new Set(Object.keys(recipe.inputs));
 return currentWorkshopCargo(property).filter(r=>r.actorId===actorId&&r.id.startsWith(siteReceiptPrefix))
  .map(r=>property.items[r.resultItemId??r.itemId])
  .find(item=>item.owner.kind==='COMMUNITY'&&item.access==='COMMUNITY'&&inputKinds.has(item.kind))??null;
}
const candidate=(base,status,operation=null,action=null,detail=null)=>
 ({...base,status,operation,action,...(detail?{detail}:{})});

/** Home practice uses an exact carried batch. The cabinet remains the sole
 * shared stock location; delivery is an ordinary PROPERTY_STORE action. */
function housePlans(world,layout,{frame,property,actors,pending,enabled,experienceLearning,work,includeInterests,reflectionPilot,personalityPilot}){
 const station=frame.housePracticeStation;
 if(!station||!enabled&&!property.workshop?.receipts?.some(r=>r.structureId===station.structureId)&&!property.history.some(r=>r.id.startsWith(`${SUPPLY_RECEIPT_PREFIX}${hash(`workshop:${station.structureId}`).slice(0,12)}-`)))return [];
 const siteId=`workshop:${station.structureId}`,recipeId='assembly:candle-set';
 const storage=property.storages[station.storageId];
 const base={contractVersion:1,source:'workshop',siteId,recipeId,worldVersion:frame.worldVersion,simMinute:frame.simMinute};
 const recipe=work.recipes.find(r=>r.id===recipeId);
 const receipts=property.workshop?.receipts??[];
 const jobs=Object.values(property.workshop?.jobs??{});
 const readiness={};
 const ready=actors.filter(a=>{const reason=a.activity!=='WAIT'?'ACTIVITY':pending[a.id]?'PENDING_INTENT':electiveBlockReason(world,a);readiness[a.id]=reason??'READY';return reason===null;});
 const items=Object.values(property.items).filter(i=>i.quantity>0);
 const carried=(a)=>sourceShipment(property,a.id,recipe,siteId);
 const byActor=new Map();
 const interested=a=>{
  if(!enabled){readiness[a.id]='DISABLED';return false;}
  if(!practiceProgress(receipts,a.id,recipeId,frame.simMinute).eligible){readiness[a.id]='PRACTICE_LIMIT_OR_COOLDOWN';return false;}
  const capability=studyCapability(station.structureId);
  const memories=world.npc(a.id).recall({query:capability.topic,knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory);
  if(!practiceStudyEvidence(memories,a.id,frame.simMinute,station.structureId)){readiness[a.id]='NO_OWN_STUDY_EVIDENCE';return false;}
  const episodes=world.npc(a.id).recall({query:`alltag:praxis:${recipeId}`,knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory);
  if(includeInterests)byActor.set(a.id,projectResidentInterests({personId:a.id,simMinute:frame.simMinute,memories:[...memories,...episodes]}));
  const retry=practiceRetryEvidence({memories:episodes,actorId:a.id,recipeId,simMinute:frame.simMinute});
  readiness[a.id]=retry?'RETRY_COOLDOWN':'ELIGIBLE';return !retry;
 };
 // Finished goods and abandoned practice cargo are returned before new work.
 for(const actor of ready){
  const output=receipts.filter(r=>r.structureId===station.structureId&&r.actorId===actor.id&&r.purpose==='PRACTICE'&&r.practiceVersion===2&&r.recipeId===recipeId).map(r=>property.items[r.outputId]).find(i=>i?.location.kind==='CARRIED'&&i.location.id===actor.id&&i.quantity>0&&i.kind===assemblyRecipeById(recipeId)?.output.kind&&i.owner.kind==='COMMUNITY'&&i.access==='COMMUNITY'&&!latestPropertyMovement(property,i.id));
  const cargo=carried(actor),item=output??(cargo&&!interested(actor)?cargo:null);
  if(!item)continue;
  const route=access(world,layout,actor,storage),a={...base,personId:actor.id,itemId:item.id};
  if(route.status==='AT_STORAGE'){
   const {action}=prepareLogisticsAction(world,{source:'property',actorId:actor.id,operation:'STORE',itemId:item.id,storageId:storage.id,receiptId:`prop-craft-home-return-${hash(item.id,frame.worldVersion)}`});
   return [candidate(a,'READY_TO_DELIVER','STORE',action)];
  }
  if(route.action)return [candidate(a,'READY_TO_DELIVER_ROUTE','ROUTE',route.action)];
 }
 if(!enabled)return [];
 if(jobs.some(j=>j.structureId===station.structureId))return [candidate(base,'ALREADY_ASSIGNED')];
 const eligible=ready.filter(a=>interested(a));
 if(!eligible.length)return [{...candidate(base,'NO_INTERESTED_WORKER'),readiness}];
 // Avoid starting a second transport while any house batch is already carried.
 const delivery=eligible.find(a=>carried(a));
 if(delivery){
  const route=previewApproach({snapshot:frame,layout,personId:delivery.id,target:{x:station.x,y:station.y},careClosed:careClosedFor(world.careState(),delivery.id)});
  const a={...base,personId:delivery.id};
  if(!route)return [candidate(a,'STATION_UNREACHABLE')];
  if(route.action)return [candidate(a,'READY_TO_START_ROUTE','ROUTE',route.action)];
  const {action}=prepareWorkAction(world,{source:'workshop',actorId:delivery.id,operation:'START',siteId,recipeId,jobId:`craft-auto-${hash(siteId,recipeId,delivery.id,frame.simMinute)}`,purpose:'PRACTICE',practiceVersion:2});
  return [candidate(a,'READY_TO_START','START',action)];
 }
 if(actors.some(a=>carried(a)))return [candidate(base,'WAITING_FOR_CARRIER')];
 const stock=items.filter(i=>i.kind==='candle'&&i.quantity>=2&&i.location.kind==='STORAGE'&&i.location.id===storage.id&&i.owner.kind==='COMMUNITY'&&i.access==='COMMUNITY').sort(sortIds)[0];
 if(!stock)return [candidate(base,'MATERIAL_SOURCE_UNAVAILABLE')];
 const choices=eligible.filter(a=>items.filter(i=>i.location.kind==='CARRIED'&&i.location.id===a.id).length<3&&!currentWorkshopCargo(property).some(r=>r.actorId===a.id)).map(actor=>({actor,route:access(world,layout,actor,storage)})).filter(row=>row.route.status!=='NO_ROUTE').sort((a,b)=>(a.route.steps??0)-(b.route.steps??0)||a.actor.id.localeCompare(b.actor.id));
 // Only new material collection with genuinely competing eligible volunteers.
 // Existing cargo, continuation, retry timers and domain caps are unchanged.
 let ranked=includeInterests?rankPracticeInterests(choices,byActor,station.structureId):choices;
 if(reflectionPilot&&choices.length>1){
  const adjustments=new Map();
  for(const {actor} of choices){
   const npc=world.npc(actor.id);
   const experience=projectIndividualExperience({npc,personId:actor.id,worldId:frame.worldId,simMinute:frame.simMinute,worldVersion:frame.worldVersion});
   const reflection=reflectPracticeExperience(experience);
   const context={personId:actor.id,recipeId,contextId:studyCapability(station.structureId).contextId,simMinute:frame.simMinute,worldVersion:frame.worldVersion};
   adjustments.set(actor.id,personalityPilot?interpretPracticeReflection(reflection,context,ownPracticePersonality(npc,context)).adjustment:practiceReflectionAdjustment(reflection,context));
  }
  ranked=rankReflectivePractice(choices,byActor,station.structureId,adjustments);
 }
 const chosen=ranked[0];if(!chosen)return [candidate(base,'MATERIAL_SOURCE_UNREACHABLE')];
 const a={...base,personId:chosen.actor.id,itemId:stock.id};
 if(chosen.route.action)return [candidate(a,'READY_TO_COLLECT_ROUTE','ROUTE',chosen.route.action)];
 const {action}=prepareLogisticsAction(world,{source:'property',actorId:chosen.actor.id,operation:'TAKE',itemId:stock.id,quantity:2,receiptId:`${SUPPLY_RECEIPT_PREFIX}${hash(siteId).slice(0,12)}-${hash(siteId,chosen.actor.id,stock.id,frame.worldVersion).slice(0,12)}`});
 return [candidate(a,'READY_TO_COLLECT','TAKE',action)];
}

/** A single actor's current next step. Only the site's recipe, physical
 * source inventory and journalled carried items determine what is offered. */
export function projectWorkshopInitiatives(world,layout,{personIds=[],experienceLearning=false,purpose=null,practiceVersion=1,enableHousePractice=false,includeInterests=false,reflectionPilot=false,personalityPilot=false}={}){
 if(typeof personalityPilot!=='boolean'||personalityPilot&&!reflectionPilot||typeof reflectionPilot!=='boolean'||reflectionPilot&&(!enableHousePractice||!includeInterests)||typeof enableHousePractice!=='boolean'||enableHousePractice&&(purpose!=='PRACTICE'||practiceVersion!==2)||!Array.isArray(personIds)||new Set(personIds).size!==personIds.length||
    personIds.some(x=>typeof x!=='string')||typeof experienceLearning!=='boolean'||![null,'PRACTICE'].includes(purpose)||![1,2].includes(practiceVersion)||(practiceVersion===2&&purpose!=='PRACTICE'))throw new TypeError('INVALID_WORKSHOP_PILOT_ACTORS');
 const property=world.propertyState?.(),structures=world.constructionState?.()?.structures??{};
 if(!property||!personIds.length)return [];
 const frame=world.frame(),work=projectWorkCapabilities(world,{includeHousePractice:enableHousePractice}),people=new Set(personIds);
 const actors=frame.residents.filter(a=>people.has(a.id)).sort(sortIds);
 const items=Object.values(property.items??{}).filter(i=>i.quantity>0);
 const pending=world.cognitionState?.()?.intentLedger?.pending??{};
 const results=housePlans(world,layout,{frame,property,actors,pending,enabled:enableHousePractice,experienceLearning,work,includeInterests,reflectionPilot,personalityPilot});
 if(results.some(p=>p.operation))return results;
 for(const offer of work.offers.filter(o=>o.source==='workshop'&&o.siteId!=='workshop:house-workbench').sort(sortIds)){
  const site=work.sites.find(s=>s.id===offer.siteId);
  const recipe=work.recipes.find(r=>r.id===offer.recipeId);
  const structure=structures[offer.siteId.slice('workshop:'.length)];
  const storage=property.storages[structure?.storage?.id];
  if(!site||!recipe||!storage)throw new Error('WORKSHOP_INITIATIVE_REFERENCE_INVALID');
  const base={contractVersion:1,source:'workshop',siteId:site.id,
   recipeId:recipe.id,worldVersion:frame.worldVersion,simMinute:frame.simMinute};
  const readyActors=actors.filter(a=>a.localTile&&!a.localGoal&&!a.transit&&
   a.activity==='WAIT'&&!pending[a.id]&&!careBusy(world.careState(),a.id)&&
   canStartElective(world,a));
  // Do not launch a second site's supply run with a worker already carrying
  // materials for a different site. Receipt hashes bind cargo to its origin
  // proposal without adding mutable dispatch records to the world.
  const carrying=new Set(currentWorkshopCargo(property).map(r=>r.actorId));
  const eligible=readyActors.filter(a=>!carrying.has(a.id)||sourceShipment(property,a.id,recipe,site.id));
  const byActor=new Map();
  const interested=purpose==='PRACTICE'?eligible.filter(a=>{
   if(practiceVersion===2){
    if(!practiceProgress(property.workshop?.receipts??[],a.id,recipe.id,frame.simMinute).eligible)return false;
   }else if(property.workshop?.receipts?.some(r=>r.actorId===a.id&&r.recipeId===recipe.id&&r.purpose==='PRACTICE'))return false;
   const objectId=assemblyRecipeById(recipe.id)?.practiceStudyObjectId,capability=studyCapability(objectId);
   if(!capability)return false;
   const memories=world.npc(a.id).recall({query:capability.topic,knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory);
   if(!practiceStudyEvidence(memories,a.id,frame.simMinute,objectId))return false;
   if(experienceLearning||practiceVersion===2||includeInterests){
    const episodes=world.npc(a.id).recall({query:`alltag:praxis:${recipe.id}`,knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory);
    if(includeInterests)byActor.set(a.id,projectResidentInterests({personId:a.id,simMinute:frame.simMinute,memories:[...memories,...episodes]}));
    if(practiceRetryEvidence({memories:episodes,actorId:a.id,recipeId:recipe.id,simMinute:frame.simMinute}))return false;
   }
   return true;
  }):eligible;

  // Someone with actual journalled cargo completes their delivery first;
  // the physical item is the durable evidence after an interruption/restart.
  const delivery=eligible.map(a=>({actor:a,item:sourceShipment(property,a.id,recipe,site.id)}))
   .find(row=>row.item);
  if(delivery){
   const baseActor={...base,personId:delivery.actor.id,itemId:delivery.item.id};
   const route=access(world,layout,delivery.actor,storage);
   if(route.status==='AT_STORAGE'){
    const receiptId=`prop-craft-store-${hash(site.id,delivery.actor.id,delivery.item.id,frame.worldVersion)}`;
    const {action}=prepareLogisticsAction(world,{source:'property',actorId:delivery.actor.id,
     operation:'STORE',itemId:delivery.item.id,storageId:storage.id,receiptId});
    results.push(candidate(baseActor,'READY_TO_DELIVER','STORE',action));
   }else results.push(candidate(baseActor,route.status==='ROUTE'?'READY_TO_DELIVER_ROUTE':'DELIVERY_ROUTE_UNAVAILABLE',
    route.status==='ROUTE'?'ROUTE':null,route.action??null));
   continue;
  }
  if(offer.status==='RESERVED'){results.push(candidate(base,'ALREADY_ASSIGNED'));continue;}
  // A small, explicit stock target: produce one recipe batch when no batch
  // exists. It is a bounded pilot demand, NOT market demand or a claim of sale.
  const sufficient=Object.entries(recipe.outputs).every(([kind,n])=>
   items.filter(i=>i.kind===kind&&i.owner.kind==='COMMUNITY').reduce((sum,i)=>sum+i.quantity,0)>=n);
  if(sufficient&&purpose!=='PRACTICE'){results.push(candidate(base,'OUTPUT_TARGET_MET'));continue;}
  if(!interested.length){results.push(candidate(base,purpose==='PRACTICE'?'NO_INTERESTED_WORKER':'NO_AVAILABLE_WORKER'));continue;}
  // Supply feasibility is derived from current canonical stock, never from
  // an optimistic reservation or a synthetic replenishment.
  const shortage=Object.entries(recipe.inputs).map(([kind,n])=>({kind,needed:n-count(items,kind,storage.id)}))
   .find(row=>row.needed>0);
  if(shortage){
   const sources=items.filter(item=>item.kind===shortage.kind&&item.location.kind==='STORAGE'&&
    item.location.id!==storage.id&&item.owner.kind==='COMMUNITY'&&item.access==='COMMUNITY'&&
    property.storages[item.location.id]?.kind!=='WARDROBE').sort(sortIds);
   if(!sources.length){results.push(candidate(base,'MATERIAL_SOURCE_UNAVAILABLE',null,null,shortage.kind));continue;}
   const choices=interested.flatMap(actor=>sources.map(item=>({actor,item,
    route:access(world,layout,actor,property.storages[item.location.id])})))
    .filter(row=>row.route.status==='AT_STORAGE'||row.route.status==='ROUTE')
    .sort((a,b)=>(a.route.steps??0)-(b.route.steps??0)||
      a.actor.id.localeCompare(b.actor.id)||a.item.id.localeCompare(b.item.id));
   // Use the best reachable source per actor. With learning disabled, retain
   // the original ordering exactly; carrying/delivery remains independent.
   const bestByActor=[...new Map(choices.toReversed().map(row=>[row.actor.id,row])).values()];
   const rankedSources=experienceLearning?rankWorkCandidatesByExperience({
    candidates:bestByActor.map(row=>({...row,route:{...row.route,steps:row.route.steps??0}})),
    receipts:work.receipts,source:'workshop',recipeId:recipe.id,simMinute:frame.simMinute,enabled:true}):choices;
   const chosen=(includeInterests&&purpose==='PRACTICE'?rankPracticeInterests(rankedSources,byActor,assemblyRecipeById(recipe.id)?.practiceStudyObjectId):rankedSources)[0];
   if(!chosen){results.push(candidate(base,'MATERIAL_SOURCE_UNREACHABLE',null,null,shortage.kind));continue;}
   const actorBase={...base,personId:chosen.actor.id,itemId:chosen.item.id,...(chosen.practiceEvidence?{practiceEvidence:chosen.practiceEvidence}:{})};
   if(chosen.route.status==='ROUTE')results.push(candidate(actorBase,'READY_TO_COLLECT_ROUTE','ROUTE',chosen.route.action));
   else{
    const amount=Math.min(shortage.needed,chosen.item.quantity);
    const receiptId=`${SUPPLY_RECEIPT_PREFIX}${hash(site.id).slice(0,12)}-${hash(site.id,chosen.actor.id,chosen.item.id,frame.worldVersion).slice(0,12)}`;
    const {action}=prepareLogisticsAction(world,{source:'property',actorId:chosen.actor.id,
     operation:'TAKE',itemId:chosen.item.id,quantity:amount,receiptId});
    results.push(candidate(actorBase,'READY_TO_COLLECT','TAKE',action));
   }
   continue;
  }
  // The recipe is possible, but real work still requires walking to the
  // station, actual physical presence, and an accepted canonical order.
  const candidates=interested.map(actor=>({actor,route:previewApproach({snapshot:frame,layout,
   personId:actor.id,target:{x:site.x,y:site.y},careClosed:careClosedFor(world.careState(),actor.id)})}))
   .filter(row=>row.route!==null);
  let ranked=rankWorkCandidatesByExperience({candidates,receipts:work.receipts,source:'workshop',
   recipeId:recipe.id,simMinute:frame.simMinute,enabled:experienceLearning});
  if(includeInterests&&purpose==='PRACTICE')ranked=rankPracticeInterests(ranked,byActor,assemblyRecipeById(recipe.id)?.practiceStudyObjectId);
  if(!ranked.length){results.push(candidate(base,'STATION_UNREACHABLE'));continue;}
  const {actor,route,practiceEvidence}=ranked[0],actorBase={...base,personId:actor.id,
   ...(experienceLearning?{practiceEvidence}:{})};
  if(route.action)results.push(candidate(actorBase,'READY_TO_START_ROUTE','ROUTE',route.action));
  else{
   const jobId=`craft-auto-${hash(site.id,recipe.id,actor.id,frame.simMinute)}`;
   const {action}=prepareWorkAction(world,{source:'workshop',actorId:actor.id,
    operation:'START',siteId:site.id,recipeId:recipe.id,jobId,...(purpose?{purpose}:{}),...(practiceVersion===2?{practiceVersion}:{})});
   results.push(candidate(actorBase,'READY_TO_START','START',action));
  }
 }
 return results;
}

export function dispatchWorkshopInitiatives(world,layout,{personIds=[],experienceLearning=false,purpose=null,practiceVersion=1,enableHousePractice=false,includeInterests=false,reflectionPilot=false,personalityPilot=false}={}){
 const plans=projectWorkshopInitiatives(world,layout,{personIds,experienceLearning,purpose,practiceVersion,enableHousePractice,includeInterests,reflectionPilot,personalityPilot});
 const next=plans.find(p=>p.operation&&['READY_TO_DELIVER','READY_TO_DELIVER_ROUTE'].includes(p.status))??
  plans.find(p=>p.operation);
 if(!next)return plans.map(p=>({...p,executed:false}));
 try{
  const v=world.frame().worldVersion;
  world.npc(next.personId).submit({expectedVersion:v,
   idempotencyKey:`work-init-${hash(next.siteId,next.personId,next.operation,v)}`,
   action:{...next.action,actorId:next.personId}});
  return [{...next,executed:true,status:'SUBMITTED'}];
 }catch(error){
  if(!softErrors.has(error?.code))throw error;
  return [{...next,executed:false,status:'REVALIDATION_REJECTED',reason:error.code}];
 }
}
