/** Runtime policy; all actual mutations go through authenticated resident/host actions. */
import {TOOL_CATALOG,toolCapacity,repairProcedure,toolJobDuration,MANUFACTURING_RECIPES,SALVAGE_OUTPUTS,equipmentDuration,EQUIPMENT_MAX,COMMUNITY_REPAIR_SUMMARY} from '../dist/core/domain-maintenance.js';
import {COTTAGE_START_CENTS} from '../dist/core/domain-cottage.js';
import {minimumDailyBasket} from '../dist/core/domain-admission-supply.js';
import {previewRoute,previewApproach} from './route-preview.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {careClosedFor} from './care-view.mjs';
import {canStartElective,electiveBlockReason,gardenOpportunity} from './resident-task-arbiter.mjs';
import {taskInterruption} from './task-interruption.mjs';
import {chooseWorkDeskApproach,workDeskForLayout} from './livelihood-workstation.mjs';
const founderProcurementAllowed=(world,id,now)=>{const f=world.founderAuthorityState?.();return !f||f.founderIds.includes(id)&&(f.mandates[id]?.PROCUREMENT??-1)>now;};
const soft=new Set(['TOOL_COMMUNITY_NO_DEMAND','TOOL_COMMUNITY_CONSENT','COMMUNITY_PROPOSAL_EXISTS_OR_LIMIT','COMMUNITY_PROPOSAL_CLOSED','COMMUNITY_ALREADY_VOTED','TOOL_EQUIPMENT_UNAVAILABLE','TOOL_SERVICE_OFFER_INVALID','TOOL_SERVICE_ITEMS','TOOL_SERVICE_RECIPE','TOOL_SERVICE_INVALID','TOOL_SERVICE_UNAVAILABLE','TOOL_OFFER_INVALID','TOOL_TERMS_INVALID','TOOL_CONTRACT_INVALID','TOOL_ACCEPT_UNAVAILABLE','TOOL_RETURN_UNAVAILABLE','TOOL_START_UNAVAILABLE','TOOL_STEP_UNAVAILABLE','TOOL_MATERIALS_MISSING','TOOL_REPAIR_TARGET','TOOL_DIAGNOSIS_REQUIRED','TOOL_ALREADY_DIAGNOSED','TOOL_IRREPARABLE','TOOL_RECYCLE_TARGET','TOOL_INVALID_TARGET','TOOL_ORDER_NOT_AT_COMPUTER','TOOL_FUNDS','TOOL_ORDER_STOCK','TOOL_COLLECT_UNAVAILABLE','PROPERTY_PERSON_UNAVAILABLE','PROPERTY_HANDS_FULL','PROPERTY_NOT_AT_STORAGE','PROPERTY_RESERVED','PROPERTY_ITEM_NOT_STORED','LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY','CARE_PERSON_UNAVAILABLE','LOCAL_NO_PATH','LOCAL_TARGET_BLOCKED','LOCAL_ROUTE_UNAVAILABLE']);
function submit(w,id,a){const v=w.frame().worldVersion;try{w.npc(id).submit({idempotencyKey:`tool-auto-${id}-${v}`,expectedVersion:v,action:{...a,actorId:id}});return true;}catch(e){if(soft.has(e.code)||(['TOOL_ORDER','TOOL_COMMUNITY_ORDER'].includes(a.type)&&['FOUNDER_REQUIRED','FOUNDER_MANDATE_REQUIRED'].includes(e.code)))return false;throw e;}}
const near=(a,b)=>!!a&&!!b&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
const accessible=(i,id)=>i.access!=='OWNER_ONLY'||i.owner.id===id;
const sameOwner=(a,b)=>a.owner.kind===b.owner.kind&&a.owner.id===b.owner.id;
const carried=(p,id)=>Object.values(p.items).filter(i=>i.quantity>0&&i.location.kind==='CARRIED'&&i.location.id===id);
const activeContract=(p,i)=>p.maintenance.trade?.contracts.find(c=>c.itemId===i.id&&(c.status==='BORROWED'||c.status==='OFFERED'&&p.simMinute<c.expires));
const activeService=(p,i)=>p.maintenance.services?.contracts.find(c=>(['ACTIVE','READY','RETURN_DUE'].includes(c.status)||c.status==='OFFERED'&&p.simMinute<c.expires)&&(c.status==='READY'?c.output===i.id:c.inputs.includes(i.id)||c.kind==='REPAIR'&&c.target===i.id));
const tradeUsable=(p,i,id)=>!activeService(p,i)&&(accessible(i,id)||activeContract(p,i)?.status==='BORROWED'&&activeContract(p,i)?.recipientId===id&&p.simMinute<activeContract(p,i).acceptedAt+activeContract(p,i).duration);
const toolItems=p=>Object.values(p.items).filter(i=>i.quantity>0&&Object.hasOwn(p.maintenance.roots,i.id));
function move(w,id,t){return !!t&&submit(w,id,{type:'MOVE_LOCAL',x:t.x,y:t.y});}
function access(w,layout,a,st){return findWaterStationApproach({snapshot:w.frame(),layout,personId:a.id,station:st,careClosed:careClosedFor(w.careState(),a.id)});}
function take(w,layout,a,p,i){const st=p.storages[i.location.id];if(!st||carried(p,a.id).length>=3)return false;if(a.contextId===st.contextId&&near(a.localTile,st))return submit(w,a.id,{type:'PROPERTY_TAKE',itemId:i.id,receiptId:`prop-tool-take-${w.frame().worldVersion}`});return move(w,a.id,access(w,layout,a,st)?.tile);}
function store(w,layout,a,p,i){const st=p.storages['house-cabinet'];if(a.contextId===st.contextId&&near(a.localTile,st))return submit(w,a.id,{type:'PROPERTY_STORE',itemId:i.id,storageId:st.id,receiptId:`prop-tool-store-${w.frame().worldVersion}`});return move(w,a.id,access(w,layout,a,st)?.tile);}
// Returns never teleport items or release ownership. Make space through the
// existing cabinet action, skipping locked items and trying other candidates
// if canonical validation refuses the first.
function makeReturnSpace(w,layout,actor,p){
 if(!p.storages['house-cabinet'])return false;
 for(const item of carried(p,actor.id)){
  if(activeService(p,item)||activeContract(p,item))continue;
  if(store(w,layout,actor,p,item))return true;
 }
 return false;
}
/** A garden worker may collect an available tool before starting; manual fallback is always possible. */
export function fetchGardenTool(w,layout,a,phase){const p=w.propertyState?.();if(!p?.maintenance||carried(p,a.id).length>=3)return false;const items=toolItems(p).filter(i=>TOOL_CATALOG[i.kind]?.phase===phase&&p.maintenance.durability[i.id]>0&&tradeUsable(p,i,a.id)&&activeContract(p,i)?.status!=='OFFERED');if(items.some(i=>i.location.kind==='CARRIED'&&i.location.id===a.id))return false;
 // Avoid long detours/oscillation: fetch only from the shared cabinet, and only
 // before the first verified work observation. A competitor may get there first.
 const i=items.find(i=>!activeContract(p,i)&&!activeService(p,i)&&i.location.kind==='STORAGE'&&i.location.id==='house-cabinet');if(!i)return false;const st=p.storages[i.location.id];const route=access(w,layout,a,st);if(!route||route.steps>30)return false;return take(w,layout,a,p,i);}
