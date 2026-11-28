import {latestPropertyMovement} from './logistics-capabilities.mjs';
import {gardenJobs} from '../dist/core/domain-garden.js';
/** H3 planning adapter. Every proposal goes through NPC authority/WorldStore.
 * No independent inventory, clock, reservation or task state lives here. */
import {previewRoute} from './route-preview.mjs';
import {careBusy,careClosedFor,legacyOccupant} from './care-view.mjs';
import {chooseWaterStationApproach,findWaterStationApproach} from './water-station-approach.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';
import {catchmentWorkWindow} from './catchment-work-policy.mjs';
import {WATER_CATCHMENT_SUMMARY,WATER_CATCHMENT_PRICE_CENTS,WATER_CATCHMENT_RESERVE_CENTS,
 WATER_CATCHMENT_DELIVERY_MINUTES,waterFlow} from '../dist/core/domain-water.js';
import {nominalUtilityWaterPerDay} from '../dist/core/domain-house-care.js';
// H2b/H3 keep their historic cabinet access tile; H4 publishes it in the layout.
const cabinetAccess=layout=>layout.cabinet?.access??{x:54,y:10};
const snapshot=w=>w.frame();
const busyCodes=new Set(['LOCAL_SPACE_INVALID','LOCAL_BUSY','ACTION_BUSY','CONTACT_BUSY','CONTEXT_BUSY','OFFICE_PERSON_BUSY',
 'PROPERTY_PERSON_UNAVAILABLE','PROPERTY_NOT_AT_STORAGE','PROPERTY_HANDS_FULL','PROPERTY_RESERVED','PROPERTY_PEOPLE_NOT_TOGETHER',
 'WATER_PERSON_UNAVAILABLE','WATER_NO_NEED','WATER_COOLDOWN','WATER_RESIDENT_AVAILABLE','WATER_SOURCE_UNAVAILABLE',
 'WATER_CATCHMENT_WORK_UNAVAILABLE']);
