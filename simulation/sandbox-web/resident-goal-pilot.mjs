/**
 * P5: bounded, opt-in bridge from a PERSONAL goal to an EXISTING canonical intent.
 *
 * This is the first vertical slice, not a replacement for the resident planner.
 * Nourishment, cultivation and opt-in exploration are supported. Proposed steps
 * describe EXISTING PANTRY/EAT/GARDEN/ROAM executors; they do not form a second
 * executable queue or grant any new domain rights.
 * All availability, stock and arrival gates are rechecked by IntentQueue and
 * the WorldStore. The default production runtime does NOT enable the pilot.
 */
import {preferSocialContact} from './social-contact-preference.mjs';
export const GOAL_PILOT_CONTRACT_V1=1;
const FAILED_STAGES=new Set(['FAILED','EXPIRED','INVALIDATED']);
const COOLDOWN_MINUTES=30;
const BASIC_FOOD_KINDS=new Set(['EAT','PANTRY']);
const CULTIVATION_KINDS=new Set(['GARDEN']);
const EXPLORATION_KINDS=new Set(['ROAM']);
const EXPLORE_PAUSE=90;
const EXPLORE_MEMORY=2880;
const validTarget=t=>t&&Number.isSafeInteger(t.x)&&t.x>=0&&Number.isSafeInteger(t.y)&&t.y>=0;
const near=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=2;
/** Shared early veto: avoid route searches while exploration is on cooldown. */
export function explorationCoolingDown(outcomes,personId,simMinute,worldVersion){
 return outcomes.some(e=>e?.personId===personId&&e.kind==='ROAM'&&Number.isSafeInteger(e.updatedAt)&&e.updatedAt<=simMinute&&(
  e.stage==='CONFIRMED'&&validTarget(e.target)&&Number.isSafeInteger(e.evidenceVersion)&&e.evidenceVersion>0&&e.evidenceVersion<=worldVersion&&simMinute-e.updatedAt<EXPLORE_PAUSE||
  ['FAILED','EXPIRED','INVALIDATED','CANCELLED'].includes(e.stage)&&simMinute-e.updatedAt<COOLDOWN_MINUTES));
}
export const GOAL_PILOT_GOALS=Object.freeze(['NOURISH','CULTIVATE','EXPLORE','EARN','STUDY']);
const LEISURE_GOALS=Object.freeze(['RECOVER','CONNECT']);
const STEPS=Object.freeze({
  EAT:Object.freeze(['VERIFY_OWNED_FOOD','EAT_OWNED_FOOD']),
  PANTRY:Object.freeze(['REACH_KNOWN_KITCHEN','TAKE_AVAILABLE_FOOD','EAT_OWNED_FOOD'])
});
// Explanatory milestones, NOT new executable commands. The canonical garden
// policy alone decides actual sites, durations, interruptions and completion.
const GARDEN_STEPS=Object.freeze({
 PLANT:Object.freeze(['REACH_REAL_PLOT','WORK_AT_PLOT','VERIFY_PLANTED']),
 TEND:Object.freeze(['REACH_REAL_PLOT','WORK_AT_PLOT','VERIFY_TENDED']),
 HARVEST:Object.freeze(['REACH_REAL_PLOT','HARVEST_PRODUCE','DELIVER_TO_KITCHEN','VERIFY_STORED']),
 DELIVER:Object.freeze(['COLLECT_REAL_HARVEST','DELIVER_TO_KITCHEN','VERIFY_STORED']),
 SAVE_SEED:Object.freeze(['REACH_KITCHEN','SAVE_SEED_FROM_HARVEST','VERIFY_SEED_SAVED'])
});
const GARDEN_PHASES=new Set(Object.keys(GARDEN_STEPS));

