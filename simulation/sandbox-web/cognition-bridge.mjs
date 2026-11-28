import {gardenActorJob,gardenJobs,availableGardenRecipes,GARDEN_COOK_TIMES,gardenCrop,gardenCropId} from '../dist/core/domain-garden.js';
/** Cognition bridge: the world engine's contract with the external mind service.
 *
 * The mind (separate Node.js multi-provider adapter) may only
 *   1. read a bounded perception bundle (facts the residents can actually know),
 *   2. register *intentions* chosen from physically feasible options, and
 *   3. journal its reasoning trail through the canonical COGNITION_RECORD action.
 * Every intention is re-validated at execution time against the live world;
 * no model may write a tile, a resource, a need or an event directly.
 */
import {previewRoute} from './route-preview.mjs';
import {chooseWorkDeskApproach,workDeskForLayout} from './livelihood-workstation.mjs';
import {hasReasonForPaidWork} from './task-policy-values.mjs';
import {chooseFoodApproach,findFoodApproach} from './food-approach.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {careBusy,careClosedFor,careOccupants} from './care-view.mjs';
import {gardenOpportunity,primaryNeed,canStartElective} from './resident-task-arbiter.mjs';
import {commissionCanBeTaken,livelihoodCompletionCount} from '../dist/core/domain-livelihood.js';
import {listTradeDeliberationChoices} from './trade-deliberation.mjs';
import {listConstructionChoices,projectConstruction} from './construction-policy.mjs';
import {listMarketVolunteerChoices,projectLocalMarket} from './local-market-policy.mjs';
import {actionChoices,blockedRouteHelp,routeFailure,ROUTE_RETRIED} from './resident-controller.mjs';
import {projectResidentOpportunities} from './resident-opportunities.mjs';
import {projectResidentGoals,recentChoiceOutcome} from './resident-goals.mjs';
import {projectResidentInventory} from './logistics-capabilities.mjs';
import {hasStructuredLandmarkEvidence,isStructuredLandmarkExperience} from '../dist/core/house-experience.js';

import {LEISURE_REST_V2_MAX_MINUTES} from '../dist/core/domain-cognition.js';
import {directSight} from '../dist/core/domain-local-space.js';
import {recallResidentInterests,rankStudyCandidates} from './resident-interests.mjs';
import {studyStartAllowed} from './activity-coordination.mjs';
import {explorationCoolingDown} from './resident-goal-pilot.mjs';
import {STUDY_CAPABILITIES_V1,structuredStudyDiscovery,alreadyStudied} from '../dist/core/study-capabilities.js';

export const leisureRest=intent=>intent?.kind==='REST'&&intent.traceId?.startsWith('goalpilot_leisure_rest_');
export const leisureSocial=intent=>intent?.kind==='SOCIAL'&&intent.traceId?.startsWith('goalpilot_leisure_social_');
const restProgress=reason=>/^LEISURE_REST_V([12])_(\d+)_(\d+)$/.exec(reason??'');
/** Host preflight only; canonical recovery and contact rules remain authoritative. */
export function leisureOffers(world,layout,personId,choices){
 const snap=world.frame(),actor=snap.residents.find(a=>a.id===personId),audit=world.activityAuditState().actors;
 const own=audit[personId],pending=world.cognitionState()?.intentLedger?.pending??{};
 if(!own||!actor?.localTile||own.contact||own.action||own.task||!canStartElective(world,actor))return [];
 const now=snap.simMinute,day=now%1440;
 const ledger=world.npc(personId).contactHistory(),local=world.localSpaceState();
 return choices.flatMap(c=>{
  if(c.kind==='REST'){
   if(day<420||day>=1290||own.energy<43||own.energy>65)return [];
   const bed=layout.bedAnchors.find(b=>b.personId===personId||b.id===`home-bed-${personId}`);
   const route=bed&&reachable(snap,layout,world.careState(),personId,bed);
   return own.rest==='DAY_RECOVERY'||route&&route.steps<=20?[{...c,leisureEligible:true}]:[];
  }
  if(c.kind!=='SOCIAL'||own.social>=75||own.rest||world.constructionWorkerBlock(personId)!==null)return [];
  const other=snap.residents.find(a=>a.id===c.partnerId),peer=audit[c.partnerId];
  if(!other?.localTile||!peer||peer.rest||peer.contact||peer.action||peer.task||pending[c.partnerId]||!canStartElective(world,other)||world.constructionWorkerBlock(c.partnerId)!==null||actor.contextId!==other.contextId||
     Math.abs(actor.localTile.x-other.localTile.x)+Math.abs(actor.localTile.y-other.localTile.y)>3||!directSight({localSpace:local},actor.localTile,other.localTile))return [];
  if([actor.localTile,other.localTile].some(t=>roomAt(layout,t)?.private||['bath','wc','vacant'].includes(roomAt(layout,t)?.kind)))return [];
  if(ledger.some(r=>r.initiatorId===c.partnerId||r.recipientId===c.partnerId?['INVITED','ACCEPTED'].includes(r.status)||now-(r.endedAt??r.repliedAt??r.invitedAt)<90:false))return [];
  if(world.npc(personId).contactBoundary(c.partnerId)?.stance==='WITHDRAWN'||world.npc(personId).evaluateContact(c.partnerId).choice!=='ACCEPTED')return [];
  return [{...c,leisureEligible:true}];
 });
}
export const INTENT_KINDS=Object.freeze(['GARDEN','WORK','ROAM','REST','SOCIAL','PANTRY','EAT','STUDY','COOK','MAINTAIN','NONE']);
const INTENT_TTL_MINUTES=30;
const WORK_INTENT_TTL_MINUTES=720;
const PANTRY_TTL_MINUTES=180; // a distant kitchen must be reachable without expiring en route
const HEARTBEAT_TTL_MS=150_000;
const neighbours=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]];
const gardenDescriptions={PLANT:'Ein erreichbares Beet bepflanzen.',TEND:'Ein erreichbares Beet pflegen.',
  HARVEST:'Ein reifes Beet ernten und den Ertrag zur Küche bringen.',DELIVER:'Den Ertrag am Beet abholen und zur Küche bringen.',
  SAVE_SEED:'In der Gemeinschaftsküche eine Gemüseportion für neues Saatgut zurücklegen.'};

const reachable=(snapshot,layout,care,personId,target)=>{
  const route=previewRoute({snapshot,layout,personId,target,careClosed:careClosedFor(care,personId)});
  return route.status==='AT_TARGET'||route.status==='REACHABLE'?route:null;
};
export function roomAt(layout,tile){
  if(!tile)return null;
  const room=layout.floors.find(r=>tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h);
  if(room)return {id:room.id,title:room.title,kind:room.kind,contextId:room.contextId,private:room.kind==='private',residentId:room.residentId??null};
  const yard=layout.sharedRooms.find(r=>r.kind==='yard');
  if(yard&&tile.y>=yard.y)return {id:yard.id,title:yard.title,kind:'yard',contextId:yard.contextId,private:false,residentId:null};
  return {id:'hallway',title:'Flur',kind:'hallway',contextId:'street',private:false,residentId:null};
}
const busyFlags=(world,care,life,actor)=>({
  care:careBusy(care,actor.id),
  water:world.waterState()?.task?.actorId===actor.id,
  supply:life?.supply?.task?.actorId===actor.id,
  garden:!!gardenActorJob(world.gardenState(),actor.id),
  work:world.livelihoodState()?.active?.actorId===actor.id,
  construction:world.constructionWorkerOnDuty?.(actor.id)===true,
  market:world.marketWorkerOnDuty?.(actor.id)===true,
  moving:!!actor.transit||!!actor.localGoal
});
const isFree=(flags)=>!Object.values(flags).some(Boolean);