function submit(w,id,action){
 const v=snapshot(w).worldVersion;
 try{w.npc(id).submit({idempotencyKey:`supply-auto-${id}-${v}`,expectedVersion:v,action:{actorId:id,...action}});return true;}
 catch(e){if(busyCodes.has(e.code))return false;throw e;}
}
function control(w,type,extra={}){
 const v=snapshot(w).worldVersion;
 try{w.waterControl({idempotencyKey:`water-control-auto-${v}`,expectedVersion:v,action:{type,...extra}});return true;}
 catch(e){if(busyCodes.has(e.code))return false;throw e;}
}
function walk(w,layout,id,target,{waterStation=false,interaction=null}={}){
 const s=snapshot(w),actor=s.residents.find(p=>p.id===id);
 if(!actor?.localTile||actor.localGoal||actor.transit)return false;
 const care=w.careState();
 const actualTarget=(waterStation||interaction)?chooseWaterStationApproach({snapshot:s,layout,personId:id,station:target,interaction,
    careOccupiedBy:legacyOccupant(care),careClosed:careClosedFor(care,id)}):target;
 if(!actualTarget)return false;
 if(actualTarget.x===actor.localTile.x&&actualTarget.y===actor.localTile.y)return true;
 const route=previewRoute({snapshot:s,layout,personId:id,target:actualTarget,careOccupiedBy:legacyOccupant(care),careClosed:careClosedFor(care,id)});
 if(route.status==='REACHABLE')submit(w,id,{type:'MOVE_LOCAL',x:actualTarget.x,y:actualTarget.y});
 return false;
}
// V2 only: do not start a second transport for a person already committed
// to an incompatible job. This is a selection policy, not a domain veto.
function committedElsewhere(w,id){
 return w.livelihoodState?.()?.active?.actorId===id||!!gardenJobs(w.gardenState?.()).find(j=>j.actorId===id)||
  w.gardenState?.()?.cooking?.session?.actorId===id||w.lifeState?.()?.supply?.task?.actorId===id||
  w.propertyState().maintenance?.job?.actorId===id||w.propertyState().maintenance?.infrastructure?.equipment?.job?.actorId===id||
  w.civicGreenState?.()?.job?.actorId===id||w.furnishingUserBusy?.(id)||w.constructionWorkerOnDuty?.(id)||
  w.workshopWorkerOnDuty?.(id)||w.marketWorkerOnDuty?.(id);
}
function approach(w,layout,s,care,id,station,interaction=null){
 return findWaterStationApproach({snapshot:s,layout,personId:id,station,interaction,
  careOccupiedBy:legacyOccupant(care),careClosed:careClosedFor(care,id)});
}
export function dispatchWater(w,layout,{shortElectiveActorIds=[]}={}){
 let water=w.waterState();if(!water)return;
 if(water.simMinute-water.rechargeAt>=1440){control(w,'WATER_RECHARGE');water=w.waterState();}
 const c=w.careState(),it=w.propertyState().items['water-canister'];
 const v2=w.founderAuthorityState?.()?.ruleVersion===2;
 if(!water.task){
  const recovering=it.location.kind==='CARRIED';
  if(c.waterRemaining>water.config.refillBelow&&!recovering)return;
  if(water.block&&!recovering){control(w,'WATER_WAIT');return;}
  const recent=water.history.findLast(h=>['PAUSED','INTERRUPTED'].includes(h.kind));
  // A route timeout merits a longer bounded change-of-worker window than
  // an ordinary temporary interruption; never defer an emergency (<5).
  const cooldown=recent?.reason==='ROUTE_TIMEOUT'?45:15;
  const candidates=water.candidates.filter(id=>!(recent?.actorId===id&&water.simMinute-recent.minute<cooldown&&c.waterRemaining>=5));
  if(v2){
   const free=candidates.filter(id=>!committedElsewhere(w,id));
   candidates.splice(0,candidates.length,...free);
  }
  // Existing cargo recovery and emergency utility supply (<5) always take
  // precedence. Ordinary refill can wait until a bounded personal activity ends.
  // Do not journal WATER_WAIT with a fabricated NO_READY_RESIDENT reason.
  if(!recovering&&c.waterRemaining>=5&&shortElectiveActorIds.length){
   const reserved=new Set(shortElectiveActorIds),available=candidates.filter(id=>!reserved.has(id));
   if(candidates.length&&!available.length)return;
   candidates.splice(0,candidates.length,...available);
  }
  const onDuty=id=>Number(!!(w.constructionWorkerOnDuty?.(id)||w.marketWorkerOnDuty?.(id)));
  if(!candidates.length){
   if(recovering&&water.relayCandidates?.length){
    const s=snapshot(w),holder=s.residents.find(r=>r.id===it.location.id);
    if(holder?.localTile&&!holder.localGoal&&!holder.transit&&!careBusy(c,holder.id)){
     const eligible=s.residents.filter(r=>r.localTile&&water.relayCandidates.includes(r.id)&&(!v2||!committedElsewhere(w,r.id)));
     const neighbor=eligible.find(r=>r.contextId===holder.contextId&&
      Math.max(Math.abs(r.localTile.x-holder.localTile.x),Math.abs(r.localTile.y-holder.localTile.y))<=1);
     if(neighbor&&submit(w,holder.id,{type:'PROPERTY_HANDOVER',recipientId:neighbor.id,itemId:it.id,
      receiptId:`prop-water-relay-${s.worldVersion}`}))return;
     // A relay no longer depends entirely on a chance encounter. The helper
     // must walk to a stationary holder, then the same canonical handover
     // is attempted on a later tick. Never move the exhausted holder.
     if(v2&&!neighbor&&!s.residents.some(r=>r.id!==holder.id&&r.localGoal&&
       Math.max(Math.abs(r.localGoal.x-holder.localTile.x),Math.abs(r.localGoal.y-holder.localTile.y))<=1)){
      const options=eligible.map(r=>({id:r.id,route:approach(w,layout,s,c,r.id,holder.localTile)}))
       .filter(r=>r.route?.steps>0).sort((a,b)=>a.route.steps-b.route.steps||a.id.localeCompare(b.id));
      if(options.length){const {id,route}=options[0];submit(w,id,{type:'MOVE_LOCAL',...route.tile});return;}
     }
    }
   }
   control(w,'WATER_WAIT');return;
  }
  // Shortest physical route wins among eligible residents; no favourite NPC.
  const s=snapshot(w),target=recovering?(water.canisterWater>0?water.config.tank:v2?(water.block?cabinetAccess(layout):water.config.well):water.config.tank):cabinetAccess(layout);
  if(v2){
   const ranked=candidates.map(id=>({id,route:approach(w,layout,s,c,id,target,target===water.config.well||target===water.config.tank?null:layout.cabinet??null)}))
    .filter(r=>r.route).sort((a,b)=>a.route.steps-b.route.steps||a.id.localeCompare(b.id));
   for(const {id} of ranked)if(submit(w,id,{type:'WATER_PLAN'}))break;
   return;
  }
  candidates.sort((a,b)=>{
   const pa=s.residents.find(p=>p.id===a).localTile,pb=s.residents.find(p=>p.id===b).localTile;
   return onDuty(a)-onDuty(b)||Math.abs(pa.x-target.x)+Math.abs(pa.y-target.y)-Math.abs(pb.x-target.x)-Math.abs(pb.y-target.y)||a.localeCompare(b);
  });
  for(const id of candidates)if(submit(w,id,{type:'WATER_PLAN'}))break;
  return;
 }
 const t=water.task,id=t.actorId;
 // A completed delivery must not lose the last few metres of its empty
 // canister return solely because the outward route took a long time.
 // The extra window is bounded and never overrides an urgent need.
 const storeGrace=v2&&t.phase==='STORE'&&water.canisterWater===0&&water.simMinute-t.observedAt<45;
 if(water.interruption||water.simMinute-t.startedAt>=180&&!storeGrace||
    (t.phase==='SOURCE'&&water.block)){
  // Source depletion is a real change of circumstances. Stop trying to pump
  // nothing; the recorded PAUSED command leaves all resources untouched.
  submit(w,id,t.phase==='SOURCE'&&water.block?{type:'WATER_CANCEL',reason:water.block}:{type:'WATER_CANCEL'});return;
 }
 if(['PUMP','POUR'].includes(t.phase)){
  const duration=t.phase==='PUMP'?water.config.pumpMinutes:water.config.pourMinutes;
  if(t.minutes<duration&&water.simMinute>t.observedAt)control(w,'WATER_OBSERVE');
  const fresh=w.waterState();
  if(fresh.task&&fresh.task.minutes>=duration)submit(w,id,{type:'WATER_STEP'});
  return;
 }
 if(t.phase==='COLLECT'||t.phase==='STORE'){
  const property=w.propertyState(),can=property.items['water-canister'];
  if(t.phase==='COLLECT'&&can.location.kind==='CARRIED'&&can.location.id===id){submit(w,id,{type:'WATER_STEP'});return;}
  if(t.phase==='STORE'&&can.location.kind==='STORAGE'){submit(w,id,{type:'WATER_STEP'});return;}
  if(walk(w,layout,id,cabinetAccess(layout),{interaction:layout.cabinet??null})){
   const action=t.phase==='COLLECT'?{type:'PROPERTY_TAKE',itemId:can.id,quantity:1}:{type:'PROPERTY_STORE',itemId:can.id,storageId:'house-cabinet'};
   if(submit(w,id,{...action,receiptId:`prop-auto-water-${snapshot(w).worldVersion}`}))submit(w,id,{type:'WATER_STEP'});
  }
  return;
 }
 if(walk(w,layout,id,t.phase==='SOURCE'?water.config.well:water.config.tank,{waterStation:true}))
  submit(w,id,{type:'WATER_STEP'});
}
export function dispatchCatchmentDecision(world){
 const frame=world.frame();
 const now=frame.simMinute,hour=(now%1440)/60;
 if(now%5!==0||hour<8||hour>=20)return;
 const water=world.waterState();
 if(!water||water.catchment)return;
 const demand=Math.ceil(nominalUtilityWaterPerDay(frame.residents.length));
 const {rechargePerDay,maxExtractionPerDay}=waterFlow(water);
 if(Math.min(rechargePerDay,maxExtractionPerDay)>=demand)return;

 const care=world.careState(),government=world.governanceState?.();
 const reserveDays=government?.style==='SUPPLY'?4:3;
 if(!care||care.waterRemaining+water.waterAvailable+water.canisterWater>reserveDays*demand)return;
 const proposals=Object.values(world.communityConsentState()?.proposals??{});
 const last=proposals.findLast(p=>p.summary===WATER_CATCHMENT_SUMMARY);
 if(last?.status==='APPROVED'||last?.status==='REJECTED'&&now-last.createdAt<1440)return;

 const life=world.lifeState(),household=world.householdState();
 const reserve=household.balanceCents-WATER_CATCHMENT_PRICE_CENTS-WATER_CATCHMENT_RESERVE_CENTS;
 const available=frame.residents.filter(r=>r.localTile&&!r.transit&&r.activity==='WAIT'&&
  !careBusy(care,r.id)&&(life.hunger[r.id]??0)<90);
 if(last?.status==='PENDING'){
  const actor=available.find(r=>last.electorate.includes(r.id)&&!Object.hasOwn(last.votes,r.id));
  if(!actor)return;
  const risk=10-world.npc(actor.id).personality().traits.uncertaintyTolerance;
  submit(world,actor.id,{type:'COMMUNITY_VOTE',proposalId:last.id,vote:reserve>=risk*household.pricesCents.bread?'YES':'NO'});
 }else if(reserve>=0&&proposals.length<32){
  const proposer=available.find(r=>government?r.id===government.leaderId:world.npc(r.id).personality().traits.initiative>=6);
  if(proposer)submit(world,proposer.id,{type:'COMMUNITY_PROPOSE',proposalId:`water-catchment-${now}`,
   areaId:'courtyard-commons',summary:WATER_CATCHMENT_SUMMARY});
 }
}