export function maintenanceProjection(p){const m=p.maintenance;return {communityProcurement:m.orders.filter(o=>o.fund==='COMMUNITY').slice(-10).map(o=>({id:o.id,actorId:o.actorId,price:o.price,proposalId:o.proposalId,due:o.due,status:!o.delivered?'ORDERED':p.items[o.id]?.quantity===0?'CONSUMED':p.items[o.id]?.location.kind==='GATE'?'AT_DEPOT':'COLLECTED'})),equipment:m.infrastructure?.equipment?{...m.infrastructure.equipment,max:EQUIPMENT_MAX,job:m.infrastructure.equipment.job?{...m.infrastructure.equipment.job,duration:equipmentDuration(m.infrastructure.equipment.job)}:null}:null,services:m.services?.contracts.slice(-20).map(c=>({...c,status:c.status==='OFFERED'&&c.expires<=p.simMinute?'EXPIRED':c.status}))??[],trade:m.trade?.contracts.slice(-20).map(c=>({...c,status:c.status==='OFFERED'&&c.expires<=p.simMinute?'EXPIRED':c.status==='BORROWED'&&c.acceptedAt+c.duration<=p.simMinute?'OVERDUE':c.status}))??[],tools:Object.values(p.items).filter(i=>i.quantity>0&&m.durability[i.id]!==undefined).map(i=>({id:i.id,title:i.title,ownerId:i.owner.id,carrierId:i.location.kind==='CARRIED'?i.location.id:null,location:i.location.kind,storageId:i.location.kind==='STORAGE'?i.location.id:null,remaining:m.durability[i.id],max:toolCapacity(m,i.id,i.kind),nominalMax:TOOL_CATALOG[i.kind].max,condition:i.condition,diagnosis:m.diagnostics?.reports[i.id]?.code??null})),materials:Object.values(p.items).filter(i=>i.quantity>0&&Object.hasOwn(m.roots,i.id)&&!TOOL_CATALOG[i.kind].max).map(i=>({title:i.title,ownerId:i.owner.id,location:i.location.kind})),job:m.job?{actorId:m.job.actorId,kind:m.job.kind,worked:m.job.worked,duration:toolJobDuration(m.job),procedure:m.job.procedure?.code??null,recipe:m.job.recipe??null,output:m.job.recipe?TOOL_CATALOG[MANUFACTURING_RECIPES[m.job.recipe].output].title:m.job.kind==='RECYCLE'?TOOL_CATALOG[SALVAGE_OUTPUTS[p.items[m.job.target].kind]].title:null}:null,pending:m.orders.filter(o=>!o.delivered).map(o=>({actorId:o.actorId,kind:o.kind,due:o.due,fund:o.fund}))};}
/** Pure, bounded planning: dismantle only diagnosed write-offs; produce only
 * for a missing garden tool or a known repair material. No idle stock loops. */