/** Shared equipment target selection for optional MAINTAIN intentions. */
export function maintainEquipmentChoice(world,layout,personId){
  const p=world.propertyState?.(),m=p?.maintenance,eq=m?.infrastructure?.equipment;
  if(!m||!eq||m.job||eq.job||world.cottageState?.()?.residentId===personId)return null;
  const s=world.frame(),actor=s.residents.find(r=>r.id===personId);
  if(!actor?.localTile)return null;
  const care=world.careState(),careClosed=careClosedFor(care,personId);
  const water=world.waterState(),well=water?.config?.well;
  const fridge=world.lifeState()?.fridge;
  const pumpZone=well&&layout.regions?.find(r=>well.x>=r.x&&well.x<r.x+r.w&&well.y>=r.y&&well.y<r.y+r.h);
  const pumpTarget=pumpZone?{...well,contextId:pumpZone.contextId}:null;
  const station=layout.points?.find(pt=>pt.id==='house-workbench');
  const candidates=['workbench','stove','pump','computer'].filter(k=>
    typeof eq.condition?.[k]==='number'&&eq.condition[k]<=60&&
    (k!=='stove'||(fridge&&!world.gardenState()?.cooking?.session))&&
    (k!=='workbench'||(station&&!Object.values(p.workshop?.jobs??{}).some(j=>j.structureId==='house-workbench')))&&
    (k!=='pump'||(pumpTarget&&(!water?.task||!['SOURCE','PUMP'].includes(water.task.phase))))&&
    (k!=='computer'||(() => {try{return !!workDeskForLayout(layout);}catch{return false;}})())
  ).sort((a,b)=>((a==='pump'&&water?.block==='PUMP_UNAVAILABLE')?-1:(b==='pump'&&water?.block==='PUMP_UNAVAILABLE')?1:eq.condition[a]-eq.condition[b]));
  for(const equipment of candidates){
    if(equipment==='workbench'){
      const route=reachable(s,layout,care,personId,station);
      if(route)return {equipment,target:{x:station.x,y:station.y},steps:route.steps,
        present:actor.contextId===station.contextId&&actor.localTile.x===station.x&&actor.localTile.y===station.y};
    }else if(equipment==='computer'){
      const approach=chooseWorkDeskApproach({snapshot:s,layout,personId,careClosed,sharedAvailable:true,sharedOnly:true});
      if(approach)return {equipment,target:approach.tile,steps:approach.steps,present:approach.steps===0};
    }else if(equipment==='stove'){
      const approach=findFoodApproach({snapshot:s,layout,personId,fridge,careClosed});
      if(approach)return {equipment,target:approach.target,steps:approach.steps,
        present:actor.contextId===fridge.contextId&&Math.max(Math.abs(actor.localTile.x-fridge.x),Math.abs(actor.localTile.y-fridge.y))<=1};
    }else if(equipment==='pump'){
      const approach=findWaterStationApproach({snapshot:s,layout,personId,station:pumpTarget,careClosed});
      if(approach)return {equipment,target:approach.tile,steps:approach.steps,
        present:actor.contextId===pumpTarget.contextId&&Math.max(Math.abs(actor.localTile.x-pumpTarget.x),Math.abs(actor.localTile.y-pumpTarget.y))<=1};
    }
  }
  return null;
}

/** Physically feasible elective activities right now (no private memories, no hidden state). */
export function listResidentChoices(world,layout,personId=null){
  const s=world.frame(), life=world.lifeState(),garden=world.gardenState();
  const livelihoods=world.livelihoodState(),house=world.householdState(),care=world.careState();
  const market=world.localMarketState?.();
  if(!life||!garden||!livelihoods||!house)return [];
  const options=[];
  for(const actor of s.residents){
    // The Mind reads the offers of ONE actor. Avoid evaluating every other
    // resident's routes and needs for each separate Mind request.
    if(personId!==null&&actor.id!==personId)continue;
    const flags=busyFlags(world,care,life,actor);
    if(!actor.localTile||!isFree(flags))continue;
    const hunger=life.hunger[actor.id]??0;
    const held=life.residents[actor.id]?.inventory;
    const owned=held?.bread>0?'bread':held?.apple>0?'apple':null;
    // Proactive food options before the deterministic emergency food threshold.
    // Both actions still go through the canonical LIFE_TAKE / LIFE_EAT authorization.
    if(hunger>=60&&owned)options.push({id:`EAT:${actor.id}`,personId:actor.id,kind:'EAT',food:owned,
      description:`Eigenes ${owned==='bread'?'Brot':'Obst'} essen, tatsächlich aus dem Inventar.`});
    if(hunger>=60&&!owned){
      const food=life.fridge.stock.bread>0?'bread':life.fridge.stock.apple>0?'apple':null;
      if(food&&chooseFoodApproach({snapshot:s,layout,personId:actor.id,fridge:life.fridge}))
        options.push({id:`PANTRY:${actor.id}`,personId:actor.id,kind:'PANTRY',food,
          description:'Zur bekannten Gemeinschaftsküche gehen, Vorrat prüfen, Lebensmittel nehmen und essen.'});
    }
    if(primaryNeed({hunger,bladder:care?.needs?.[actor.id]?.bladder??0,
      hygiene:care?.needs?.[actor.id]?.hygiene??100}))continue; // urgent basic needs outrank optional activity
    const task=gardenOpportunity({snapshot:s,layout,actor,garden,life,care});
    if(task)
      options.push({id:`GARDEN:${actor.id}`,personId:actor.id,kind:'GARDEN',
        phase:task.phase,description:gardenDescriptions[task.phase]});
    const cottage=world.cottageState?.();
    if(hasReasonForPaidWork(house,market,actor.id,cottage,{adaptive:!!garden.advanced,residentCount:s.residents.length-(cottage?.residentId?1:0),livelihood:livelihoods,simMinute:s.simMinute})&&commissionCanBeTaken(livelihoods,actor.id,s.simMinute)){
      const e=world.propertyState?.()?.maintenance?.infrastructure?.equipment;
      const desk=chooseWorkDeskApproach({snapshot:s,layout,personId:actor.id,careClosed:careClosedFor(care,actor.id),sharedAvailable:e?.condition.computer===undefined||e.condition.computer>0&&e.job?.equipment!=='computer'});
      if(desk&&commissionCanBeTaken(livelihoods,actor.id,s.simMinute,desk.steps))
        options.push({id:`WORK:${actor.id}`,personId:actor.id,kind:'WORK',
          description:`Bezahlter Auftrag am Gemeinschaftsschreibtisch (25 bestätigte Minuten, 24 €)${livelihoods.recurring?', fällig bis Tagesende':''}.`});
    }
    options.push({id:`ROAM:${actor.id}`,personId:actor.id,kind:'ROAM',
      description:'Ein erreichbares, erlaubtes Feld im Haus oder Hof aufsuchen (x/y angeben).'});
    options.push({id:`REST:${actor.id}`,personId:actor.id,kind:'REST',
      description:'Ins eigene Zimmer zurückziehen und ausruhen.'});
    // COOK: offer when cooking is enabled, stove free, recipe available (condition ok), and kitchen reachable.
    if(garden?.cooking&&!garden.cooking.session&&cottage?.residentId!==actor.id&&life.fridge){
      const eqState=world.propertyState?.()?.maintenance?.infrastructure?.equipment;
      const stoveFree=!eqState?.job;
      const recipes=availableGardenRecipes(garden,hunger).filter(r=>!eqState||(eqState.condition?.stove??100)>=GARDEN_COOK_TIMES[r][1]);
      if(stoveFree&&recipes.length>0&&chooseFoodApproach({snapshot:s,layout,personId:actor.id,fridge:life.fridge,careClosed:careClosedFor(care,actor.id)}))
        options.push({id:`COOK:${actor.id}`,personId:actor.id,kind:'COOK',recipes,
          description:`In der Gemeinschaftsküche kochen – verfügbare Gerichte: ${recipes.join(', ')}.`});
    }
    // MAINTAIN: offer when shared equipment is worn and reachable for elective maintenance.
    const eqChoice=maintainEquipmentChoice(world,layout,actor.id);
    if(eqChoice)
      options.push({id:`MAINTAIN:${actor.id}`,personId:actor.id,kind:'MAINTAIN',equipment:eqChoice.equipment,
        description:`Wartungsarbeit an Gemeinschaftsausstattung (${eqChoice.equipment}, Zustand ≤ 60 %).`});
    for(const other of s.residents)if(other.id!==actor.id&&other.localTile&&!other.transit)
      options.push({id:`SOCIAL:${actor.id}:${other.id}`,personId:actor.id,kind:'SOCIAL',partnerId:other.id,
        description:`Zu ${other.name} gehen und Zeit zusammen verbringen.`});
  }
  return options;
}

/**
 * Actor-scoped read view composed from the four already-authorized providers.
 * Every submitted action still needs fresh WorldStore validation.
 */
// Limited local investigation, not a world survey. Offer only nearby, currently
// reachable shared tiles; actual movement remains subject to the canonical queue.
/** Named, semantically meaningful exploration waypoints for the Mind 2.0 ROAM prompt.
 * Each entry carries an `id` with the `roam:` prefix so the Mind response can
 * reference it by name and the route resolver can match it unambiguously.
 * Falls back to the grid-distance scan when no named target is reachable.
 */