/** Pure, actor-scoped and version-bound. A null proposal never grants a task. */
export function planResidentGoalPilot({opportunities,actor,simMinute,recentOutcomes=[],goalId='NOURISH',reservedKinds=[],includeLeisure=false,readOwnSocialExperience=null}={}){
  if(!actor||typeof actor.id!=='string'||!opportunities||opportunities.personId!==actor.id||
    !Number.isSafeInteger(opportunities.worldVersion)||!Number.isSafeInteger(simMinute)||simMinute<0||
    opportunities.simMinute!==simMinute||opportunities.goalProjection?.worldVersion!==opportunities.worldVersion||
    opportunities.goalProjection?.personId!==actor.id||!Array.isArray(opportunities.choices)||
    !Array.isArray(opportunities.goalProjection.goals)||!Array.isArray(recentOutcomes)||
    !Array.isArray(reservedKinds)||reservedKinds.some(kind=>typeof kind!=='string')||
    !(GOAL_PILOT_GOALS.includes(goalId)||includeLeisure&&LEISURE_GOALS.includes(goalId)))
    throw new TypeError('INVALID_GOAL_PILOT_CONTEXT');
  const base={contractVersion:GOAL_PILOT_CONTRACT_V1,personId:actor.id,
    worldVersion:opportunities.worldVersion,simMinute,goalId};
  const result=(status,proposal=null)=>({...base,status,proposal});
  if(opportunities.choices.some(c=>c?.personId!==actor.id||c.worldVersion!==opportunities.worldVersion))
    throw new TypeError('CROSS_ACTOR_GOAL_PILOT_ACTION');
  if(opportunities.pendingIntent)return result('INTENT_ALREADY_PENDING');
  // Never compete with urgent care or start an optional meal for a busy actor.
  if((actor.bladder??0)>=85||(actor.hygiene??100)<=43)return result('CARE_HAS_PRIORITY');
  if(goalId==='NOURISH'&&(!Number.isFinite(actor.hunger)||actor.hunger<60))return result('NO_FOOD_NEED');
  // Cultivation is voluntary, never a substitute for urgent care or food.
  // The domain eligibility check still applies at registration AND execution.
  if(['CULTIVATE','EXPLORE','EARN','STUDY','RECOVER','CONNECT'].includes(goalId)&&(!Number.isFinite(actor.hunger)||actor.hunger>=78))
    return result('FOOD_HAS_PRIORITY');
  // A shared garden slot is already committed to another resident.
  if(goalId==='CULTIVATE'&&reservedKinds.includes('GARDEN'))
    return result('SHARED_GARDEN_RESERVED');
  if(LEISURE_GOALS.includes(goalId)){
    const kind=goalId==='RECOVER'?'REST':'SOCIAL';
    const goal=opportunities.goalProjection.goals.find(g=>g.goalId===goalId);
    const eligible=opportunities.choices.filter(c=>c.kind===kind&&c.sourceId==='resident'&&c.leisureEligible===true&&goal?.actionIds?.includes(c.id));
    if(!eligible.length||goal?.status!=='POSSIBLE')return result('NO_LEISURE_OPPORTUNITY');
    if(recentOutcomes.some(e=>e.personId===actor.id&&e.kind===kind&&Number.isSafeInteger(e.updatedAt)&&e.updatedAt<=simMinute&&simMinute-e.updatedAt<(e.stage==='CONFIRMED'?180:30)))return result('RECENT_LEISURE');
    const selection=kind==='SOCIAL'?preferSocialContact(eligible,{personId:actor.id,worldVersion:opportunities.worldVersion,simMinute,readOwnExperience:readOwnSocialExperience}):{choice:eligible[0],changed:false};
    const choice=selection.choice;
    const traceId=`goalpilot_leisure_${kind.toLowerCase()}_${actor.id}_${simMinute}_${opportunities.worldVersion}`;
    return result('PROPOSED',{kind,actionId:choice.id,sourceId:choice.sourceId,
      steps:kind==='REST'?['REACH_OWN_REST_POINT','RECOVER_THIRTY_MINUTES','VERIFY_ENERGY_GAIN']:['INVITE_PRESENT_PARTNER','AWAIT_OWN_RESPONSE','VERIFY_COMPLETED_CONTACT'],reasonCodes:[...goal.reasonCodes,...(selection.changed?['OWN_REPEATED_COMPLETED_CONTACT']:[])],
      intent:{kind,personId:actor.id,traceId,...(kind==='SOCIAL'?{partnerId:choice.partnerId}:{})}});
  }
  if(goalId==='STUDY'){
    const goal=opportunities.goalProjection.goals.find(g=>g.goalId==='STUDY');
    const choice=opportunities.choices.find(c=>c.sourceId==='resident'&&c.kind==='STUDY'&&goal?.actionIds?.includes(c.id)&&validTarget(c.studyTarget));
    if(!choice||goal?.status!=='POSSIBLE'||!goal.reasonCodes?.includes('PERSONAL_INTEREST_IN_DISCOVERY'))return result('NO_STUDY_OPPORTUNITY');
    if(recentOutcomes.some(e=>e?.personId===actor.id&&e.kind==='STUDY'&&Number.isSafeInteger(e.updatedAt)&&e.updatedAt<=simMinute&&simMinute-e.updatedAt<COOLDOWN_MINUTES))return result('RECENT_STUDY');
    return result('PROPOSED',{kind:'STUDY',actionId:choice.id,sourceId:choice.sourceId,
      steps:['REACH_REMEMBERED_OBJECT','OBSERVE_THREE_MINUTES','VERIFY_OWN_EXPERIENCE'],reasonCodes:[...goal.reasonCodes],
      intent:{personId:actor.id,kind:'STUDY',target:{...choice.studyTarget},...(choice.studyObjectId?{studyObjectId:choice.studyObjectId}:{}),traceId:`goalpilot_${actor.id}_${simMinute}_${opportunities.worldVersion}`}});
  }
  if(goalId==='EARN'){
    const goal=opportunities.goalProjection.goals.find(g=>g.goalId==='EARN');
    const choice=opportunities.choices.find(c=>c.sourceId==='resident'&&c.kind==='WORK'&&c.discoveryPractice===true&&goal?.actionIds?.includes(c.id));
    if(!choice||goal?.status!=='POSSIBLE'||!goal.reasonCodes?.includes('DISCOVERED_WORK_OPPORTUNITY'))return result('NO_DISCOVERED_WORK_OPPORTUNITY');
    if(reservedKinds.includes('WORK'))return result('SHARED_WORK_RESERVED');
    if(recentOutcomes.some(e=>e?.personId===actor.id&&e.kind==='WORK'&&Number.isSafeInteger(e.updatedAt)&&e.updatedAt<=simMinute&&
      (FAILED_STAGES.has(e.stage)||e.stage==='CANCELLED')&&simMinute-e.updatedAt<COOLDOWN_MINUTES))return result('RECENT_WORK_FAILURE');
    return result('PROPOSED',{kind:'WORK',actionId:choice.id,sourceId:choice.sourceId,
      steps:['REACH_REAL_WORK_DESK','TRY_AVAILABLE_COMMISSION','VERIFY_COMPLETED_WORK'],reasonCodes:[...goal.reasonCodes],
      intent:{personId:actor.id,kind:'WORK',traceId:`goalpilot_${actor.id}_${simMinute}_${opportunities.worldVersion}`}});
  }
  const exploring=goalId==='EXPLORE';
  const kinds=exploring?EXPLORATION_KINDS:goalId==='CULTIVATE'?CULTIVATION_KINDS:BASIC_FOOD_KINDS;
  const unavailable=exploring?'NO_FEASIBLE_EXPLORATION':'NO_FEASIBLE_'+(goalId==='CULTIVATE'?'GARDEN':'FOOD')+'_ACTION';
  const goal=opportunities.goalProjection.goals.find(g=>g.goalId===goalId);
  if(!goal||goal.status!=='POSSIBLE'||!Array.isArray(goal.actionIds)||!goal.actionIds.length)
    return result(unavailable);
  if(exploring){
    // Optional curiosity competes with existing motives; avoid constant roaming.
    // Only the actor's own canonical recent outcomes affect the next decision.
    if(!Number.isFinite(goal.priority)||goal.priority<30)return result('LOW_EXPLORATION_MOTIVE');
    const own=recentOutcomes.filter(e=>e?.personId===actor.id&&e.kind==='ROAM'&&
      Number.isSafeInteger(e.updatedAt)&&e.updatedAt<=simMinute&&simMinute-e.updatedAt<=EXPLORE_MEMORY);
    const choice=opportunities.choices.find(c=>c.sourceId==='resident'&&c.kind==='ROAM'&&goal.actionIds.includes(c.id));
    if(!choice||!Array.isArray(choice.explorationTargets))return result(unavailable);
    const visited=own.filter(e=>e.stage==='CONFIRMED'&&validTarget(e.target)&&
      Number.isSafeInteger(e.evidenceVersion)&&e.evidenceVersion>0&&e.evidenceVersion<=opportunities.worldVersion);
    if(explorationCoolingDown(own,actor.id,simMinute,opportunities.worldVersion))
      return result('RECENT_EXPLORATION');
    const blocked=own.filter(e=>FAILED_STAGES.has(e.stage)&&validTarget(e.target)&&simMinute-e.updatedAt<=180);
    const remembered=Array.isArray(choice.rememberedPlaces)?choice.rememberedPlaces.filter(validTarget):[];
    const novel=t=>choice.curiosityV2===true&&Number.isSafeInteger(t.novelObjectCount)&&t.novelObjectCount>0;
    const targets=choice.explorationTargets.filter(t=>validTarget(t)&&Number.isSafeInteger(t.steps)&&t.steps>=(novel(t)?1:4)&&t.steps<=20&&
      (novel(t)||!visited.some(e=>near(t,e.target))&&!remembered.some(p=>near(t,p)))&&!blocked.some(e=>near(t,e.target)))
      .sort((a,b)=>Number(novel(b))-Number(novel(a))||(novel(a)&&novel(b)?b.novelObjectCount-a.novelObjectCount:0)||a.steps-b.steps||a.y-b.y||a.x-b.x);
    const selected=targets[0];
    if(!selected)return result(unavailable);
    return result('PROPOSED',{kind:'ROAM',actionId:choice.id,sourceId:choice.sourceId,
      steps:['CHOOSE_NEARBY_REACHABLE_TILE','WALK','VERIFY_ARRIVAL'],
      reasonCodes:[...goal.reasonCodes,...(novel(selected)?['CURRENTLY_VISIBLE_UNRECORDED_OBJECT']:[]),...(visited.length?['AVOID_RECENTLY_VISITED_TARGETS']:[]),...(remembered.length?['AVOID_REMEMBERED_PLACES']:[])],
      intent:{personId:actor.id,kind:'ROAM',traceId:`goalpilot_${actor.id}_${simMinute}_${opportunities.worldVersion}`,
        target:{x:selected.x,y:selected.y}}});
  }
  // Never synthesize an action from priority, memory or another person's data.
  const offered=opportunities.choices.filter(c=>c.sourceId==='resident'&&
    kinds.has(c.kind)&&goal.actionIds.includes(c.id));
  const recentFailures=recentOutcomes.filter(e=>e?.personId===actor.id&&kinds.has(e.kind)&&
     FAILED_STAGES.has(e.stage)&&Number.isSafeInteger(e.updatedAt)&&
     e.updatedAt<=simMinute&&simMinute-e.updatedAt<COOLDOWN_MINUTES);
  // A stale food source is not a failed route or a failed meal in general.
  // Bypass only for a currently offered alternative backed by the live catalogue.
  const candidates=offered.filter(c=>!recentFailures.some(e=>!(goalId==='NOURISH'&&
    e.stage==='INVALIDATED'&&['bread','apple'].includes(e.food)&&['bread','apple'].includes(c.food)&&(
      e.kind==='PANTRY'&&e.reason==='PANTRY_EMPTY'&&c.food!==e.food||
      e.kind==='PANTRY'&&e.reason==='PANTRY_SUPERSEDED_BY_OWNED_FOOD'&&c.kind==='EAT'&&c.food!==e.food||
      e.kind==='EAT'&&e.reason==='OWNED_FOOD_GONE'&&(c.food!==e.food||c.kind==='PANTRY')
    ))));
  if(recentFailures.length&&!candidates.length)
    return result(goalId==='CULTIVATE'?'RECENT_GARDEN_FAILURE':'RECENT_FOOD_FAILURE');
  // Prefer eating owned food to a trip; this is a practical cost preference,
  // not a fabricated claim about expected completion.
  candidates.sort((a,b)=>Number(a.kind!=='EAT')-Number(b.kind!=='EAT')||a.id.localeCompare(b.id));
  const choice=candidates[0];
  if(!choice)return result(unavailable);
  if(choice.kind==='GARDEN'&&!GARDEN_PHASES.has(choice.phase))return result('UNSUPPORTED_GARDEN_PHASE');
  const proposedSteps=choice.kind==='GARDEN'?GARDEN_STEPS[choice.phase]:STEPS[choice.kind];
  if(!proposedSteps)return result('UNSUPPORTED_ACTION');
  return result('PROPOSED',{kind:choice.kind,actionId:choice.id,
    sourceId:choice.sourceId,steps:[...proposedSteps],
    ...(choice.kind==='GARDEN'?{phase:choice.phase}:{}),
    reasonCodes:[...goal.reasonCodes],
    // No custom executor or invented target/food. IntentQueue validates
    // and journals the original offer; garden policy alone chooses a plot.
    intent:{personId:actor.id,kind:choice.kind,
      traceId:`goalpilot_${actor.id}_${simMinute}_${opportunities.worldVersion}`}});
}