export function manufacturingPlans(pool,items,m,actorId){
 const result=[];
 for(const i of pool)if(m.durability[i.id]===0&&m.diagnostics.reports[i.id]?.code==='IRREPARABLE'&&SALVAGE_OUTPUTS[i.kind])result.push({kind:'RECYCLE',target:i.id,parts:[i]});
 const needs=[];
 for(const i of pool){const r=m.diagnostics.reports[i.id];if(!r||r.code==='IRREPARABLE')continue;const plan=repairProcedure(i.kind,m.durability[i.id],toolCapacity(m,i.id,i.kind));if(plan&&MANUFACTURING_RECIPES[plan.material]&&!items.some(k=>k.kind===plan.material&&sameOwner(k,i)))needs.push({kind:plan.material,owner:i});}
 for(const kind of ['trowel','pruners','basket'])if(!items.some(i=>i.kind===kind&&m.durability[i.id]>0&&accessible(i,actorId)))needs.push({kind,owner:null});
 // Resolve the entire bill of materials before beginning the first intermediate.
 function resolve(kind,group,used,depth=0){
  if(depth>3)return null;const r=MANUFACTURING_RECIPES[kind];if(!r)return null;
  const parts=[],prerequisites=[];
  for(const k of r.inputs){const item=pool.find(i=>i.kind===k&&sameOwner(i,group)&&!used.has(i.id));if(item){used.add(item.id);parts.push(item);continue;}
   if(items.some(i=>i.kind===k&&sameOwner(i,group)&&!used.has(i.id)))return null;
   const sub=resolve(k,group,used,depth+1);if(!sub)return null;prerequisites.push(sub);
  }
  return prerequisites[0]??{kind:'CRAFT',target:kind,parts};
 }
 for(const need of needs){const groups=need.owner?[need.owner]:pool.filter((i,n)=>pool.findIndex(k=>sameOwner(i,k))===n);for(const group of groups){const plan=resolve(need.kind,group,new Set());if(plan){result.push(plan);break;}}}
 return result;
}
/** Separate resident decisions: owner proposes, recipient evaluates later.
 * Only local opportunities, no teleported exchange. No forced payment or loans. */