const NAMED_ROAM_WAYPOINTS=[
 {id:'roam:courtyard-well',  label:'Brunnen im Hof',      pointId:'courtyard-well'},
 {id:'roam:east-garden',     label:'Östlicher Garten',     pointId:'east-garden'},
 {id:'roam:west-garden',     label:'Westlicher Garten',    pointId:'west-garden'},
 {id:'roam:living-room',     label:'Gemeinschaftsraum',    pointId:'living-room'},
 {id:'roam:kitchen',         label:'Gemeinschaftsküche',   pointId:'kitchen'},
 {id:'roam:work-desk',       label:'Gemeinschaftsschreibtisch', pointId:'house-workbench'},
 {id:'roam:market-stand',    label:'Marktstand',           pointId:'market-stand'},
];
function localExplorationTargets(snapshot,layout,care,personId){
 const origin=snapshot.residents.find(r=>r.id===personId)?.localTile;
 if(!origin)return [];
 const targets=[];
 // Named waypoints take priority – they give the Mind concrete, human-readable goals.
 for(const waypoint of NAMED_ROAM_WAYPOINTS){
  const pt=layout.points?.find(p=>p.id===waypoint.pointId||p.id===waypoint.id.slice(5));
  if(!pt)continue;
  const room=roomAt(layout,pt);
  if(['bath','wc','vacant'].includes(room?.kind)||room?.private&&room.residentId!==personId)continue;
  const route=reachable(snapshot,layout,care,personId,pt);
  if(route?.status==='REACHABLE'&&route.steps>=2&&route.steps<=24)
   targets.push({x:pt.x,y:pt.y,steps:route.steps,id:waypoint.id,label:waypoint.label});
 }
 // Grid-distance scan fills in when named waypoints are sparse or unreachable.
 for(const distance of [4,7])for(const [dx,dy] of neighbours){
  const target={x:origin.x+dx*distance,y:origin.y+dy*distance};
  if(target.x<0||target.y<0||target.x>=layout.width||target.y>=layout.height)continue;
  const room=roomAt(layout,target);
  if(['bath','wc','vacant'].includes(room?.kind)||room?.private&&room.residentId!==personId)continue;
  const route=reachable(snapshot,layout,care,personId,target);
  if(route?.status==='REACHABLE'&&route.steps>=4&&route.steps<=20)
   targets.push({...target,steps:route.steps});
 }
 return targets;
}
/** Optional curiosity pilot: only currently visible, not yet recorded landmarks
 * may bias exploration. The existing arrival validator creates all memories. */
export function visibleNovelExplorationTargets({snapshot,layout,care,personId,local,records}){
 const actor=snapshot.residents.find(r=>r.id===personId),origin=actor?.localTile;
 if(!origin||!local?.config?.perception)return [];
 const state={localSpace:local},radius=local.config.perception.radiusTiles;
 const visible=(from,mark)=>Math.abs(from.x-mark.x)+Math.abs(from.y-mark.y)<=radius&&directSight(state,from,mark);
 const targets=new Map();
 for(const c of STUDY_CAPABILITIES_V1){
  const mark=local.config.autonomy?.landmarks?.find(p=>p.id===c.id&&p.contextId===c.contextId);
  if(!mark||actor.contextId!==c.contextId||!visible(origin,mark)||roomAt(layout,mark)?.private||
   records.some(m=>structuredStudyDiscovery(m,personId,snapshot.simMinute,c.id)))continue;
  // Nearby standing tiles only; don't disclose an unseen object or grant access.
  for(const [dx,dy] of neighbours){
   const t={x:origin.x+dx,y:origin.y+dy},room=roomAt(layout,t);
   if(room?.private||room?.contextId!==c.contextId||!visible(t,mark))continue;
   const route=reachable(snapshot,layout,care,personId,t);
   if(route?.status!=='REACHABLE'||route.steps>4)continue;
   const key=`${t.x}:${t.y}`,prior=targets.get(key);
   targets.set(key,{...t,steps:route.steps,novelObjectCount:(prior?.novelObjectCount??0)+1});
  }
 }
 return [...targets.values()];
}

/** Actor-bound projection from actual private, confirmed episodic memories.
 * Used only by the optional exploration planner, not public opportunities. */
export function recallExplorationPlaces(npc,personId,simMinute){
 return npc.recall({query:'erkundung',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false})
  .map(({memory:m})=>m).filter(m=>m.ownerId===personId&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&
    typeof m.sourceEventId==='string'&&m.sourceEventId&&/^alltag:erkundung:\d+:\d+$/.test(m.topic)&&
    Number.isSafeInteger(m.at)&&m.at<=simMinute&&simMinute-m.at<=2880)
  .map(m=>{const [, ,x,y]=m.topic.split(':');return {x:Number(x),y:Number(y)};});
}
/** A remembered sight of the shared workshop can motivate trying its existing
 * paid desk work. This is a hypothesis, never proof of a skill or entitlement.
 * V4 uses canonical entity references. Legacy V3 episodes retain their exact
 * historical summary format; a structured record never falls back to prose.
 */
function workshopDiscovery(npc,layout,personId,simMinute){
 const landmark=layout.points?.find(p=>p.id==='house-workbench'&&p.contextId==='work');
 const room=landmark&&roomAt(layout,landmark);
 if(!room||room.private||room.kind==='hallway')return null;
 const episodes=npc.recall({query:'erkundung',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false})
  .map(({memory:m})=>m).filter(m=>m.ownerId===personId&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&
   m.knowledgeType==='EXPERIENCED'&&m.outcome==='COMPLETED'&&typeof m.sourceEventId==='string'&&m.sourceEventId&&
   typeof m.perceptionEventId==='string'&&m.perceptionEventId&&m.contextId==='work'&&
   Number.isSafeInteger(m.at)&&m.at<=simMinute&&simMinute-m.at<=2880);
 const remembered=episodes.filter(m=>{
  const match=/^alltag:erkundung:(\d+):(\d+)$/.exec(m.topic);
  if(!match)return false;
  const [x,y]=match.slice(1).map(Number);
  if(roomAt(layout,{x,y})?.id!==room.id)return false;
  if(isStructuredLandmarkExperience(m))return hasStructuredLandmarkEvidence(m,landmark.id);
  const prefix=`Ich war bei (${x},${y}) im Bereich work. Sichtbare Orientierungspunkte: `;
  if(typeof m.summary!=='string'||!m.summary.startsWith(prefix)||!m.summary.endsWith('.'))return false;
  const ids=m.summary.slice(prefix.length,-1).split(', ');
  return ids.length<=3&&ids.includes(landmark.id)&&ids.every(id=>/^[A-Za-z0-9_-]+$/.test(id));
 }).sort((a,b)=>b.at-a.at)[0];
 if(!remembered)return null;
 const [, ,x,y]=remembered.topic.split(':');
 return {at:remembered.at,target:{x:Number(x),y:Number(y)}};
}
export function recallWorkshopDiscovery(npc,layout,personId,simMinute){
 const remembered=workshopDiscovery(npc,layout,personId,simMinute);
 if(!remembered)return null;
 const practiced=npc.recall({query:'arbeit bezahlt',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false})
  .some(({memory:m})=>m.ownerId===personId&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&
   m.knowledgeType==='EXPERIENCED'&&m.topic==='alltag:arbeit:bezahlt'&&m.outcome==='COMPLETED'&&m.sourceEventId&&
   Number.isSafeInteger(m.at)&&m.at>=remembered.at&&m.at<=simMinute);
 return practiced?null:{at:remembered.at};
}
/** Only owned, structured discoveries may activate the shared catalogue.
 * Reachability and actual observation are checked again by the world. */
