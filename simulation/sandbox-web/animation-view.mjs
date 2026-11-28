import {gardenActorJob} from '../dist/core/domain-garden.js';
/** Read-only, deliberately coarse visual projection. No internal reasons, needs, or contact IDs leave this boundary. */
const at=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const contains=(p,r)=>!!p&&!!r&&p.x>=r.x&&p.y>=r.y&&p.x<r.x+r.w&&p.y<r.y+r.h;
const near=(a,b)=>!!a&&!!b&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
const fresh=(at,minute)=>Number.isSafeInteger(at)&&at===minute;
// Only public visual kinds, no ownership, object IDs, quantity or private contents.
const visibleProperty=new Map([['trowel','property-trowel'],['pruners','property-pruners'],['basket','basket'],['hammer','property-hammer'],['screwdriver','property-screwdriver'],['handle','property-handle'],['blade','property-blade'],['repairkit','property-repairkit'],['oil','property-oil'],['abrasive','property-abrasive'],['prunerblade','property-prunerblade'],['toolbox','property-toolbox'],['jar','property-jar'],['candle','property-candle'],['candle-set','property-candle-set'],['soap','property-soap'],['first-aid','property-first-aid'],['personal-kit','property-kit']]);
export function animationView({frame,audit,layout,life,water,property,garden,livelihood,care,market,civicGreen,contacts,cognition,furnishings}){
 const m=frame.simMinute,actors=audit?.actors??{},result={};
 const canister=property?.items?.['water-canister']?.location;
 for(const r of frame.residents){
  const a=actors[r.id],tile=r.localTile;
  let pose='idle',carry=null;
  if(!tile||!a||audit.version!==frame.worldVersion){result[r.id]={pose,carry};continue;}
  if(canister?.kind==='CARRIED'&&canister.id===r.id)carry='canister';
  const food=life?.supply?.task;
  if(food?.actorId===r.id&&food.phase==='DELIVER'&&food.quantity>0)carry='basket';
  const job=gardenActorJob(garden,r.id);
  if(job?.actorId===r.id&&job.phase==='DELIVER'&&job.carried>0)carry='basket';
  const furnishing=furnishings?.orders?.find(o=>o.actorId===r.id&&o.status==='CARRIED');
  if(furnishing&&!carry)carry='parcel';
  if(!carry){
   const carried=Object.values(property?.items??{}).filter(i=>i.quantity>0&&i.location?.kind==='CARRIED'&&i.location.id===r.id&&visibleProperty.has(i.kind));
   // A fixed ordering avoids visual flicker when more than one stack is carried.
   carry=carried.map(i=>visibleProperty.get(i.kind)).sort()[0]??null;
  }
  const installed=furnishings?.orders?.some(o=>o.actorId===r.id&&o.status==='PLACED'&&fresh(o.placedAt,m)&&(o.blocking===true?(o.accessTiles??[]).some(t=>at(tile,t)):at(tile,o.tile)));
  const use=furnishings?.orders?.find(o=>o.use?.actorId===r.id&&o.use.startedAt!==null&&fresh(o.use.observedAt,m)&&at(tile,o.use.target));
  const kitchen=garden?.cooking?.session;
  const moving=!!(r.localGoal||r.transit);
  if(!moving){
   if(care?.[r.id]?.phase==='IN_USE')pose='care'; // intentionally discreet, no explicit bathroom pose
   else if(kitchen?.actorId===r.id&&fresh(kitchen.lastAt,m)&&at(tile,kitchen.tile)&&kitchen.workedMinutes>0)pose='cook';
   else if(use)pose=use.use.repairHammerId?'craft':use.capability?.kind==='TRAIN'?'train':'rest';
   else if(a.rest){
    const bed=(layout.furniture??[]).find(f=>f.kind==='bed'&&f.owner===r.id&&contains(tile,f));
    pose=a.rest==='REST_WINDOW'&&bed?'sleep':'rest';
   }else if(water?.task?.actorId===r.id&&carry==='canister'){
    const t=water.task;
    const station=t.phase==='PUMP'?water.config?.well:t.phase==='POUR'?water.config?.tank:null;
    const zone=(layout.regions??[]).find(z=>contains(station,z));
    if(fresh(t.observedAt,m)&&near(tile,station)&&(!zone||zone.contextId===r.contextId&&contains(tile,zone)))pose=t.phase==='PUMP'?'pump':'pour';
   }else if(job?.actorId===r.id&&job.phase!=='DELIVER'&&fresh(job.observedAt,m))pose=job.phase==='PLANT'?'plant':job.phase==='HARVEST'?'harvest':'garden';
   else if(installed)pose='unpack';
   else if(civicGreen?.job?.actorId===r.id&&fresh(civicGreen.job.observedAt,m))pose='garden';
   else if(livelihood?.active?.actorId===r.id&&fresh(livelihood.active.lastCreditedAt,m)&&livelihood.active.creditedMinutes>0)pose='desk';
   else if(property?.maintenance?.infrastructure?.equipment?.job?.actorId===r.id&&fresh(property.maintenance.infrastructure.equipment.job.last,m)&&property.maintenance.infrastructure.equipment.job.worked>0)pose='craft';
   else if(property?.maintenance?.job?.actorId===r.id&&fresh(property.maintenance.job.last,m)&&property.maintenance.job.worked>0)pose='craft';
   else if(Object.values(property?.workshop?.jobs??{}).some(j=>j.actorId===r.id&&fresh(j.lastWorkedAt,m)))pose=Object.values(property.workshop.jobs).some(j=>j.actorId===r.id&&fresh(j.lastWorkedAt,m)&&j.recipeId==='assembly:candle-set')?'assemble':'craft';
   else if(market?.stands?.some(s=>s.staffId===r.id&&s.status==='OPEN'&&at(tile,s.seller)))pose='market';
   else if(a.intent?.kind==='STUDY'&&a.intent.stage==='ACTIVE'&&['STUDY_AT_OBJECT_V1','STUDY_MINUTE_1_V1','STUDY_MINUTE_2_V1'].includes(a.intent.reason)&&at(tile,cognition?.intentLedger?.pending?.[r.id]?.target))pose='study';
   else if(a.contact&&Object.values(contacts?.records??{}).some(c=>{
    if(c.status!=='ACCEPTED'||c.initiatorId!==r.id&&c.recipientId!==r.id)return false;
    const other=frame.residents.find(p=>p.id===(c.initiatorId===r.id?c.recipientId:c.initiatorId));
    return other&&actors[other.id]?.contact&&!other.localGoal&&!other.transit&&other.contextId===r.contextId&&other.localTile&&Math.abs(tile.x-other.localTile.x)+Math.abs(tile.y-other.localTile.y)<=3;
   }))pose='social';
  }
  result[r.id]={pose,carry};
 }
 return result;
}
