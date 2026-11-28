import {canPlanPaidWork} from './paid-work-window.mjs';
import {sharedComputerAvailable} from './maintenance-foresight.mjs';
/** Opportunistic paid research/writing, not a scripted NPC story.
 * Verified minutes require the actual desk.
 */
import {atWorkDesk,chooseWorkDeskApproach,workDeskForLayout} from './livelihood-workstation.mjs';
import {careBusy,careClosedFor} from './care-view.mjs';
import {taskInterruption} from './task-interruption.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';
import {commissionCanBeTaken,commissionRenewalDue} from '../dist/core/domain-livelihood.js';
import {hasReasonForPaidWork,LIVELIHOOD_START_LIMIT_CENTS} from './task-policy-values.mjs';
export {LIVELIHOOD_START_LIMIT_CENTS};
const IGNORE=new Set(['LIVELIHOOD_COMPUTER_UNAVAILABLE','LIVELIHOOD_CANNOT_ACCEPT','LIVELIHOOD_NOT_AT_DESK','LIVELIHOOD_NO_ACTIVE_JOB',
 'LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY',
 'CARE_PERSON_UNAVAILABLE','OFFICE_PERSON_BUSY','FOUNDER_REQUIRED','FOUNDER_MANDATE_REQUIRED','LIVELIHOOD_AUTH_REQUIRED','LIVELIHOOD_CANNOT_AUTHORIZE']);

/** A short, already-started workstation session may finish before a
 * noncritical need, but urgent needs still interrupt it. The grace only
 * applies after verified physical arrival, never to a lengthy trip. */