export function dispatchWaterCatchment(w,layout){
 const water=w.waterState();if(!water||water.catchment?.installedAt!=null)return;
 const project=water.catchment;
 if(!project){
  const approved=Object.values(w.communityConsentState()?.proposals??{}).find(p=>
   p.summary===WATER_CATCHMENT_SUMMARY&&p.status==='APPROVED');
  if(!approved||!(w.householdState()?.balanceCents>=WATER_CATCHMENT_PRICE_CENTS+WATER_CATCHMENT_RESERVE_CENTS))return;
  const authority=w.founderAuthorityState?.();
  if(!authority){submit(w,approved.proposerId,{type:'WATER_CATCHMENT_ORDER',proposalId:approved.id});return;}
  // Only an eligible consenting founder can commit this purchase. A mandate
  // elsewhere in the city is not sufficient: the actor must be available here.
  const frame=snapshot(w),care=w.careState(),life=w.lifeState(),now=frame.simMinute;
  const candidates=frame.residents.filter(a=>authority.founderIds.includes(a.id)&&approved.electorate.includes(a.id)&&
   approved.votes[a.id]==='YES'&&a.activity==='WAIT'&&canStartElective(w,a,{care,water,life}))
   .map(a=>{const t=w.npc(a.id).personality()?.traits;return {id:a.id,score:t?t.initiative+t.persistence-t.quietPreference:-Infinity,
    active:(authority.mandates[a.id]?.PROCUREMENT??-1)>now};})
   .filter(a=>a.score>=5).sort((a,b)=>Number(b.active)-Number(a.active)||b.score-a.score||a.id.localeCompare(b.id));
  const chosen=candidates[0];if(!chosen)return;
  if(chosen.active)submit(w,chosen.id,{type:'WATER_CATCHMENT_ORDER',proposalId:approved.id});
  else submit(w,chosen.id,{type:'FOUNDER_MANDATE_SET',scope:'PROCUREMENT',expiresAt:now+60});
  return;
 }
 if(project.deliveredAt===null){
  if(water.simMinute>=project.orderedAt+WATER_CATCHMENT_DELIVERY_MINUTES)control(w,'WATER_CATCHMENT_DELIVER');
  return;
 }
 const s=snapshot(w),life=w.lifeState(),care=w.careState();
 const onTheWay=s.residents.some(({localGoal})=>localGoal&&
  Math.max(Math.abs(localGoal.x-water.config.well.x),Math.abs(localGoal.y-water.config.well.y))<=1);
 const available=s.residents.filter(actor=>actor.activity==='WAIT'&&canStartElective(w,actor,{care,water,life,allowCatchmentWorker:true}));
 // Work at the source before sending another worker to the same station.
 // An interruption leaves earned progress available to the next resident.
 const candidates=available.flatMap(actor=>{
  const approach=findWaterStationApproach({snapshot:s,layout,personId:actor.id,
   station:water.config.well,careClosed:careClosedFor(care,actor.id)});
  return approach&&(approach.steps===0||catchmentWorkWindow({hunger:life.hunger[actor.id],...care.needs[actor.id]},approach.steps))?[{actor,...approach}]:[];
 }).sort((a,b)=>a.steps-b.steps||a.actor.id.localeCompare(b.actor.id));
 for(const {actor,tile,steps} of candidates){
  if(steps>0&&onTheWay)return;
  const action=steps===0?{type:'WATER_CATCHMENT_WORK'}:{type:'MOVE_LOCAL',...tile};
  if(submit(w,actor.id,action))return;
 }
}
export function dispatchProperty(w,layout,{shortElectiveActorIds=[],purposeDriven=false}={}){
 const p=w.propertyState();if(!p)return;
 const care=w.careState(),water=w.waterState(),s=snapshot(w),now=s.simMinute;
 // Optional errands must not redirect a resident on a committed job. The
 // borrowed item stays in the resident's inventory until they can return it.
 const canister=p.items['water-canister']?.location;
 const loadedCarrier=water?.canisterWater>0&&canister?.kind==='CARRIED'?canister.id:null;
 const assigned=new Set([p.maintenance?.job?.actorId,p.maintenance?.infrastructure?.equipment?.job?.actorId,loadedCarrier,water?.task?.actorId,w.lifeState()?.supply?.task?.actorId,
  w.livelihoodState()?.active?.actorId,...gardenJobs(w.gardenState?.()).map(j=>j.actorId)]);
 for(const a of s.residents){
  if(!a.localTile||a.localGoal||a.transit||assigned.has(a.id)||shortElectiveActorIds.includes(a.id)||careBusy(care,a.id)||
     w.constructionWorkerOnDuty?.(a.id)||w.marketWorkerOnDuty?.(a.id))continue;
  const n=care?.needs[a.id];if(n?.bladder>=73)continue;
  const current=w.propertyState(),items=Object.values(current.items),history=current.history;
  const borrowed=items.find(it=>{
   if(it.location.kind!=='CARRIED'||it.location.id!==a.id||!['soap','candle'].includes(it.kind))return false;
   const last=latestPropertyMovement(current,it.id);
   return last?.kind==='TAKE'&&last.actorId===a.id&&last.id.startsWith('prop-auto-');
  });
  if(borrowed){
   const take=latestPropertyMovement(current,borrowed.id);
   if(now-take.minute>=20&&walk(w,layout,a.id,cabinetAccess(layout),{interaction:layout.cabinet??null}))submit(w,a.id,{type:'PROPERTY_STORE',itemId:borrowed.id,storageId:'house-cabinet',receiptId:`prop-auto-return-${snapshot(w).worldVersion}`});
   continue;
  }
  // Legacy soap/candle loans have no corresponding use action. Keep
  // recovery/returns intact; do not originate speculative trips in the pilot.
  if(purposeDriven)continue;
  if(items.filter(it=>it.location.kind==='CARRIED'&&it.location.id===a.id).length>=3)continue;
  const hour=Math.floor(now%1440/60),kind=n?.hygiene<=55?'soap':hour>=18&&hour<22?'candle':null;
  if(!kind)continue;
  // A context-specific cooldown, not a global ban on the resident's actions.
  const last=history.findLast(h=>h.actorId===a.id&&h.kind==='TAKE'&&p.items[h.itemId]?.kind===kind);
  if(last&&now-last.minute<180)continue;
  const eligible=items.filter(it=>it.kind===kind&&it.location.kind==='STORAGE'&&it.location.id==='house-cabinet'&&
    (it.access!=='OWNER_ONLY'||it.owner.id===a.id)).sort((a,b)=>a.quantity-b.quantity||a.id.localeCompare(b.id));
  const chosen=eligible[0];if(!chosen)continue;
  if(walk(w,layout,a.id,cabinetAccess(layout),{interaction:layout.cabinet??null}))submit(w,a.id,{type:'PROPERTY_TAKE',itemId:chosen.id,quantity:1,receiptId:`prop-auto-take-${snapshot(w).worldVersion}`});
 }
}