export function toolTradePreference({relationship,history=[],ownerId,recipientId}){
 const score=(relationship?.inclination??0)*.5+(relationship?.expectation??0)*.3+(relationship?.familiarity??0)*.2;
 const overdue=history.some(c=>c.ownerId===ownerId&&c.recipientId===recipientId&&c.status==='RETURNED'&&c.closedAt>c.acceptedAt+c.duration);
 return score-(overdue?20:0)>=0;
}
function dispatchToolTrade(w,layout,p,actors){
 const m=p.maintenance;if(!m.trade)return [];
 const now=p.simMinute,items=toolItems(p),contracts=m.trade.contracts;
 const get=id=>actors.find(a=>a.id===id);
 const together=(a,b)=>a&&b&&a.contextId===b.contextId&&near(a.localTile,b.localTile);
 const relation=(a,b)=>{try{return w.npc(a).relationshipTo(b);}catch(e){if(e.code==='FEATURE_NOT_ENABLED')return null;throw e;}};
 const budget=id=>w.furnishingState?.({includeSpots:false})?.budgets?.[id]??0;
 const needed=a=>{const g=w.gardenState();if(!g)return null;return gardenOpportunity({snapshot:w.frame(),layout,actor:a,garden:g,life:w.lifeState(),care:w.careState()})?.phase??null;};
 const available=(a,kind)=>items.some(i=>i.kind===kind&&m.durability[i.id]>0&&tradeUsable(p,i,a.id)&&activeContract(p,i)?.status!=='OFFERED'&&(i.location.kind==='STORAGE'||i.location.kind==='CARRIED'&&i.location.id===a.id));
 for(const c of contracts.filter(c=>c.status==='BORROWED')){
  const a=get(c.recipientId),b=get(c.ownerId);if(!a||!b)continue;
  if(now<c.acceptedAt+c.duration&&m.durability[c.itemId]>0)continue;
  if(carried(p,b.id).length>=3){if(makeReturnSpace(w,layout,b,p))return [b.id];continue;}
  if(together(a,b)){if(submit(w,a.id,{type:'TOOL_RETURN',contractId:c.id}))return [a.id,b.id];}
  else{const approach=access(w,layout,a,{...b.localTile,contextId:b.contextId});if(approach&&approach.steps>0&&approach.steps<=30&&move(w,a.id,approach.tile))return [a.id];}
 }
 for(const c of contracts.filter(c=>c.status==='OFFERED'&&c.expires>now&&c.offeredAt<now)){
  const a=get(c.recipientId),b=get(c.ownerId);if(!together(a,b))continue;
  const i=p.items[c.itemId],want=TOOL_CATALOG[i.kind].phase===needed(a)&&!available(a,i.kind)&&carried(p,a.id).length<3&&toolTradePreference({relationship:relation(a.id,b.id),history:contracts,ownerId:a.id,recipientId:b.id})&&(c.kind!=='SALE'||budget(a.id)>=c.price);
  if(submit(w,a.id,{type:want?'TOOL_ACCEPT':'TOOL_DECLINE',contractId:c.id}))return [a.id,b.id];
 }
 for(const a of actors){if(carried(p,a.id).length>=3||contracts.some(c=>c.recipientId===a.id&&(c.status==='BORROWED'||c.status==='OFFERED'&&c.expires>now)))continue;
  const phase=needed(a);if(!phase)continue;
  for(const b of actors){if(!together(a,b)||a.id===b.id||!toolTradePreference({relationship:relation(b.id,a.id),history:contracts,ownerId:b.id,recipientId:a.id}))continue;
   const i=carried(p,b.id).find(i=>i.owner.kind==='RESIDENT'&&i.owner.id===b.id&&TOOL_CATALOG[i.kind]?.phase===phase&&m.durability[i.id]>0&&!activeContract(p,i)&&!activeService(p,i)&&!available(a,i.kind));
   if(!i||contracts.some(c=>c.itemId===i.id&&c.recipientId===a.id&&c.offeredAt>now-120))continue;
   // Only sell a genuine surplus, otherwise offer a short free loan.
   const surplus=items.some(j=>j.id!==i.id&&j.kind===i.kind&&j.owner.id===b.id&&m.durability[j.id]>0&&!activeContract(p,j)&&!activeService(p,j));
   const price=Math.max(1,Math.floor(TOOL_CATALOG[i.kind].price*m.durability[i.id]/TOOL_CATALOG[i.kind].max*.65));
   const sale=surplus&&budget(a.id)>=price;
   if(submit(w,b.id,{type:'TOOL_OFFER',itemId:i.id,recipientId:a.id,kind:sale?'SALE':'LOAN',price:sale?price:0,duration:sale?0:60}))return [a.id,b.id];
  }
 }
 return [];
}
/** Service decisions are local and bounded; active contracts take priority over new elective work. */
export function dispatchToolServices(w,layout,p,actors,station){
 const m=p.maintenance,contracts=m.services?.contracts;if(!contracts)return [];
 const now=p.simMinute,get=id=>actors.find(a=>a.id===id),together=(a,b)=>a&&b&&a.contextId===b.contextId&&near(a.localTile,b.localTile);
 const relation=(a,b)=>{try{return w.npc(a).relationshipTo(b);}catch(e){if(e.code==='FEATURE_NOT_ENABLED')return null;throw e;}};
 const willingness=(a,b)=>toolTradePreference({relationship:relation(a,b),ownerId:a,recipientId:b});
 const busy=id=>contracts.some(c=>(['ACTIVE','READY','RETURN_DUE'].includes(c.status)||c.status==='OFFERED'&&c.expires>now)&&[c.clientId,c.workerId].includes(id));
 for(const c of contracts){const a=get(c.workerId),b=get(c.clientId);if(!a)continue;
  if(['READY','RETURN_DUE'].includes(c.status)){
   if(!b)continue;const count=c.status==='READY'?1:c.inputs.length+(c.kind==='REPAIR'?1:0);
   if(carried(p,b.id).length+count>3){if(makeReturnSpace(w,layout,b,p))return [b.id];continue;}
   if(together(a,b)){if(submit(w,a.id,{type:'TOOL_SERVICE_RETURN',contractId:c.id}))return [a.id,b.id];}
   else{const route=access(w,layout,a,{...b.localTile,contextId:b.contextId});if(route&&route.steps>0&&route.steps<=60&&move(w,a.id,route.tile))return [a.id];}continue;
  }
  if(c.status==='ACTIVE'){
   if(now-c.acceptedAt>180){if(submit(w,a.id,{type:'TOOL_SERVICE_ABORT',contractId:c.id}))return [a.id];continue;}
   if(a.contextId===station.contextId&&a.localTile.x===station.x&&a.localTile.y===station.y){if(submit(w,a.id,{type:'TOOL_SERVICE_START',contractId:c.id}))return [a.id];}
   else if(move(w,a.id,station))return [a.id];continue;
  }
  if(c.status==='OFFERED'&&c.offeredAt<now&&c.expires>now&&together(a,b)){
   const accept=willingness(a.id,b.id)&&carried(p,a.id).length+c.inputs.length+(c.kind==='REPAIR'?1:0)<=3;
   if(submit(w,a.id,{type:accept?'TOOL_SERVICE_ACCEPT':'TOOL_SERVICE_DECLINE',contractId:c.id}))return [a.id,b.id];
  }
 }
 // An actual diagnosed problem and all matching private parts in hand; no speculative production.
 for(const client of actors){if(busy(client.id))continue;const held=carried(p,client.id).filter(i=>i.owner.kind==='RESIDENT'&&i.owner.id===client.id&&!activeService(p,i)&&!activeContract(p,i));
  const target=held.find(i=>m.diagnostics?.reports[i.id]&&m.diagnostics.reports[i.id].code!=='IRREPARABLE'&&m.durability[i.id]<=Math.floor(toolCapacity(m,i.id,i.kind)/3));
  const proc=target&&repairProcedure(target.kind,m.durability[target.id],toolCapacity(m,target.id,target.kind));const part=proc&&held.find(i=>i.kind===proc.material);
  let request=part?{kind:'REPAIR',target:target.id,inputs:[part.id]}:null;
  if(!request){const g=w.gardenState();const phase=g&&gardenOpportunity({snapshot:w.frame(),layout,actor:client,garden:g,life:w.lifeState(),care:w.careState()})?.phase;const kind=['trowel','pruners','basket'].find(k=>TOOL_CATALOG[k].phase===phase);const available=kind&&toolItems(p).some(i=>i.kind===kind&&m.durability[i.id]>0&&tradeUsable(p,i,client.id)&&(i.location.kind==='STORAGE'||i.location.kind==='CARRIED'&&i.location.id===client.id));
   if(kind&&!available){const recipe=MANUFACTURING_RECIPES[kind];const parts=recipe.inputs.map(k=>held.find(i=>i.kind===k));if(parts.every(Boolean))request={kind:'CRAFT',target:kind,inputs:parts.map(i=>i.id)};}}
  if(!request)continue;
  for(const worker of actors){if(client.id===worker.id||busy(worker.id)||!together(client,worker)||carried(p,worker.id).length>1||!willingness(client.id,worker.id)||contracts.some(c=>c.clientId===client.id&&c.target===request.target&&now-c.offeredAt<120))continue;
   const budget=w.furnishingState?.({includeSpots:false})?.budgets?.[client.id]??0;const price=budget>=200?200:0;
   if(submit(w,client.id,{type:'TOOL_SERVICE_OFFER',workerId:worker.id,...request,price}))return [client.id,worker.id];
  }
 }
 return [];
}
export function dispatchMaintenance(w,layout,excluded=[],observer=null){let p=w.propertyState();if(!p?.maintenance)return [];const now=w.frame().simMinute;let m=p.maintenance;if(m.orders.some(o=>!o.delivered&&o.due<=now)){w.toolControl({idempotencyKey:`tool-control-deliver-${w.frame().worldVersion}`,expectedVersion:w.frame().worldVersion,action:{type:'TOOL_DELIVER'}});p=w.propertyState();m=p.maintenance;}
 const equipment=m.infrastructure?.equipment;
 if(observer&&equipment?.condition.computer!==undefined){
  const frame=w.frame(),pending=w.cognitionState?.()?.intentLedger?.pending??{};
  const gate=equipment.job?'EQUIPMENT_JOB':m.job?'TOOL_JOB':!layout.points?.some(x=>x.id==='house-workbench')?'NO_WORKBENCH':Object.values(p.workshop?.jobs??{}).some(j=>j.structureId==='house-workbench')?'WORKSHOP_BUSY':equipment.condition.computer>60?'ABOVE_THRESHOLD':'OPEN';
  const actors=gate==='OPEN'?frame.residents.map(a=>({id:a.id,reason:excluded.includes(a.id)?'HOST_RESERVED':pending[a.id]?'PENDING_INTENT':electiveBlockReason(w,a)??(w.cottageState?.()?.residentId===a.id?'OTHER_HOUSEHOLD':null)})):[];
  observer(structuredClone({phase:'GATE',minute:now,version:frame.worldVersion,condition:equipment.condition.computer,gate,actors}));
 }
 if(equipment?.job){const j=equipment.job;if(taskInterruption(w,j.actorId,{pumpRecovery:j.equipment==='pump'})||j.last!==now-1||!submit(w,j.actorId,{type:'TOOL_EQUIPMENT_STEP'}))submit(w,j.actorId,{type:'TOOL_EQUIPMENT_CANCEL'});return [j.actorId];}
 if(m.job){const j=m.job;if(taskInterruption(w,j.actorId)||j.last!==now-1||!submit(w,j.actorId,{type:'TOOL_STEP'}))submit(w,j.actorId,{type:'TOOL_CANCEL'});return [j.actorId];}
 const station=layout.points?.find(x=>x.id==='house-workbench');if(!station)return [];
 const pending=w.cognitionState?.()?.intentLedger?.pending??{};
 const actors=w.frame().residents.filter(a=>!excluded.includes(a.id)&&!pending[a.id]&&canStartElective(w,a));
 if(equipment&&!Object.values(p.workshop?.jobs??{}).some(j=>j.structureId==='house-workbench')){
  const kitchen=w.lifeState()?.fridge;
  const water=w.waterState();const well=water?.config?.well;const pump=well&&{...well,contextId:layout.regions?.find(r=>well.x>=r.x&&well.x<r.x+r.w&&well.y>=r.y&&well.y<r.y+r.h)?.contextId};
  const computer=equipment.condition.computer===undefined?null:{...workDeskForLayout(layout),contextId:'work'};
  const targets=['workbench','stove','pump','computer'].filter(k=>equipment.condition[k]<=60&&(k!=='stove'||kitchen&&!w.gardenState()?.cooking?.session)&&(k!=='pump'||pump?.contextId&&(!water.task||['COLLECT','TANK','STORE'].includes(water.task.phase)))).sort((a,b)=>((a==='pump'&&water.block==='PUMP_UNAVAILABLE')?-1:(b==='pump'&&water.block==='PUMP_UNAVAILABLE')?1:equipment.condition[a]-equipment.condition[b]));
  for(const k of targets){const t=k==='workbench'?station:k==='pump'?pump:k==='computer'?computer:kitchen;const pool=k==='pump'?w.frame().residents.filter(a=>!excluded.includes(a.id)&&!pending[a.id]&&canStartElective(w,a,{pumpRecovery:true})):actors;const candidates=pool.filter(a=>w.cottageState?.()?.residentId!==a.id).map(a=>({a,route:k==='computer'?chooseWorkDeskApproach({snapshot:w.frame(),layout,personId:a.id,careClosed:careClosedFor(w.careState(),a.id),sharedAvailable:true,sharedOnly:true}):k==='workbench'?{tile:t,...previewRoute({snapshot:w.frame(),layout,personId:a.id,target:t,careClosed:careClosedFor(w.careState(),a.id)})}:access(w,layout,a,t)})).filter(x=>x.route&&Number.isFinite(x.route.steps)).sort((a,b)=>a.route.steps-b.route.steps||a.a.id.localeCompare(b.a.id));
   if(observer&&k==='computer')observer(structuredClone({phase:'ROUTES',minute:now,version:w.frame().worldVersion,candidates:candidates.map(({a,route})=>({id:a.id,steps:route.steps})),eligibleIds:pool.filter(a=>w.cottageState?.()?.residentId!==a.id).map(a=>a.id)}));
   for(const {a,route} of candidates){const kind=k==='workbench'?'hammer':'screwdriver';const owned=toolItems(p).find(i=>i.kind===kind&&accessible(i,a.id)&&m.durability[i.id]>=6&&!activeContract(p,i)&&!activeService(p,i)&&i.location.kind==='STORAGE'&&i.location.id==='house-cabinet');const held=carried(p,a.id);if(!held.some(i=>i.kind===kind&&m.durability[i.id]>=6)&&owned&&held.length<3){const nearCabinet=access(w,layout,a,p.storages[owned.location.id]);if(nearCabinet&&nearCabinet.steps<=12&&take(w,layout,a,p,owned))return [a.id];}
    if(a.contextId===t.contextId&&(k==='workbench'?a.localTile.x===t.x&&a.localTile.y===t.y:k==='computer'?route.steps===0:near(a.localTile,t))?submit(w,a.id,{type:'TOOL_EQUIPMENT_START',equipment:k}):move(w,a.id,route.tile))return [a.id];
   }
  }
 }
 // One unit of communal material for an actual shared-door shortage.
 if(equipment?.doorRepairs){
  const main=actors.filter(a=>w.cottageState?.()?.residentId!==a.id);
  const shipment=toolItems(p).find(i=>i.kind==='repairkit'&&i.owner.kind==='COMMUNITY'&&i.location.kind==='GATE');
  if(shipment){const depot=w.lifeState()?.supply?.depot;for(const a of main.filter(a=>carried(p,a.id).length<3)){if(depot&&(a.contextId==='park'&&near(a.localTile,depot)?submit(w,a.id,{type:'TOOL_COLLECT',itemId:shipment.id}):move(w,a.id,access(w,layout,a,depot)?.tile)))return [a.id];}}
  const demand=Object.entries(equipment.condition).some(([key,n])=>key.startsWith('door:')&&n<=60&&!layout.privateRooms?.some(r=>r.doorId===key.slice(5)&&r.residentId))&&!toolItems(p).some(i=>i.kind==='repairkit'&&i.owner.kind==='COMMUNITY')&&!m.orders.some(o=>o.fund==='COMMUNITY'&&!o.delivered);
  if(demand){
   const proposals=Object.values(w.communityConsentState?.()?.proposals??{}),used=new Set(m.orders.map(o=>o.proposalId));
   const active=proposals.find(x=>x.summary===COMMUNITY_REPAIR_SUMMARY&&!used.has(x.id)&&['PENDING','APPROVED'].includes(x.status)&&w.frame().residents.every(r=>x.electorate.includes(r.id))); 
   const household=w.householdState?.();
   // Use the same protected food basket as the engine; engine rechecks at purchase.
   const funds=household?.balanceCents??0;
   const price=TOOL_CATALOG.repairkit.price;const cottage=w.cottageState?.();const reserve=(minimumDailyBasket(w.frame().residents.length-(cottage?.residentId?1:0),household?.pricesCents??{})?.cents??Infinity)+(cottage&&!cottage.residentId?COTTAGE_START_CENTS:0);
   if(active?.status==='PENDING'){
    const voter=actors.find(a=>active.electorate.includes(a.id)&&!Object.hasOwn(active.votes,a.id));
    const risk=voter?Math.max(0,10-(w.npc(voter.id).personality().traits.uncertaintyTolerance??0)):0;
    if(voter&&submit(w,voter.id,{type:'COMMUNITY_VOTE',proposalId:active.id,vote:funds>=price+reserve+risk*(household?.pricesCents?.bread??0)?'YES':'NO'}))return [voter.id];
   }else if(active?.status==='APPROVED'){
    const a=main.find(a=>a.id===active.proposerId);
    if(a&&founderProcurementAllowed(w,a.id,now)&&funds>=price+reserve&&!m.orders.some(o=>o.actorId===a.id&&!o.delivered)&&m.orders.filter(o=>o.kind==='repairkit'&&Math.floor(o.at/1440)===Math.floor(now/1440)).length<3){const approach=chooseWorkDeskApproach({snapshot:w.frame(),layout,personId:a.id,careClosed:careClosedFor(w.careState(),a.id),sharedAvailable:equipment.condition.computer===undefined||equipment.condition.computer>0});if(approach&&(approach.steps===0?submit(w,a.id,{type:'TOOL_COMMUNITY_ORDER',proposalId:active.id}):move(w,a.id,approach.tile)))return [a.id];}
   }else if(main.length&&funds>=price+reserve&&proposals.length<32&&!proposals.some(x=>x.summary===COMMUNITY_REPAIR_SUMMARY&&x.status==='REJECTED'&&now-x.createdAt<1440)){
    const a=main[0];if(submit(w,a.id,{type:'COMMUNITY_PROPOSE',proposalId:`maintenance-kit-${w.frame().worldVersion}`,areaId:'courtyard-commons',summary:COMMUNITY_REPAIR_SUMMARY}))return [a.id];
   }
  }
 }
 // Door work uses the same equipment lease, but requires a physical repair kit.
 // Owner-only rooms never use communal material without a future consent contract.
 if(equipment?.doorRepairs){
  const targets=Object.entries(equipment.condition).filter(([id,n])=>id.startsWith('door:')&&n<=60).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]));
  for(const [key] of targets){const door=layout.doors.find(d=>d.id===key.slice(5));if(!door)continue;
   const owner=layout.privateRooms?.find(r=>r.doorId===door.id)?.residentId??null;
   for(const a of actors){if(owner&&a.id!==owner||w.cottageState?.()?.residentId===a.id)continue;
    const closed=careClosedFor(w.careState(),a.id);if(closed.some(r=>r.doorId===door.id))continue;
    const options=[{x:door.x-1,y:door.y},{x:door.x+1,y:door.y},{x:door.x,y:door.y-1},{x:door.x,y:door.y+1}].map(t=>previewApproach({snapshot:w.frame(),layout,personId:a.id,target:t,careClosed:closed})).filter(Boolean).sort((a,b)=>a.steps-b.steps);
    const route=options[0];if(!route)continue;
    const kits=toolItems(p).filter(i=>i.kind==='repairkit'&&i.owner.kind===(owner?'RESIDENT':'COMMUNITY')&&i.owner.id===owner&&!activeContract(p,i)&&!activeService(p,i));
    const held=carried(p,a.id),kit=kits.find(i=>i.location.kind==='CARRIED'&&i.location.id===a.id);
    if(!kit){const stored=kits.find(i=>i.location.kind==='STORAGE'&&i.location.id==='house-cabinet');if(stored&&held.length<3&&take(w,layout,a,p,stored))return [a.id];continue;}
    const driver=toolItems(p).find(i=>i.kind==='screwdriver'&&accessible(i,a.id)&&m.durability[i.id]>=6&&!activeContract(p,i)&&!activeService(p,i)&&i.location.kind==='STORAGE'&&i.location.id==='house-cabinet');
    if(driver&&held.length<3&&!held.some(i=>i.kind==='screwdriver'&&m.durability[i.id]>=6)){const approach=access(w,layout,a,p.storages[driver.location.id]);if(approach&&approach.steps<=12&&take(w,layout,a,p,driver))return [a.id];}
    if(route.steps===0?submit(w,a.id,{type:'TOOL_EQUIPMENT_START',equipment:key}):route.action&&submit(w,a.id,route.action))return [a.id];
   }
  }
 }
 const serviced=dispatchToolServices(w,layout,p,actors,station);if(serviced.length)return serviced;
 const traded=dispatchToolTrade(w,layout,p,actors);if(traded.length)return traded;
 const items=toolItems(p),inCabinet=i=>i.location.kind==='STORAGE'&&i.location.id==='house-cabinet';
 // Derive the plan from actual carried parts, no unjournaled job state. Prioritize
 // a worker with parts in hand. If a need interrupts, the parts remain owned.
 actors.sort((a,b)=>carried(p,b.id).filter(i=>Object.hasOwn(m.roots,i.id)).length-carried(p,a.id).filter(i=>Object.hasOwn(m.roots,i.id)).length||a.id.localeCompare(b.id));
 for(const a of actors){const held=carried(p,a.id),pool=items.filter(i=>!activeContract(p,i)&&!activeService(p,i)&&accessible(i,a.id)&&(inCabinet(i)||held.some(h=>h.id===i.id)));
  const furniture=w.furnishingUseState?.().find(r=>r.actorId===a.id&&r.repairNeeded&&r.repairEligible&&!r.use);
  if(furniture){const hammer=pool.find(i=>i.kind==='hammer'&&m.durability[i.id]>=6);if(hammer){if(held.some(i=>i.id===hammer.id)){const nearFurniture=furniture.accessTiles.map(tile=>({tile,...previewRoute({snapshot:w.frame(),layout,personId:a.id,target:tile,careClosed:careClosedFor(w.careState(),a.id)})})).filter(r=>r.steps!==null).sort((x,y)=>x.steps-y.steps)[0];if(nearFurniture?.steps>=40&&move(w,a.id,nearFurniture.tile))return [a.id];if(nearFurniture&&nearFurniture.steps<40)return [a.id];}else if(take(w,layout,a,p,hammer))return [a.id];}}
  const delivered=items.find(i=>i.owner.id===a.id&&i.location.kind==='GATE');
  if(delivered&&held.length<3){const depot=w.lifeState()?.supply?.depot;if(depot){if(a.contextId==='park'&&near(a.localTile,depot)?submit(w,a.id,{type:'TOOL_COLLECT',itemId:delivered.id}):move(w,a.id,access(w,layout,a,depot)?.tile))return [a.id];}}
  const worn=i=>TOOL_CATALOG[i.kind].max>0&&m.durability[i.id]<=Math.floor(toolCapacity(m,i.id,i.kind)*(m.diagnostics&&i.kind==='pruners'?2/3:1/3));
  const plans=pool.filter(worn).map(i=>{const report=m.diagnostics?.reports[i.id];if(m.diagnostics&&!report)return {kind:'DIAGNOSE',target:i.id,parts:[i]};if(report?.code==='IRREPARABLE')return null;const procedure=m.diagnostics?repairProcedure(i.kind,m.durability[i.id],toolCapacity(m,i.id,i.kind)):null;const kit=pool.find(k=>k.kind===(procedure?.material??'repairkit')&&sameOwner(k,i));return kit?{kind:'REPAIR',target:i.id,parts:[i,kit]}:null;}).filter(Boolean);
  // Prefer finishing work with carried items; do not take unrelated parts if hands are full.
  plans.sort((a,b)=>b.parts.filter(i=>held.some(h=>h.id===i.id)).length-a.parts.filter(i=>held.some(h=>h.id===i.id)).length);
  const handle=pool.find(i=>i.kind==='handle'),blade=handle&&pool.find(i=>i.kind==='blade'&&sameOwner(i,handle));
  const craft=handle&&blade?{kind:'CRAFT',target:null,parts:[handle,blade]}:null;
  const manufacturing=m.manufacturing?manufacturingPlans(pool,items,m,a.id):craft?[craft]:[];
  const plan=[...plans,...manufacturing].find(p=>held.length+p.parts.filter(i=>!held.some(h=>h.id===i.id)).length<=3);
  if(plan){const missing=plan.parts.find(i=>!held.some(h=>h.id===i.id));if(missing){if(take(w,layout,a,p,missing))return [a.id];}else if(a.contextId===station.contextId&&a.localTile.x===station.x&&a.localTile.y===station.y){if(submit(w,a.id,{type:'TOOL_START',kind:plan.kind,target:plan.target}))return [a.id];}else if(move(w,a.id,station))return [a.id];}
  // Return community tools or unused materials to the canonical cabinet. A
  // personal tool can likewise be stored there without changing ownership.
  const unused=held.find(i=>Object.hasOwn(m.roots,i.id)&&!activeContract(p,i)&&!activeService(p,i));if(unused&&store(w,layout,a,p,unused))return [a.id];
  // Replacement or private repair material. A private purchase must never
  // silently spend communal funds or repair a shared object with private stock.
  const privateWorn=items.find(i=>i.owner.kind==='RESIDENT'&&i.owner.id===a.id&&worn(i)&&(!m.diagnostics||m.diagnostics.reports[i.id]));
  const report=privateWorn&&m.diagnostics?.reports[privateWorn.id];
  const needed=privateWorn?(m.diagnostics?(report?.code==='IRREPARABLE'?privateWorn.kind:repairProcedure(privateWorn.kind,m.durability[privateWorn.id],toolCapacity(m,privateWorn.id,privateWorn.kind))?.material):'repairkit'):null;
  const missingKit=needed&&!items.some(i=>i.kind===needed&&sameOwner(i,privateWorn)&&(needed!==privateWorn.kind||m.durability[i.id]>0));
  const missingTrowel=!items.some(i=>i.kind==='trowel'&&m.durability[i.id]>0&&accessible(i,a.id));
  const purchaseKind=furniture&&!items.some(i=>i.kind==='hammer'&&m.durability[i.id]>=6&&accessible(i,a.id))?'hammer':missingKit?needed:missingTrowel?'trowel':null;
  if(purchaseKind&&founderProcurementAllowed(w,a.id,now)&&!m.orders.some(o=>o.actorId===a.id&&!o.delivered)&&m.orders.filter(o=>o.kind===purchaseKind&&Math.floor(o.at/1440)===Math.floor(now/1440)).length<3){
   const purse=w.furnishingState?.({includeSpots:false})?.budgets?.[a.id]??0;
   if(purse>=TOOL_CATALOG[purchaseKind].price){const approach=chooseWorkDeskApproach({snapshot:w.frame(),layout,personId:a.id,careClosed:careClosedFor(w.careState(),a.id),sharedAvailable:equipment?.condition.computer===undefined||equipment.condition.computer>0&&equipment.job?.equipment!=='computer'});if(approach?.steps===0?submit(w,a.id,{type:'TOOL_ORDER',kind:purchaseKind}):move(w,a.id,approach?.tile))return [a.id];}
  }
 }
 return [];
}