export function paidWorkInterruption(world,layout,actor){
 if(!actor)return null;
 if(atWorkDesk(layout,actor)&&!careBusy(world.careState(),actor.id)){
  const need=world.careState()?.needs?.[actor.id]??{};
  const hunger=world.lifeState()?.hunger?.[actor.id]??0;
  if(hunger<90&&(need.bladder??0)<92&&(need.hygiene??100)>43)return null;
 }
 return taskInterruption(world,actor.id);
}
function callHost(world,action,unique){
 const version=world.frame().worldVersion;
 return world.livelihoodControl({idempotencyKey:`livelihood-control-${unique}`,
  expectedVersion:version,action});
}
export function refreshLivelihoodOffers(world){
 const livelihood=world.livelihoodState();
 if(!livelihood)return;
 const {simMinute}=world.frame();
 if(livelihood.authorization&&simMinute>=livelihood.authorization.expiresAt){
  callHost(world,{type:'LIVELIHOOD_AUTH_EXPIRE'},`expire-${livelihood.authorization.id}`);return;
 }
 if(commissionRenewalDue(livelihood,simMinute))callHost(world,{type:'LIVELIHOOD_RENEW'},`renew-${simMinute}`);
}
export function dispatchLivelihood(world,layout,{allowNewAssignments=true,preferredActorId=null,incomePilot=false,maintenancePilot=false}={}){
 const l=world.livelihoodState(),household=world.householdState();
 if(!l||!household)return;
 const desk=workDeskForLayout(layout);
 const snapshot=world.frame();
 const equipment=world.propertyState?.()?.maintenance?.infrastructure?.equipment;
 const sharedAvailable=sharedComputerAvailable(equipment);
 const pending=l.active;
 if(pending){
  const actor=snapshot.residents.find(p=>p.id===pending.actorId);
  // Yield rather than cancel: the canonical commission already remembers
  // each verified work minute. Eating / toilet use must be able to finish
  // before this person is routed back to the desk.
  if(paidWorkInterruption(world,layout,actor))return;
  if(!actor?.localTile||actor.transit||actor.localGoal)return;
  if(world.lifeState()?.supply?.task?.actorId===actor.id||world.waterState()?.task?.actorId===actor.id||
     careBusy(world.careState(),actor.id))return;
  // Prefer a feasible alternative for an active commission, but never erase
  // its credited minutes merely because a forecast is pessimistic.
  const sufficient=sharedComputerAvailable(equipment,{maintenancePilot,workMinutes:l.requiredMinutes-pending.creditedMinutes});
  const alternative=maintenancePilot&&!sufficient?chooseWorkDeskApproach({snapshot,layout,personId:actor.id,careClosed:careClosedFor(world.careState(),actor.id),sharedAvailable:false}):null;
  if(atWorkDesk(layout,actor)&&(actor.contextId!=='work'||sharedAvailable&&!alternative)){
   try{callHost(world,{type:'LIVELIHOOD_OBSERVE_V2'},`observe-${pending.id}-${snapshot.simMinute}`)}
   catch(e){if(!IGNORE.has(e.code))throw e;}
   return;
  }
  const approach=alternative??chooseWorkDeskApproach({snapshot,layout,personId:actor.id,
    careClosed:careClosedFor(world.careState(),actor.id),sharedAvailable});
  // Only an actually inaccessible, long-stalled commission is released.
  // A long trip or a break is not a reason to erase verified work.
  if(!approach&&snapshot.simMinute-pending.lastCreditedAt>=180){
   callHost(world,{type:'LIVELIHOOD_CANCEL'},`cancel-${pending.id}`);return;
  }
  if(approach&&approach.steps>0){
   try{world.npc(actor.id).submit({idempotencyKey:`livelihood-workwalk-${pending.id}-${snapshot.worldVersion}`,
      expectedVersion:snapshot.worldVersion,
      action:{type:'MOVE_LOCAL',actorId:actor.id,...approach.tile}})}
   catch(e){if(!IGNORE.has(e.code))throw e;}
  }
  return;
 }
 // The possibility exists even when nobody takes it. Financial pressure and
 // personality affect the choice, but no resident is assigned a permanent job.
 if(!allowNewAssignments||l.availableOffers===0||!desk)return;
 const care=world.careState(),water=world.waterState(),life=world.lifeState();
 const market=world.localMarketState?.();
  const cottage=world.cottageState?.();
 const candidates=snapshot.residents.filter(p=>(!preferredActorId||p.id===preferredActorId)&&
   hasReasonForPaidWork(household,market,p.id,cottage,{adaptive:!!world.gardenState?.()?.advanced,residentCount:snapshot.residents.length-(cottage?.residentId?1:0),livelihood:l,simMinute:snapshot.simMinute,incomePilot})&&canStartElective(world,p,{life,care,water})&&
   commissionCanBeTaken(l,p.id,snapshot.simMinute))
  .map(p=>{
   const traits=world.npc(p.id).personality()?.traits??{};
   return {...p,motivation:(traits.curiosity??0)+(traits.persistence??0),
     distance:Math.abs(p.localTile.x-desk.x)+Math.abs(p.localTile.y-desk.y)};
  }).sort((a,b)=>b.motivation-a.motivation||a.distance-b.distance||a.id.localeCompare(b.id));
 for(const p of candidates){
  const approach=chooseWorkDeskApproach({snapshot,layout,personId:p.id,
    careClosed:careClosedFor(care,p.id),sharedAvailable:sharedComputerAvailable(equipment,{maintenancePilot})});
  if(!approach||!commissionCanBeTaken(l,p.id,snapshot.simMinute,approach.steps)||!canPlanPaidWork(world,p,approach.steps,l.requiredMinutes))continue;
  try{
   const authority=world.founderAuthorityState?.();
   if(authority&&!l.authorization){
    // A plausible willing worker exists, but cannot contract with the outside.
    // Founders independently volunteer for the administrative decision.
    const founders=snapshot.residents.filter(f=>authority.founderIds.includes(f.id)&&f.activity==='WAIT'&&
     canStartElective(world,f,{life,care,water})).map(f=>{
      const t=world.npc(f.id).personality()?.traits;
      return {id:f.id,score:t?t.initiative+t.persistence-t.quietPreference:-Infinity};
     }).filter(f=>f.score>=5).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    const authorized=founders.find(f=>(authority.mandates[f.id]?.EXTERNAL_WORK??-1)>snapshot.simMinute);
    if(authorized){
     world.npc(authorized.id).submit({idempotencyKey:`livelihood-authorize-${authorized.id}-${snapshot.worldVersion}`,
      expectedVersion:snapshot.worldVersion,action:{type:'LIVELIHOOD_AUTHORIZE',actorId:authorized.id}});
    }else if(founders.length){
     const id=founders[0].id;
     world.npc(id).submit({idempotencyKey:`livelihood-mandate-${id}-${snapshot.worldVersion}`,expectedVersion:snapshot.worldVersion,
      action:{type:'FOUNDER_MANDATE_SET',actorId:id,scope:'EXTERNAL_WORK',expiresAt:snapshot.simMinute+60}});
    }
    return;
   }
   if(authority&&l.authorization.expiresAt<=snapshot.simMinute)return;
   world.npc(p.id).submit({idempotencyKey:`livelihood-accept-${p.id}-${snapshot.worldVersion}`,
    expectedVersion:snapshot.worldVersion,action:authority?{type:'LIVELIHOOD_CLAIM',actorId:p.id,authorizationId:l.authorization.id}:{type:'LIVELIHOOD_ACCEPT',actorId:p.id}});
   return;
  }catch(e){if(!IGNORE.has(e.code))throw e;}
 }
}