/**
 * Optional goal arbitration (existing AUTO or opt-in OPEN): personal goals are considered in the order
 * of their already calculated priorities. Ineligible goals are skipped, NOT
 * executed. Nourishment wins ties, and urgent need/care vetoes remain within
 * planResidentGoalPilot and canonical command validation.
 */
export function chooseResidentGoalPilot(context,{includeExploration=false,includeLeisure=false}={}){
  const goalIds=[...(includeExploration?GOAL_PILOT_GOALS:['NOURISH','CULTIVATE']),...(includeLeisure?LEISURE_GOALS:[])];
  const goals=context?.opportunities?.goalProjection?.goals;
  if(!Array.isArray(goals))throw new TypeError('INVALID_GOAL_PILOT_CONTEXT');
  const ranked=goalIds.map(goalId=>({goalId,
    priority:goals.find(g=>g.goalId===goalId)?.priority??-1}))
    .sort((a,b)=>b.priority-a.priority||goalIds.indexOf(a.goalId)-goalIds.indexOf(b.goalId));
  const checked=[];
  for(const {goalId} of ranked){
    const plan=planResidentGoalPilot({...context,goalId,includeLeisure});
    checked.push({goalId,status:plan.status});
    if(plan.status==='PROPOSED')return {...plan,selectionMode:'AUTO',checked};
  }
  return {contractVersion:GOAL_PILOT_CONTRACT_V1,
    personId:context.actor.id,worldVersion:context.opportunities.worldVersion,
    simMinute:context.simMinute,goalId:null,status:'NO_VIABLE_GOAL',
    proposal:null,selectionMode:'AUTO',checked};
}

/**
 * Fair, reproducible ordering for a small opted-in cohort. Rotating every
 * 120 simulated minutes avoids an actor-ID monopoly on shared work slots.
 * It uses canonical simulation time only: no host-clock RNG or second ledger.
 * This never decides a person's motive, eligibility, or task success.
 */
export function orderGoalPilotActors(personIds,simMinute,windowMinutes=120){
 if(!Array.isArray(personIds)||personIds.some(id=>typeof id!=='string')||
   new Set(personIds).size!==personIds.length||!Number.isSafeInteger(simMinute)||simMinute<0||
   !Number.isSafeInteger(windowMinutes)||windowMinutes<1)
   throw new TypeError('INVALID_GOAL_PILOT_SCHEDULE');
 const sorted=[...personIds].sort();
 if(sorted.length<2)return sorted;
 const start=Math.floor(simMinute/windowMinutes)%sorted.length;
 return [...sorted.slice(start),...sorted.slice(0,start)];
}