export function recallStudyCandidates(npc,layout,personId,simMinute,radius=7,{allTargets=false}={}){
 const records=npc.recall({query:'erkundung',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(({memory})=>memory);
 const studies=npc.recall({query:'interesse',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(({memory})=>memory);
 return STUDY_CAPABILITIES_V1.flatMap(c=>{
  const mark=layout.points?.find(p=>p.id===c.id&&p.contextId===c.contextId),room=mark&&roomAt(layout,mark);
  if(!room||room.private||room.kind==='hallway')return [];
  const candidates=records.flatMap(m=>{const target=structuredStudyDiscovery(m,personId,simMinute,c.id);
   return target&&roomAt(layout,target)?.id===room.id&&Math.abs(mark.x-target.x)+Math.abs(mark.y-target.y)<=radius?[{at:m.at,target,objectId:c.id,label:c.label}]:[];});
  const latest=candidates.sort((a,b)=>b.at-a.at)[0];
  return latest&&!alreadyStudied(studies,personId,simMinute,c.id,latest.at)?(allTargets?candidates.filter(cand=>!alreadyStudied(studies,personId,simMinute,c.id,cand.at)):[latest]):[];
 }).sort((a,b)=>b.at-a.at||a.objectId.localeCompare(b.objectId));
}
export function listActorOpportunities(world,layout,personId,{includeExplorationTargets=false,includeDiscoveryPractice=false,includeStudy=false,curiosityV2=false,coordinateActivities=false,includeLeisure=false,includeInterests=false}={}){
 const s=world.frame();
 if(!s.residents.some(r=>r.id===personId))throw new TypeError('UNKNOWN_RESIDENT_OPPORTUNITIES');
 const view=projectResidentOpportunities({
  personId,worldVersion:s.worldVersion,simMinute:s.simMinute,
  reservation:world.cognitionState()?.intentLedger?.pending?.[personId]??null,
  sources:[
   {id:'resident',choices:listResidentChoices(world,layout,personId)},
   {id:'trade',choices:listTradeDeliberationChoices(world,personId)},
   {id:'construction',choices:listConstructionChoices(world,layout,personId)},
   {id:'market',choices:listMarketVolunteerChoices(world,layout,personId)}
  ]
 });
 // Derive goals only from this resident's needs, actual offers and verified
 // personal episodes. The view exposes reason codes, never raw memories.
 const life=world.lifeState(),care=world.careState(),npc=world.npc(personId);
 // Identical recall queries inside this synchronous, read-only projection share
 // the same detached records. No cache survives an actor decision or world tick.
 const recalled=new Map();
 const decisionMemory={recall(options){
  const key=JSON.stringify(options);
  if(!recalled.has(key))recalled.set(key,npc.recall(options));
  return recalled.get(key);
 }};
 const actor={id:personId,traits:npc.personality()?.traits??{},
  hunger:life?.hunger?.[personId]??null,
  bladder:care?.needs?.[personId]?.bladder??null,
  hygiene:care?.needs?.[personId]?.hygiene??null};
 if(includeLeisure){const own=world.activityAuditState().actors[personId];actor.energy=own?.energy;actor.social=own?.social;}
 const memories=decisionMemory.recall({limit:5,includeUnconfirmed:false}).map(({memory})=>memory);
 const outcomes=(world.cognitionState()?.intentLedger?.recent??[])
  .filter(entry=>entry.personId===personId).slice(-12);
 const explorationReady=includeExplorationTargets&&(!curiosityV2||!explorationCoolingDown(outcomes,personId,s.simMinute,s.worldVersion));
 const rememberedPlaces=explorationReady?recallExplorationPlaces(decisionMemory,personId,s.simMinute):[];
 const discovery=includeDiscoveryPractice&&view.choices.some(c=>c.sourceId==='resident'&&c.kind==='WORK')?recallWorkshopDiscovery(decisionMemory,layout,personId,s.simMinute):null;
 const alreadyWorked=discovery&&(world.livelihoodState()?.completed??[]).some(r=>r.actorId===personId&&r.completedAt>=discovery.at);
 const studyFeasible=includeStudy&&(!coordinateActivities||studyStartAllowed(world,personId))&&canStartElective(world,s.residents.find(r=>r.id===personId));
 const interests=includeInterests&&studyFeasible?recallResidentInterests(decisionMemory,personId,s.simMinute):null;
 const mayStudy=studyFeasible&&((actor.traits.curiosity??0)>=6||Object.values(interests??{}).some(i=>i.influence>0));
 const reachableStudy=study=>{const route=reachable(s,layout,care,personId,study.target);return route&&(route.steps??0)<=20;};
 const local=curiosityV2?world.localSpaceState():null;
 const candidateStudies=mayStudy?recallStudyCandidates(decisionMemory,layout,personId,s.simMinute,local?.config?.perception?.radiusTiles??world.localSpaceState()?.config?.perception?.radiusTiles??2,{allTargets:curiosityV2}):[];
 const feasibleStudies=curiosityV2?candidateStudies.flatMap(candidate=>{
  if((actor.traits.curiosity??0)<6&&!(interests?.[candidate.objectId]?.influence>0))return [];
  const mark=local?.config.autonomy?.landmarks?.find(p=>p.id===candidate.objectId);
  if(!mark||!directSight({localSpace:local},candidate.target,mark)||outcomes.some(o=>o.kind==='STUDY'&&o.studyObjectId===candidate.objectId&&o.target?.x===candidate.target.x&&o.target?.y===candidate.target.y&&['FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(o.stage)&&s.simMinute-o.updatedAt>=0&&s.simMinute-o.updatedAt<180))return [];
  const route=reachable(s,layout,care,personId,candidate.target);
  return route&&route.steps<=20?[{...candidate,steps:route.steps}]:[];
 }):[];
 let study=curiosityV2?(interests?rankStudyCandidates(feasibleStudies,interests):feasibleStudies.sort((a,b)=>a.steps-b.steps||b.at-a.at||a.objectId.localeCompare(b.objectId)))[0]:candidateStudies.find(reachableStudy);

 // Only historical non-structured workshop episodes may use the legacy path.
 if(mayStudy&&!study&&!curiosityV2){
  const legacy=workshopDiscovery(decisionMemory,layout,personId,s.simMinute);
  const structured=legacy&&decisionMemory.recall({query:'erkundung',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).some(({memory:m})=>m.at===legacy.at&&m.topic===`alltag:erkundung:${legacy.target.x}:${legacy.target.y}`&&isStructuredLandmarkExperience(m));
  const studied=legacy&&decisionMemory.recall({query:'interesse werkbank',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).some(({memory:m})=>m.ownerId===personId&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&m.topic==='alltag:interesse:werkbank'&&m.sourceEventId&&m.at>=legacy.at&&m.at<=s.simMinute);
  if(legacy&&!structured&&!studied&&reachableStudy(legacy))study={...legacy,label:'Werkbank'};
 }
 const explorationTargets=explorationReady&&view.choices.some(c=>c.kind==='ROAM')&&canStartElective(world,s.residents.find(r=>r.id===personId))?(()=>{
  const novel=curiosityV2?visibleNovelExplorationTargets({snapshot:s,layout,care,personId,local,records:decisionMemory.recall({query:'erkundung',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory)}):[];
  return novel.length?novel:localExplorationTargets(s,layout,care,personId);
 })():[];
 const leisure=includeLeisure?new Set(leisureOffers(world,layout,personId,view.choices).map(c=>c.id)):new Set();
 const choices=view.choices.map(c=>({...c,recentOutcome:recentChoiceOutcome(c,outcomes,s.simMinute),...(leisure.has(c.id)?{leisureEligible:true}:{}),
  ...(discovery&&!alreadyWorked&&c.sourceId==='resident'&&c.kind==='WORK'?{discoveryPractice:true}:{}),
  ...(includeExplorationTargets&&c.kind==='ROAM'?{explorationTargets,rememberedPlaces,...(curiosityV2?{curiosityV2:true}:{})}:{})}));
 if(study){
  choices.push({id:`STUDY:${personId}`,personId,kind:'STUDY',sourceId:'resident',actionCategory:'LEARNING',worldVersion:s.worldVersion,studyTarget:study.target,...(includeInterests?{interestInfluence:interests?.[study.objectId]?.influence??0}:{}),...(study.objectId?{studyObjectId:study.objectId}:{}),description:`${study.label} freiwillig drei Minuten ansehen; kein Lohn, keine Produktion.`});
  view.sourceCounts.resident++;choices.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 }
 return {...view,choices,inventory:projectResidentInventory(world,personId),goalProjection:projectResidentGoals({actor,opportunities:{...view,choices},
  memories,outcomes,simMinute:s.simMinute})};
}

/** Bounded, honest perception for every resident plus shared household facts. */
export function perceive(world,layout){
  const s=world.frame();
  const life=world.lifeState(),care=world.careState(),garden=world.gardenState(),house=world.householdState(),
    water=world.waterState(),livelihood=world.livelihoodState();
  const rooms=new Map(s.residents.map(r=>[r.id,roomAt(layout,r.localTile)]));
  const construction=projectConstruction(world,layout);
  const market=projectLocalMarket(world);
  const government=world.governanceState?.();
  const auditActors=world.activityAuditState?.()?.actors??{};
  const residents=s.residents.map(r=>{
    const room=rooms.get(r.id);
    const flags=busyFlags(world,care,life,r);
    const sameRoom=s.residents.filter(o=>o.id!==r.id&&rooms.get(o.id)?.id===room?.id).map(o=>o.id);
    const adjacent=s.residents.filter(o=>o.id!==r.id&&o.localTile&&r.localTile&&
      Math.max(Math.abs(o.localTile.x-r.localTile.x),Math.abs(o.localTile.y-r.localTile.y))<=2).map(o=>o.id);
    const traits=world.npc(r.id).personality()?.traits??{};
    const ownAudit=auditActors[r.id];
    const mood=world.npc(r.id).localMood?.()?.mood??null;
    return {id:r.id,name:r.name,tile:r.localTile,room,contextId:r.contextId,activity:r.activity,
      busy:flags,free:isFree(flags),hunger:life?.hunger?.[r.id]??null,
      energy:ownAudit?.energy??null,mood,
      bladder:care?.needs?.[r.id]?.bladder??null,hygiene:care?.needs?.[r.id]?.hygiene??null,
      inventory:life?.residents?.[r.id]?.inventory??null,sameRoom,adjacent,traits,
      role:construction.roles.find(role=>role.personId===r.id)??market?.roles.find(role=>role.personId===r.id)??null,
      ...(government?.leaderId===r.id?{settlementLeadership:government.style}:{}),
      ...(market?{marketExperience:market.roles.find(role=>role.personId===r.id)??null,
       walletCents:market.wallets[r.id]?.balanceCents??0}:{})};
  });
  const occupants=careOccupants(care);
  // Only confirmed food transactions, never invented memories or guessed meals.
  const recentFood=(life?.history??[]).filter(e=>['TAKE','EAT'].includes(e.kind)).slice(-36)
    .map(({kind,actorId,food,minute,hungerAfter})=>({kind,actorId,food,minute,hungerAfter}));
  const recentOutcomes=(world.cognitionState()?.intentLedger?.recent??[]).slice(-24)
    .map(({personId,kind,stage,reason,simMinute,updatedAt,evidenceVersion})=>
      ({personId,kind,stage,reason,simMinute,updatedAt,evidenceVersion}));
  const recentDecisions=(world.cognitionState()?.recent??[]).filter(e=>e.kind==='INTENTION').slice(-60)
    .map(({personId,summary,outcome,simMinute,traceId})=>({personId,summary,outcome,simMinute,traceId}));
  return {recentFood,recentDecisions,recentOutcomes,simMinute:s.simMinute,worldVersion:s.worldVersion,worldId:s.worldId,dayMinute:s.simMinute%1440,day:Math.floor(s.simMinute/1440)+1,
    map:{width:layout.width,height:layout.height},
    residents,
    world:{balanceCents:house?.balanceCents??null,reservedCents:house?.reservedCents??null,pendingOrder:house?.pending??null,
      fridge:life?.fridge?.stock??null,depot:life?.supply?.depot?.stock??null,
      water:water?{remaining:care?.waterRemaining??null,tank:water.waterAvailable,canister:water.canisterWater}:null,
      garden:garden?{seeds:garden.seeds,stored:garden.stored,...(garden.produce?{produce:garden.produce}:{}),harvested:garden.harvested,job:garden.job,...(garden.advanced?{jobs:gardenJobs(garden)}:{}),
        plots:garden.plots.map(p=>({id:p.id,...(gardenCropId(p)?{cropId:gardenCropId(p),growthMinutes:gardenCrop(p).growth,yield:gardenCrop(p).yield}:{}),stage:p.plantedAt===null?'EMPTY':p.tendedAt===null?'PLANTED':s.simMinute>=p.plantedAt+gardenCrop(p).growth?'RIPE':'GROWING'}))}:null,
      livelihood:livelihood?{availableOffers:livelihood.availableOffers,active:livelihood.active,earnedCents:livelihood.earnedCents,completed:livelihoodCompletionCount(livelihood)}:null,
      construction:{materialStock:construction.materialStock,project:construction.project,needs:construction.needs,
        proposals:construction.proposals.slice(-4),structures:construction.structures.map(({id,label,services})=>({id,label,services}))},
      ...(market?{market:{stands:market.stands,pricesCents:market.pricesCents}}:{}),
      careOccupants:occupants},
    choices:[...listResidentChoices(world,layout),...listTradeDeliberationChoices(world),...listConstructionChoices(world,layout),
     ...listMarketVolunteerChoices(world,layout)]};
}

/** Registered intentions, re-validated at the minute they are executed. */
/** The cognition ledger inside the canonical WorldStore is the only source of intent state.
 * Browser and mind never own a second task map. Legacy worlds start with an empty
 * optional ledger; first registration creates it with a replayable event.
 */
export class IntentQueue {
  constructor({curiosityV2=false,auditStudy=false,coordinateActivities=false,includeLeisure=false,includeInterests=false,dynamicIntentTtl=false}={}){this.includeLeisure=includeLeisure;this.includeInterests=includeInterests;this.auditStudy=auditStudy;this.studyFailures=[];this.studyFailuresDropped=0;this.heartbeatAt=0;this.world=null;this.rejections=0;this.curiosityV2=curiosityV2;this.coordinateActivities=coordinateActivities;this.dynamicIntentTtl=dynamicIntentTtl;this.routeStepsByTrace=new Map();}
  bind(world){this.world=world;}
  deadlineFor(world,layout,intent,actor){
    if(leisureRest(intent)||['COOK','MAINTAIN'].includes(intent.kind))return 90;
    if(intent.kind==='PANTRY')return PANTRY_TTL_MINUTES;
    if(['WORK','GARDEN'].includes(intent.kind))return WORK_INTENT_TTL_MINUTES;
    if(!this.dynamicIntentTtl)return INTENT_TTL_MINUTES;
    const cached=this.routeStepsByTrace.get(intent.traceId);
    const target=cached===undefined?intentTarget(world,layout,intent):null;
    const steps=cached!==undefined?cached:(target&&actor?.localTile?Math.abs(actor.localTile.x-target.x)+Math.abs(actor.localTile.y-target.y):0);
    return Math.min(180,Math.max(INTENT_TTL_MINUTES,steps+25));
  }
  ledger(){return this.world?.cognitionState()?.intentLedger??{pending:{},recent:[],counters:{registered:0,confirmed:0,failed:0,expired:0,cancelled:0,invalidated:0}};}
  heartbeat(active){this.heartbeatAt=active?Date.now():0;}
  get mindActive(){return this.heartbeatAt>0&&Date.now()-this.heartbeatAt<HEARTBEAT_TTL_MS;}
  status(){
    const ledger=this.ledger();
    return {mindActive:this.mindActive,mode:this.mindActive?'mind_intentions_with_canonical_validation':'deterministic_fallback',
      pending:Object.values(ledger.pending).map(x=>({...x,result:x.stage})),
      counters:{...ledger.counters,executed:ledger.counters.confirmed,rejected:this.rejections},
      recent:ledger.recent.slice(-20).map(x=>({...x,result:x.stage}))};
  }
  // Read-only diagnostic buffer; opt-in for disposable verification worlds.
  captureStudyFailure(intent,stage,reason){
    if(!this.auditStudy||intent.kind!=='STUDY')return null;
    return {traceId:intent.traceId,personId:intent.personId,stage,reason,...this.world.studyAuditState(intent)};
  }
  appendStudyFailure(record){
    if(!record)return;
    if(this.studyFailures.length>=512){this.studyFailuresDropped++;return;}
    this.studyFailures.push(record);
  }
  drainStudyFailures(){const result={records:this.studyFailures,dropped:this.studyFailuresDropped};this.studyFailures=[];this.studyFailuresDropped=0;return result;}
  transition(intent,stage,reason=null,evidenceVersion=null){
    const existing=this.ledger().pending[intent.personId];
    if(stage!=='REGISTERED'&&(!existing||existing.traceId!==intent.traceId))return false;
    if(stage==='ACTIVE'&&existing?.stage==='ACTIVE'&&existing.reason===reason)return false;
    const entry=stage==='REGISTERED'?intent:existing;
    const change={traceId:entry.traceId,personId:entry.personId,kind:entry.kind,stage,
      target:entry.target??null,partnerId:entry.partnerId??null,food:entry.food??null,reason,evidenceVersion,...(entry.studyObjectId!==undefined?{studyObjectId:entry.studyObjectId}:{})};
    const failure=['FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(stage)?this.captureStudyFailure(entry,stage,reason):null;
    const v=this.world.frame().worldVersion;
    this.world.cognitionControl({idempotencyKey:`cognition-control-intent-${entry.traceId}-${stage}-${v}`,
      expectedVersion:v,action:{type:'COGNITION_INTENT',change}});
    this.appendStudyFailure(failure);
    return true;
  }
  register(world,layout,intent){
    const s=world.frame();
    const fail=reason=>{this.rejections++;return {accepted:false,reason};};
    if(!intent||typeof intent.personId!=='string'||!s.residents.some(r=>r.id===intent.personId))return fail('UNKNOWN_PERSON');
    if(!INTENT_KINDS.includes(intent.kind))return fail('UNKNOWN_INTENT_KIND');
    if(typeof intent.traceId!=='string'||!/^[A-Za-z0-9_-]{8,80}$/.test(intent.traceId))return fail('INVALID_TRACE_ID');
    let existing=this.ledger().pending[intent.personId];
    if(this.confirmDialogue(existing)||this.confirmWork(existing)||this.confirmGarden(existing)||this.confirmCook(existing)||this.confirmMaintain(existing))existing=undefined;
    if(intent.kind==='NONE'){
      if(existing)this.transition(existing,'CANCELLED','ACTOR_CHOSE_NONE');
      return {accepted:true,reason:null};
    }
    if(existing)return existing.traceId===intent.traceId&&existing.kind===intent.kind&&
      JSON.stringify(existing.target??null)===JSON.stringify(intent.target??null)&&
      (existing.partnerId??null)===(intent.partnerId??null)&&existing.studyObjectId===intent.studyObjectId?
      {accepted:true,reason:null,intent:existing}:fail('INTENT_ALREADY_PENDING');
    // Mind intentions draw from the same personal catalogue, but only resident
    // actions may be registered here; specialist actions retain their own ports.
    const choices=listActorOpportunities(world,layout,intent.personId,{includeStudy:intent.kind==='STUDY',curiosityV2:this.curiosityV2,coordinateActivities:this.coordinateActivities,includeLeisure:this.includeLeisure&&(leisureRest(intent)||leisureSocial(intent)),includeInterests:this.includeInterests}).choices.filter(o=>o.sourceId==='resident');
    const id=intent.kind==='SOCIAL'?`SOCIAL:${intent.personId}:${intent.partnerId}`:`${intent.kind}:${intent.personId}`;
    const option=actionChoices(choices,intent).find(o=>o.id===id);
    if(!option||(leisureRest(intent)||leisureSocial(intent))&&(!this.includeLeisure||!option.leisureEligible))return fail('NOT_FEASIBLE_NOW');
    if(intent.kind==='STUDY'&&((!intent.traceId.startsWith('goalpilot_')&&!intent.traceId.startsWith('mind-')&&!intent.traceId.startsWith('accompany-'))||JSON.stringify(intent.target)!==JSON.stringify(option.studyTarget)||intent.studyObjectId!==option.studyObjectId))return fail('STUDY_TARGET_NOT_OFFERED');
    if(['ROAM','STUDY'].includes(intent.kind)){
      const t=intent.target;
      if(!t||!Number.isSafeInteger(t.x)||!Number.isSafeInteger(t.y)||t.x<0||t.y<0||t.x>=layout.width||t.y>=layout.height)return fail('INVALID_TARGET');
      if(!reachable(s,layout,world.careState(),intent.personId,t))return fail('TARGET_UNREACHABLE');
    }
    const entry={personId:intent.personId,kind:intent.kind,traceId:intent.traceId,
      food:option.food??null,target:['ROAM','STUDY'].includes(intent.kind)?{x:intent.target.x,y:intent.target.y}:null,
      partnerId:intent.kind==='SOCIAL'?intent.partnerId:null,...(intent.kind==='STUDY'&&option.studyObjectId?{studyObjectId:option.studyObjectId}:{})};
    if(this.dynamicIntentTtl){
      const actor=s.residents.find(r=>r.id===intent.personId);
      const t=entry.target??intentTarget(world,layout,entry);
      const r=t&&actor?.localTile?reachable(s,layout,world.careState(),intent.personId,t):null;
      const est=r?.steps??(t&&actor?.localTile?Math.abs(actor.localTile.x-t.x)+Math.abs(actor.localTile.y-t.y):0);
      if(this.routeStepsByTrace.size>=512)this.routeStepsByTrace.clear();
      this.routeStepsByTrace.set(entry.traceId,est);
    }
    try{this.transition(entry,'REGISTERED');}
    catch(e){if(intent.kind==='STUDY'&&e?.code==='COGNITION_STUDY_EVIDENCE_DENIED'){this.appendStudyFailure(this.captureStudyFailure(entry,'REGISTRATION_REJECTED','STUDY_EVIDENCE_UNAVAILABLE'));return fail('STUDY_EVIDENCE_UNAVAILABLE');}throw e;}
    return {accepted:true,reason:null,intent:{...entry,simMinute:s.simMinute}};
  }
  /** The two speech commits and intent settlement are separate journal writes.
   * Recover a finished exchange even if the host stopped between them. The
   * canonical speech validator already checks the physical encounter and order.
   * Do not infer completion from an invitation, proximity or a single turn. */
  confirmDialogue(intent){
    if(intent?.kind!=='SOCIAL'||leisureSocial(intent)||intent.stage!=='ACTIVE')return false;
    const cog=this.world.cognitionState();
    const maxTurns=cog?.maxDialogueTurns??2;
    const turns=(cog?.utterances??[]).filter(t=>t.sessionTraceId===intent.traceId);
    if(turns.length<2)return false;
    for(let i=0;i<turns.length;i++){
      const expected=i%2===0?intent.personId:intent.partnerId;
      const listener=i%2===0?intent.partnerId:intent.personId;
      if(turns[i].speakerId!==expected||turns[i].listenerId!==listener||turns[i].simMinute<(i===0?intent.simMinute:turns[i-1].simMinute))return false;
    }
    const life=this.world.lifeState(),care=this.world.careState();
    const urgentNeed=[intent.personId,intent.partnerId].some(id=>(life?.hunger?.[id]??0)>=78||(care?.needs?.[id]?.bladder??0)>=85);
    if(turns.length<maxTurns&&!urgentNeed)return false;
    return this.transition(intent,'CONFIRMED','DIALOGUE_EXCHANGED',this.world.frame().worldVersion);
  }
  // WORK is a generic paid-work intention, not a reservation of a particular
  // offer. The ledger records the receipt count at registration. A later
  // paid receipt for this same resident can close the intent even if the
  // separate ACTIVE marker was lost. Never create or repeat a payment here.
  confirmWork(intent){
    if(intent?.kind!=='WORK'||!['REGISTERED','ACTIVE'].includes(intent.stage))return false;
    const l=this.world.livelihoodState();
    const completion=l?.completed.slice(Math.max(0,(intent.workSeenAt??0)-(l.recurring?.archivedCompleted??0)))
      .findLast(x=>x.actorId===intent.personId&&x.acceptedAt>=intent.simMinute&&x.completedAt<=intent.simMinute+WORK_INTENT_TTL_MINUTES);
    return !!completion&&this.transition(intent,'CONFIRMED','COMMISSION_PAID',this.world.frame().worldVersion);
  }
  // A generic GARDEN intention can have committed its assignment or actual
  // production before the separate activation marker. Only new canonical
  // receipts for the same resident count, never arrival or credited minutes.
  confirmGarden(intent){
    if(intent?.kind!=='GARDEN'||!['REGISTERED','ACTIVE'].includes(intent.stage))return false;
    const g=this.world.gardenState();
    const e=g?.records.slice(Math.max(0,(intent.gardenSeenAt??0)-(g.archived?.count??0))).findLast(x=>x.actorId===intent.personId&&
      ['PLANTED','TENDED','STORED','SEED_SAVED'].includes(x.type)&&x.minute>=intent.simMinute&&x.minute<=intent.simMinute+WORK_INTENT_TTL_MINUTES);
    return !!e&&this.transition(intent,'CONFIRMED',`GARDEN_${e.type}`,this.world.frame().worldVersion);
  }
  confirmCook(intent){
    if(intent?.kind!=='COOK'||!['REGISTERED','ACTIVE'].includes(intent.stage))return false;
    const g=this.world.gardenState();
    const e=g?.records.slice(Math.max(0,(intent.gardenSeenAt??0)-(g.archived?.count??0))).findLast(x=>x.actorId===intent.personId&&
      x.type==='ATE'&&x.recipeId&&x.minute>=intent.simMinute&&x.minute<=intent.simMinute+90);
    return !!e&&this.transition(intent,'CONFIRMED','MEAL_COOKED',this.world.frame().worldVersion);
  }
  confirmMaintain(intent){
    if(intent?.kind!=='MAINTAIN'||!['REGISTERED','ACTIVE'].includes(intent.stage))return false;
    const eq=this.world.propertyState()?.maintenance?.infrastructure?.equipment;
    if(!eq||eq.job?.actorId===intent.personId)return false;
    if(intent.stage==='ACTIVE'&&intent.reason==='MAINTENANCE_STARTED'){
      const events=this.world.events?.({after:intent.createdVersion,limit:200})?.items??[];
      const done=events.some(e=>e.type==='ToolMaintenanceV1'&&e.actorId===intent.personId&&e.payload?.complete===true);
      return this.transition(intent,done?'CONFIRMED':'FAILED',done?'MAINTENANCE_COMPLETED':'MAINTENANCE_INTERRUPTED',this.world.frame().worldVersion);
    }
    return false;
  }
  /** Confirm from actual world read models, not from accepted action requests. */
  reconcile(world,layout){
    const snapshot=world.frame();
    for(const intent of Object.values(this.ledger().pending)){
      const actor=snapshot.residents.find(r=>r.id===intent.personId);
      if(this.confirmDialogue(intent)||this.confirmWork(intent)||this.confirmGarden(intent)||this.confirmCook(intent)||this.confirmMaintain(intent))continue;
      const deadline=this.deadlineFor(world,layout,intent,actor);
      if(snapshot.simMinute-intent.simMinute>deadline){this.settle(intent,'EXPIRED','DEADLINE_REACHED');continue;}
      if(!actor){this.settle(intent,'FAILED','PERSON_UNAVAILABLE');continue;}
      if(leisureRest(intent)){
        if(intent.stage!=='ACTIVE')continue;
        const audit=world.activityAuditState().actors[intent.personId],progress=restProgress(intent.reason);
        if(progress){
          if(snapshot.simMinute===intent.updatedAt)continue;
          if(snapshot.simMinute!==intent.updatedAt+1||audit?.rest!=='DAY_RECOVERY'||audit.task||audit.care||audit.action||audit.contact||!canStartElective(world,actor)){
            this.settle(intent,'CANCELLED','LEISURE_REST_INTERRUPTED');continue;
          }
          const rule=progress[1],start=Number(progress[2]),elapsed=Number(progress[3])+1;
          const max=rule==='2'?LEISURE_REST_V2_MAX_MINUTES:30;
          const observedStart=intent.updatedAt-Number(progress[3]);
          if(elapsed>=30&&(audit.energy>start||elapsed>=max||audit.needsUpdatedAt>=observedStart+30)){
            this.settle(intent,audit.energy>start?'CONFIRMED':'FAILED',audit.energy>start?`LEISURE_REST_COMPLETED_V${rule}`:'LEISURE_NO_RECOVERY',world.frame().worldVersion);continue;
          }
          this.settle(intent,'ACTIVE',`LEISURE_REST_V${rule}_${start}_${elapsed}`,world.frame().worldVersion);
        }else if(audit?.rest==='DAY_RECOVERY'&&!audit.task&&!audit.care&&!audit.action&&!audit.contact&&audit.energy<=67&&canStartElective(world,actor)){
          this.settle(intent,'ACTIVE',`LEISURE_REST_V2_${audit.energy}_0`,world.frame().worldVersion);
        }else if(!actor.localGoal&&!actor.transit){
          // The absence of a route alone does not prove that it was interrupted.
          const target=intentTarget(world,layout,intent),arrived=target&&actor.localTile?.x===target.x&&actor.localTile?.y===target.y;
          const reason=arrived?(audit?.task?'LEISURE_REST_ARRIVAL_TASK_BUSY':audit?.care||audit?.action||audit?.contact||!canStartElective(world,actor)?'LEISURE_REST_ARRIVAL_NEED_OR_BUSY':'LEISURE_REST_ARRIVAL_NOT_PROTECTED'):'LEISURE_REST_ROUTE_INTERRUPTED';
          this.settle(intent,'FAILED',reason);
        }
        continue;
      }
      if(leisureSocial(intent)){
        if(intent.stage!=='ACTIVE')continue;
        const contact=world.contactState()?.records[intent.traceId];
        if(contact?.status==='COMPLETED')this.settle(intent,'CONFIRMED','LEISURE_CONTACT_COMPLETED_V1',world.frame().worldVersion);
        else if(!contact||!['INVITED','ACCEPTED'].includes(contact.status))this.settle(intent,'FAILED',`LEISURE_CONTACT_${contact?.status??'MISSING'}`);
        continue;
      }
      if(intent.kind==='STUDY'){
        if(intent.stage!=='ACTIVE')continue;
        const atTarget=actor.localTile?.x===intent.target.x&&actor.localTile?.y===intent.target.y&&!actor.localGoal&&!actor.transit;
        const steps=['STUDY_AT_OBJECT_V1','STUDY_MINUTE_1_V1','STUDY_MINUTE_2_V1','STUDY_COMPLETED_V1'];
        const i=steps.indexOf(intent.reason);
        if(i<0&&!atTarget){if(!actor.localGoal&&!actor.transit)this.settle(intent,'FAILED','STUDY_ROUTE_INTERRUPTED');continue;}
        if(!atTarget||!canStartElective(world,actor)){this.settle(intent,'CANCELLED','STUDY_INTERRUPTED');continue;}
        if(i>=0&&snapshot.simMinute===intent.updatedAt)continue;
        if(i>=0&&snapshot.simMinute!==intent.updatedAt+1){this.settle(intent,'CANCELLED','STUDY_TIME_GAP');continue;}
        try{this.settle(intent,i===2?'CONFIRMED':'ACTIVE',steps[i+1],world.frame().worldVersion);}
        catch(e){if(e?.code!=='COGNITION_STUDY_EVIDENCE_DENIED')throw e;this.settle(intent,'CANCELLED','STUDY_EVIDENCE_UNAVAILABLE');}
        continue;
      }
      if(['PANTRY','EAT'].includes(intent.kind)){
        const life=world.lifeState();
        const meals=(life?.history??[]).slice(Math.max(0,(intent.lifeSeenAt??0)-(life?.archived?.count??0)));
        const ate=meals.findLast(e=>e.actorId===intent.personId&&e.kind==='EAT'&&
          e.food===intent.food&&e.minute>=intent.simMinute);
        if(ate){this.settle(intent,'CONFIRMED','FOOD_EATEN',snapshot.worldVersion);continue;}
        if((life?.hunger?.[intent.personId]??100)<60){this.settle(intent,'INVALIDATED','NEED_SATISFIED_BY_OTHER_MEANS');continue;}
        // A food intention is not a reservation. Recheck the exact selected
        // item at a free decision boundary even if there are no fresh offers.
        // Never cancel running movement or rewrite the recorded food choice.
        if(life&&actor.localTile&&isFree(busyFlags(world,world.careState(),life,actor))){
          const owned=life.residents[intent.personId]?.inventory;
          if((owned?.[intent.food]??0)<1){
            const reason=intent.kind==='EAT'?'OWNED_FOOD_GONE':
              (life.fridge.stock[intent.food]??0)<1?'PANTRY_EMPTY':
              ['bread','apple'].some(food=>food!==intent.food&&(owned?.[food]??0)>0)?'PANTRY_SUPERSEDED_BY_OWNED_FOOD':null;
            if(reason){this.settle(intent,'INVALIDATED',reason,world.frame().worldVersion);continue;}
          }
        }
      }
      if(['ROAM','REST'].includes(intent.kind)&&intent.stage==='ACTIVE'){
        const target=intentTarget(world,layout,intent);
        if(target&&actor.localTile&&actor.localTile.x===target.x&&actor.localTile.y===target.y&&!actor.localGoal&&!actor.transit){
          const exploration=intent.kind==='ROAM'&&(intent.traceId.startsWith('goalpilot_')||intent.traceId.startsWith('mind-')||intent.traceId.startsWith('accompany-'));
          this.settle(intent,'CONFIRMED',exploration?'EXPLORATION_ARRIVAL_V1':'ARRIVAL_VERIFIED',exploration?world.frame().worldVersion:snapshot.worldVersion);
        }else if(intent.reason===ROUTE_RETRIED&&
          (actor.localGoal?.x!==target?.x||actor.localGoal?.y!==target?.y)&&
          routeFailure(world,snapshot,intent,target)){
          this.settle(intent,'FAILED','ROUTE_BLOCKED_AGAIN',snapshot.worldVersion);
        }
      }
      if(intent.kind==='WORK'){
        const active=world.livelihoodState()?.active;
        if(intent.stage==='REGISTERED'&&active?.actorId===intent.personId&&active.acceptedAt>=intent.simMinute){
          this.settle(intent,'ACTIVE','LIVELIHOOD_ACCEPT');
        }else if(intent.stage==='ACTIVE'&&(!active||active.actorId!==intent.personId)){
          this.settle(intent,'FAILED','COMMISSION_INTERRUPTED');
        }
      }
      if(intent.kind==='GARDEN'){
        const job=gardenActorJob(world.gardenState(),intent.personId);
        if(intent.stage==='REGISTERED'&&job&&job.assignedAt>=intent.simMinute)this.settle(intent,'ACTIVE','GARDEN_ASSIGN');
        else if(intent.stage==='ACTIVE'&&!job)this.settle(intent,'FAILED','GARDEN_JOB_ENDED');
      }
      if(intent.kind==='COOK'){
        const cooking=world.gardenState()?.cooking?.session;
        if(intent.stage==='REGISTERED'&&cooking?.actorId===intent.personId)this.settle(intent,'ACTIVE','COOKING_STARTED');
        else if(intent.stage==='ACTIVE'&&intent.reason==='COOKING_STARTED'&&cooking?.actorId!==intent.personId)this.settle(intent,'FAILED','COOKING_INTERRUPTED');
      }
      if(intent.kind==='MAINTAIN'){
        const eqJob=world.propertyState()?.maintenance?.infrastructure?.equipment?.job;
        if(intent.stage==='REGISTERED'&&eqJob?.actorId===intent.personId)this.settle(intent,'ACTIVE','MAINTENANCE_STARTED');
      }
      // SOCIAL approaches without two verified speech turns remain ACTIVE
      // until their deadline; proximity alone cannot confirm a conversation.
    }
  }
  consume(world,layout){
    this.reconcile(world,layout);
    const pending=Object.values(this.ledger().pending);
    if(!pending.length)return [];
    const snap=world.frame();
    const candidates=pending.filter(intent=>intent.stage==='REGISTERED'||
      (intent.stage==='ACTIVE'&&(['PANTRY','EAT'].includes(intent.kind)||
        (['ROAM','REST','COOK','MAINTAIN'].includes(intent.kind)&&!leisureRest(intent)&&['MOVE_REQUESTED',ROUTE_RETRIED].includes(intent.reason)&&
          snap.residents.some(a=>a.id===intent.personId&&a.localTile&&!a.localGoal&&!a.transit)))));
    if(!candidates.length)return [];
    const choices=listResidentChoices(world,layout);
    const life=world.lifeState(),care=world.careState();
    return candidates.flatMap(intent=>{
      if(intent.kind==='STUDY')return canStartElective(world,snap.residents.find(a=>a.id===intent.personId))?[intent]:[];
      if(intent.kind==='ROAM'&&intent.traceId.startsWith('goalpilot_')&&!canStartElective(world,snap.residents.find(a=>a.id===intent.personId)))return [];
      const hasChoice=actionChoices(choices,intent).some(o=>
        o.kind===intent.kind&&(intent.kind!=='SOCIAL'||o.partnerId===intent.partnerId));
      if(intent.stage==='ACTIVE'&&['ROAM','REST'].includes(intent.kind)){
        if(!hasChoice)return [];
        const actor=snap.residents.find(a=>a.id===intent.personId);
        const remaining=this.deadlineFor(world,layout,intent,actor)-(snap.simMinute-intent.simMinute);
        const help=blockedRouteHelp(world,layout,snap,intent,intentTarget(world,layout,intent),care,remaining);
        return help?.canRetry?[{...intent,resumeAtVersion:help.worldVersion}]:[];
      }
      const canFinishPantry=intent.kind==='PANTRY'&&
        (life?.residents[intent.personId]?.inventory?.[intent.food]??0)>0&&
        snap.residents.some(a=>a.id===intent.personId&&a.localTile&&isFree(busyFlags(world,care,life,a)));
      return hasChoice||canFinishPantry?[intent]:[];
    });
  }
  settle(intent,result,reason=null,evidenceVersion=null){
    const stage={EXECUTED:'CONFIRMED',INVALIDATED:'INVALIDATED'}[result]??result;
    if(['REGISTERED','ACTIVE','CONFIRMED','FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(stage))
      this.transition(intent,stage,reason,evidenceVersion);
  }
}

/** Movement targets for intentions that are not already handled by a domain policy. */
export function intentTarget(world,layout,intent){
  const s=world.frame();
  if(['ROAM','STUDY'].includes(intent.kind))return intent.target;
  if(intent.kind==='REST')return layout.bedAnchors.find(b=>b.personId===intent.personId||b.id===`home-bed-${intent.personId}`)??null;
  if(intent.kind==='COOK')return chooseFoodApproach({snapshot:s,layout,personId:intent.personId,fridge:world.lifeState()?.fridge,careClosed:careClosedFor(world.careState(),intent.personId)})??null;
  if(intent.kind==='MAINTAIN')return maintainEquipmentChoice(world,layout,intent.personId)?.target??null;
  if(intent.kind==='SOCIAL'){
    const partner=s.residents.find(r=>r.id===intent.partnerId);
    if(!partner?.localTile)return null;
    const care=world.careState();
    const candidates=neighbours.map(([dx,dy])=>({x:partner.localTile.x+dx,y:partner.localTile.y+dy}))
      .filter(t=>t.x>=0&&t.y>=0&&t.x<layout.width&&t.y<layout.height)
      .map(t=>({t,route:reachable(s,layout,care,intent.personId,t)})).filter(c=>c.route)
      .sort((a,b)=>(a.route.steps??0)-(b.route.steps??0));
    return candidates[0]?.t??null;
  }
  return null;
}

/** Validates and journals a mind record through the canonical COGNITION_RECORD action. */
export function recordCognition(world,record,{idempotencyKey}){
  const version=world.frame().worldVersion;
  if(!world.cognitionState())world.cognitionControl({idempotencyKey:`cognition-control-open-${version}`,expectedVersion:version,action:{type:'COGNITION_OPEN'}});
  const now=world.frame().worldVersion;
  return world.cognitionControl({idempotencyKey,expectedVersion:now,action:{type:'COGNITION_RECORD',record}});
}

/** Publicly witnessed lines only. No participant's private memory is returned. */
export function personalConversationHistory(world,personId,limit=8){
 return (world.cognitionState()?.utterances??[])
  .filter(t=>t.speakerId===personId||t.listenerId===personId)
  .slice(-Math.max(0,Math.min(12,limit)))
  .map(({id,sessionTraceId,simMinute,speakerId,listenerId,text})=>
   ({id,sessionTraceId,simMinute,speakerId,listenerId,text}));
}

/** Find one approved social intention with two actually co-located people. */
export function readySocialDialogue(world){
 const frame=world.frame();
 const cog=world.cognitionState();
 const maxTurns=cog?.maxDialogueTurns??2;
 const pending=Object.values(cog?.intentLedger?.pending??{});
 for(const intent of pending){
  if(intent.kind!=='SOCIAL'||leisureSocial(intent)||intent.stage!=='ACTIVE'||!intent.partnerId)continue;
  const a=frame.residents.find(r=>r.id===intent.personId),b=frame.residents.find(r=>r.id===intent.partnerId);
  if(!a?.localTile||!b?.localTile||a.contextId!==b.contextId||a.transit||b.transit||a.localGoal||b.localGoal||
     Math.max(Math.abs(a.localTile.x-b.localTile.x),Math.abs(a.localTile.y-b.localTile.y))>2)continue;
  const messages=(cog?.utterances??[])
   .filter(t=>t.sessionTraceId===intent.traceId);
  if(messages.length>=maxTurns)continue;
  const speakerId=messages.length%2===0?intent.personId:intent.partnerId;
  const listenerId=messages.length%2===0?intent.partnerId:intent.personId;
  return {sessionTraceId:intent.traceId,personId:intent.personId,partnerId:intent.partnerId,
   speakerId,listenerId,maxTurns,
   messages:messages.map(({id,simMinute,speakerId,listenerId,text})=>({id,simMinute,speakerId,listenerId,text}))};
 }
 return null;
}
