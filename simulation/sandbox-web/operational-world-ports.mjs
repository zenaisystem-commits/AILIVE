import {latestPropertyMovement} from './logistics-capabilities.mjs';
/** Capability-attenuated production entrypoints for autonomous operations.
 * No second world state and no writable object references escape the trusted host.
 * A policy file documents ONLY the fixed ceiling below; it cannot grant rights.
 * The canonical WorldStore remains responsible for domain validation and journaling.
 */
import {readFileSync} from 'node:fs';
import {TOOL_CATALOG,MANUFACTURING_RECIPES,COMMUNITY_REPAIR_SUMMARY} from '../dist/core/domain-maintenance.js';
import {createHash} from 'node:crypto';
import {buildingProductionStations,buildingWorkstations,buildingMarketSite,COTTAGE_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {assemblyRecipeById} from '../dist/core/workshop-recipes.js';
import {commissionRenewalDue,workDeskForRevision} from '../dist/core/domain-livelihood.js';
import {GARDEN_CROPS,gardenActorJob,gardenJobs,gardenPlotJob,gardenFreeSeeds,GARDEN_EXPORT_MAX_UNITS_V1,GARDEN_COOK_TIMES} from '../dist/core/domain-garden.js';
import {WATER_CATCHMENT_SUMMARY} from '../dist/core/domain-water.js';
import {sharedSupplyBasket,supplyBasketReturns} from './basket-supply-policy.mjs';
import {previewApproach} from './route-preview.mjs';
import {careClosedFor} from './care-view.mjs';
import {layoutWithExpandedBounds} from './expanded-layout.mjs';
import {layoutWithConstruction} from './construction-policy.mjs';
import {layoutWithOccupiedRoom,layoutWithCottage} from './residential-layout.mjs';
import {EXTERNAL_CONTACTS,VISITOR_MEETING_TILE} from '../dist/core/domain-external-visits.js';
import {civicGreenSite} from '../dist/core/domain-civic-green.js';
import {parseConstructionProposal} from '../dist/core/domain-construction.js';
import {permittedOperationalRead} from './port-read-contract.mjs';
import {houseLayout,HOUSE_LAYOUTS,LEGACY_LAYOUT_ID} from './layout-registry.mjs';

const POLICY=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
const FIXED=Object.freeze({
 market:Object.freeze({jurisdictionId:'local-food-stalls',reads:[
  'frame','constructionState','lifeState','livelihoodState','waterState','gardenState','careState',
  'localMarketState','cottageState','constructionWorkerOnDuty','marketWorkerOnDuty',
  'workshopWorkerOnDuty','constructionWorkerBlock','marketSellerPresent'],
  actorReads:['personality'],actorCommands:['MARKET_END_SHIFT','MARKET_START_SHIFT','MARKET_VOLUNTEER','MARKET_ACCEPT_EMPLOYMENT','MARKET_BUY','MOVE_LOCAL','USE_LOCAL_DOOR'],
  controlCommands:[]}),
 construction:Object.freeze({jurisdictionId:'approved-construction',reads:[
  'frame','constructionState','communityConsentState','citySurveyState','needsCottage',
  'housingBuildFinance','constructionWorkerBlock','careState','founderAuthorityState','lifeState'],actorReads:['personality'],
  actorCommands:['MOVE_LOCAL','USE_LOCAL_DOOR','FOUNDER_MANDATE_SET','FOUNDER_CONSTRUCTION_APPROVE'],controlCommands:[
   'CONSTRUCTION_REGISTER','CONSTRUCTION_CANCEL','CONSTRUCTION_ORDER','CONSTRUCTION_DELIVER',
   'CONSTRUCTION_PAUSE','CONSTRUCTION_START','CONSTRUCTION_WORK_MINUTE','CONSTRUCTION_COMPLETE']}),
 supplier:Object.freeze({jurisdictionId:'external-supplier-response',reads:['frame','communityConsentState'],
  actorReads:[],actorCommands:[],controlCommands:['SUPPLIER_REPLY']}),
 civicGreen:Object.freeze({"jurisdictionId":"public-green-care","reads":["frame","civicGreenState","constructionState","gardenState","careState","waterState","livelihoodState","lifeState"],"actorReads":[],"actorCommands":["CIVIC_GREEN_ASSIGN","CIVIC_GREEN_STEP","CIVIC_GREEN_RELEASE","MOVE_LOCAL"],"controlCommands":[]}),
 cottage:Object.freeze({"jurisdictionId":"cottage-supply","reads":["frame","cottageState","founderAuthorityState","lifeState","householdState","careState"],"actorReads":["personality"],"actorCommands":["COTTAGE_ORDER","COTTAGE_REQUEST","COTTAGE_REQUEST_CANCEL","COTTAGE_REQUEST_APPROVE","FOUNDER_MANDATE_SET"],"controlCommands":["COTTAGE_RAIN","COTTAGE_DELIVER"]}),
 visitor:Object.freeze({"jurisdictionId":"external-visitor-contact","reads":["frame","founderAuthorityState","careState"],"actorReads":["personality"],"actorCommands":["EXTERNAL_VISIT_INVITE","EXTERNAL_VISIT_MEET","FOUNDER_MANDATE_SET","MOVE_LOCAL","USE_LOCAL_DOOR","INTERRUPT_LOCAL"],"controlCommands":[]}),
 water:Object.freeze({"jurisdictionId":"household-water","reads":["frame","careState","waterState","propertyState","lifeState","gardenState","livelihoodState","civicGreenState","furnishingUserBusy","constructionWorkerOnDuty","marketWorkerOnDuty","workshopWorkerOnDuty","founderAuthorityState"],"actorReads":[],"actorCommands":["MOVE_LOCAL","WATER_PLAN","WATER_STEP","WATER_CANCEL","PROPERTY_TAKE","PROPERTY_STORE","PROPERTY_HANDOVER"],"controlCommands":["WATER_RECHARGE","WATER_WAIT","WATER_OBSERVE"]}),
 catchment:Object.freeze({"jurisdictionId":"water-catchment","reads":["frame","careState","waterState","propertyState","lifeState","gardenState","livelihoodState","civicGreenState","furnishingUserBusy","constructionWorkerOnDuty","marketWorkerOnDuty","workshopWorkerOnDuty","governanceState","communityConsentState","householdState","founderAuthorityState"],"actorReads":["personality"],"actorCommands":["COMMUNITY_VOTE","COMMUNITY_PROPOSE","FOUNDER_MANDATE_SET","WATER_CATCHMENT_ORDER","WATER_CATCHMENT_WORK","MOVE_LOCAL"],"controlCommands":["WATER_CATCHMENT_DELIVER"]}),
 property:Object.freeze({"jurisdictionId":"household-loans","reads":["frame","propertyState","careState","waterState","lifeState","livelihoodState","gardenState","constructionWorkerOnDuty","marketWorkerOnDuty"],"actorReads":[],"actorCommands":["MOVE_LOCAL","PROPERTY_TAKE","PROPERTY_STORE"],"controlCommands":[]}),
 foodSupply:Object.freeze({"jurisdictionId":"household-food-transport","reads":["frame","careState","waterState","propertyState","lifeState","gardenState","livelihoodState","civicGreenState","furnishingUserBusy","constructionWorkerOnDuty","marketWorkerOnDuty","workshopWorkerOnDuty","localSpaceState","activityAuditState","furnishingState","cottageState","localMarketState","constructionState"],"actorReads":[],"actorCommands":["MOVE_LOCAL","USE_LOCAL_DOOR","LIFE_SUPPLY_ASSIGN","LIFE_SUPPLY_PICKUP","LIFE_SUPPLY_DEPOSIT","LIFE_SUPPLY_RELEASE","PROPERTY_TAKE","PROPERTY_STORE"],"controlCommands":[]}),
 residentMeal:Object.freeze({"jurisdictionId":"resident-meal","reads":["frame","lifeState","careState","gardenState","livelihoodState","propertyState","cottageState","waterState"],"actorReads":[],"actorCommands":["LIFE_TAKE","LIFE_EAT","GARDEN_EAT","GARDEN_COOK_EAT","GARDEN_COOK_START","MOVE_LOCAL"],"controlCommands":[]}),
 foodNeeds:Object.freeze({"jurisdictionId":"food-need-choice","reads":["frame","lifeState","careState","gardenState","livelihoodState","propertyState","cottageState","waterState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","constructionState","localMarketState","marketSellerPresent"],"actorReads":[],"actorCommands":["LIFE_TAKE","LIFE_EAT","GARDEN_EAT","GARDEN_COOK_EAT","GARDEN_COOK_START","MOVE_LOCAL","MARKET_BUY","USE_LOCAL_DOOR"],"controlCommands":[]}),
 cooking:Object.freeze({"jurisdictionId":"active-cooking","reads":["frame","gardenState"],"actorReads":[],"actorCommands":["GARDEN_COOK_STEP"],"controlCommands":[]}),
 socialFood:Object.freeze({"jurisdictionId":"voluntary-food-sharing","reads":["frame","lifeState","careState","gardenState","livelihoodState","propertyState","waterState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState"],"actorReads":["relationshipTo"],"actorCommands":["LIFE_TAKE","LIFE_OFFER","LIFE_OFFER_TIMED","LIFE_RESPOND","LIFE_EXPIRE_OFFER","LIFE_WITHDRAW_OFFER","LIFE_AID_REQUEST_LOCAL","LIFE_AID_ANSWER_LOCAL"],"controlCommands":[]}),
 foodAid:Object.freeze({"jurisdictionId":"delivery-delay-food-aid","reads":["frame","householdState","lifeState","careState","waterState","gardenState","livelihoodState"],"actorReads":["relationshipTo"],"actorCommands":["LIFE_AID_REQUEST","LIFE_AID_ANSWER","LIFE_AID_RECEIVE","LIFE_TAKE","LIFE_EAT"],"controlCommands":[]}),
 livelihood:Object.freeze({"jurisdictionId":"paid-commission","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","householdState","localMarketState","cottageState","founderAuthorityState"],"actorReads":["personality"],"actorCommands":["MOVE_LOCAL","LIVELIHOOD_AUTHORIZE","LIVELIHOOD_CLAIM","LIVELIHOOD_ACCEPT","FOUNDER_MANDATE_SET"],"controlCommands":["LIVELIHOOD_OBSERVE_V2","LIVELIHOOD_CANCEL"]}),
 livelihoodOffers:Object.freeze({"jurisdictionId":"commission-renewal","reads":["frame","livelihoodState"],"actorReads":[],"actorCommands":[],"controlCommands":["LIVELIHOOD_AUTH_EXPIRE","LIVELIHOOD_RENEW"]}),
 garden:Object.freeze({"jurisdictionId":"garden-work","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","activityAuditState"],"actorReads":[],"actorCommands":["MOVE_LOCAL","GARDEN_ASSIGN","GARDEN_STEP","GARDEN_RELEASE","GARDEN_HANDOVER","GARDEN_SAVE_SEED","PROPERTY_TAKE"],"controlCommands":[]}),
 gardenExport:Object.freeze({"jurisdictionId":"garden-surplus-export","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","householdState","founderAuthorityState"],"actorReads":["personality"],"actorCommands":["GARDEN_EXPORT","FOUNDER_MANDATE_SET"],"controlCommands":[]}),
 maintenance:Object.freeze({"jurisdictionId":"tool-and-equipment-maintenance","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","cognitionState","communityConsentState","cottageState","founderAuthorityState","furnishingState","furnishingUseState","householdState"],"actorReads":["relationshipTo","personality"],"actorCommands":["MOVE_LOCAL","USE_LOCAL_DOOR","PROPERTY_TAKE","PROPERTY_STORE","TOOL_RETURN","TOOL_OFFER","TOOL_ACCEPT","TOOL_DECLINE","TOOL_SERVICE_RETURN","TOOL_SERVICE_ABORT","TOOL_SERVICE_START","TOOL_SERVICE_OFFER","TOOL_SERVICE_ACCEPT","TOOL_SERVICE_DECLINE","TOOL_EQUIPMENT_STEP","TOOL_EQUIPMENT_CANCEL","TOOL_STEP","TOOL_CANCEL","TOOL_EQUIPMENT_START","TOOL_COLLECT","COMMUNITY_VOTE","TOOL_COMMUNITY_ORDER","COMMUNITY_PROPOSE","TOOL_START","TOOL_ORDER"],"controlCommands":["TOOL_DELIVER"]}),
 workContinuation:Object.freeze({"jurisdictionId":"existing-workshop-order","reads":["frame","careState","lifeState","propertyState","constructionState","gardenState","livelihoodState"],"actorReads":[],"actorCommands":["MOVE_LOCAL","USE_LOCAL_DOOR","WORKSHOP_WORK_MINUTE","WORKSHOP_COMPLETE","WORKSHOP_CANCEL"],"controlCommands":[]}),
 workshop:Object.freeze({"jurisdictionId":"workshop-initiative","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","constructionState","cognitionState","furnishingState"],"actorReads":["recall","development","personality"],"actorCommands":["MOVE_LOCAL","USE_LOCAL_DOOR","PROPERTY_TAKE","PROPERTY_STORE","WORKSHOP_START"],"controlCommands":[]}),
 furnishing:Object.freeze({"jurisdictionId":"furnishing-design-and-delivery","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","furnishingDeliveryDue","furnishingWorkPending","furnishingState","constructionWorkerBlock","founderAuthorityState","localMarketState","householdState","cottageState"],"actorReads":["personality"],"actorCommands":["FURNISH_APPOINT","FURNISH_COLLECT","FURNISH_PLACE","FURNISH_PROPOSE","FURNISH_ORDER","MOVE_LOCAL","USE_LOCAL_DOOR"],"controlCommands":["FURNISH_DELIVER"]}),
 furnishingUse:Object.freeze({"jurisdictionId":"installed-furnishing-use","reads":["frame","lifeState","careState","waterState","gardenState","livelihoodState","propertyState","furnishingUserBusy","constructionWorkerOnDuty","workshopWorkerOnDuty","marketWorkerOnDuty","civicGreenState","furnishingUseState"],"actorReads":["personality"],"actorCommands":["FURNISH_USE_START","FURNISH_USE_CANCEL","FURNISH_USE_REPAIR","FURNISH_USE_RESERVE","MOVE_LOCAL","USE_LOCAL_DOOR"],"controlCommands":["FURNISH_USE_OBSERVE"]}),
 residencyDiscussion:Object.freeze({"jurisdictionId":"residency-prospect-discussion","reads":["frame"],"actorReads":["personality"],"actorCommands":["RESIDENCE_EXPLORE"],"controlCommands":[]}),
 residencyDecision:Object.freeze({"jurisdictionId":"residency-vote-and-room-offer","reads":["frame","lifeState","careState","founderAuthorityState","housingOffers","housingUnits","admissionSupply","cottageState"],"actorReads":["personality"],"actorCommands":["RESIDENCE_VOTE","RESIDENCE_ROOM_OFFER","FOUNDER_MANDATE_SET"],"controlCommands":[]})
});
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const exact=(o,fields)=>plain(o)&&Object.keys(o).length===fields.length&&fields.every(x=>Object.hasOwn(o,x));
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const deny=code=>{throw Object.assign(new Error(code),{code});};
const copy=o=>o==null?o:structuredClone(o);
const id=o=>typeof o==='string'&&o.length>0&&o.length<=160&&/^[a-zA-Z0-9_-]+$/.test(o);
const version=o=>Number.isSafeInteger(o)&&o>=0;
const validEnvelope=o=>exact(o,['expectedVersion','idempotencyKey','action'])&&version(o.expectedVersion)&&
 typeof o.idempotencyKey==='string'&&o.idempotencyKey.length>0&&o.idempotencyKey.length<=128&&plain(o.action);
export function validateOperationalPolicy(policy=POLICY){
 if(!plain(policy)||policy.schemaVersion!==1||!plain(policy.ports)||
   Object.keys(policy.ports).length!==Object.keys(FIXED).length||!exact(policy.security,['unknownMethods','unknownCommands','settingsCannotGrantRights','canonicalValidation'])||
   policy.security.unknownMethods!=='DENY'||policy.security.unknownCommands!=='DENY'||
   policy.security.settingsCannotGrantRights!==true||policy.security.canonicalValidation!=='REQUIRED')deny('OPERATIONAL_POLICY_INVALID');
 for(const [name,expected] of Object.entries(FIXED)){
  const actual=policy.ports[name];
  if(!plain(actual)||Object.keys(actual).length!==Object.keys(expected).length||
     Object.entries(expected).some(([key,want])=>Array.isArray(want)?!same(actual[key],want):actual[key]!==want))
   deny('OPERATIONAL_POLICY_INVALID');
 }
 return policy.ports;
}
const actorExists=(world,actorId)=>id(actorId)&&world.frame().residents.some(row=>row.id===actorId);
const goodRoute=a=>a.type==='MOVE_LOCAL'&&exact(a,['type','actorId','x','y'])&&
 Number.isSafeInteger(a.x)&&Number.isSafeInteger(a.y)&&a.x>=0&&a.y>=0||
 a.type==='USE_LOCAL_DOOR'&&exact(a,['type','actorId','doorId','open'])&&id(a.doorId)&&a.open===true;
// Only reuse the canonical interaction radius; no independent pathfinder or new state.
const nearStation=(a,station)=>goodRoute(a)&&a.type==='MOVE_LOCAL'&&
 Number.isSafeInteger(station?.x)&&Number.isSafeInteger(station?.y)&&
 Math.max(Math.abs(a.x-station.x),Math.abs(a.y-station.y))<=1;
// Legacy P06 journals intentionally retain their published approach geometry.
// This is an internal authority check; the raw layout/state is never exposed to a leaf.
function cabinetMovement(world,a){
 const storage=world.propertyState()?.storages?.['house-cabinet'];
 if(nearStation(a,storage))return true;
 const legacy=houseLayout(LEGACY_LAYOUT_ID).HOUSE_LAYOUT;
 const revision=world.localSpaceState?.()?.config?.houseProfile?.layoutRevision;
 return revision===legacy.revision&&nearStation(a,legacy.cabinet);
}
function paidWorkMovement(world,a,actor){
 if(a.type!=='MOVE_LOCAL'||!goodRoute(a))return false;
 const config=world.localSpaceState?.()?.config;
 const desk=workDeskForRevision(config?.houseProfile?.layoutRevision??'');
 const cottage=world.cottageState?.();
 const member=cottage?.residentId===actor;
 if(!member&&desk&&a.x>=desk.x-1&&a.x<=desk.x+desk.w&&a.y>=desk.y-1&&a.y<=desk.y+desk.h)return true;
 const structures=Object.values(world.constructionState?.()?.structures??{});
 return buildingWorkstations(structures.filter(b=>member?b.id===cottage.buildingId:b.blueprintId!==COTTAGE_BLUEPRINT_ID)).some(t=>a.x===t.x&&a.y===t.y);
}
// A movement capability is bound to the current domain destination, not
// merely to a well-shaped MOVE_LOCAL. Derive geometry from the saved layout,
// including construction and doors. No route state or second pathfinder.
function purposeLayout(world,snapshot,structures){
 const config=world.localSpaceState?.()?.config;
 if(!config?.houseProfile?.layoutRevision)return null;
 const base=Object.values(HOUSE_LAYOUTS).find(m=>m.HOUSE_LAYOUT.revision===config.houseProfile.layoutRevision)?.HOUSE_LAYOUT;
 if(!base)return null;
 const layout=layoutWithConstruction(layoutWithExpandedBounds(base,config),structures);
 const occupied=layoutWithOccupiedRoom(layoutWithCottage(layout,world.cottageState?.(),snapshot.residents),world.housingOffers?.()??[],snapshot.residents);
 return config.houseProfile.furnishingPhysics===1?{...occupied,navigationObstacles:config.blocked}:occupied;
}
function purposeRoute(world,a,destinations){
 if(!goodRoute(a)||!destinations.length)return false;
 const snapshot=world.frame(),structures=Object.values(world.constructionState?.()?.structures??{});
 const layout=purposeLayout(world,snapshot,structures);
 if(!layout)return false;
 const personId=a.actorId,careClosed=careClosedFor(world.careState?.(),personId);
 const match=b=>b?.type===a.type&&(a.type==='MOVE_LOCAL'?a.x===b.x&&a.y===b.y:a.doorId===b.doorId&&a.open===b.open);
 const contains=(r,t)=>t.x>=r.x&&t.x<r.x+r.w&&t.y>=r.y&&t.y<r.y+r.h;
 const targets=[];
 for(const {station,radius=0,doors=true} of destinations){
  if(!Number.isSafeInteger(station?.x)||!Number.isSafeInteger(station?.y))continue;
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   const target={x:station.x+dx,y:station.y+dy};
   if(station.contextId&&!layout.regions?.some(r=>r.contextId===station.contextId&&contains(r,target)))continue;
   // The WorldStore revalidates the direct target's physical reachability.
   if(match({type:'MOVE_LOCAL',...target}))return true;
   if(doors&&!targets.some(t=>t.x===target.x&&t.y===target.y))targets.push(target);
  }
 }
 // Only the existing planner's first door or staging tile may be an
 // indirect target. Check those expensive previews after direct matches.
 for(const target of targets)if([false,true].some(preferShortcuts=>match(previewApproach({snapshot,layout,personId,target,careClosed,preferShortcuts})?.action)))return true;
 return false;
}
const marketLocations=world=>Object.values(world.constructionState?.()?.structures??{}).flatMap(building=>{
 const site=buildingMarketSite(building),stall=world.localMarketState()?.stalls?.[building.id];
 return site&&stall?[{site,stall,id:building.id}]:[];
});
function marketDestinations(world,actor,{seller=true}={}){
 const market=world.localMarketState(),life=world.lifeState?.();
 const inv=life?.residents?.[actor]?.inventory;
 const out=[];
 for(const {site,stall,id} of marketLocations(world)){
  if(seller&&stall.shift?.personId===actor&&stall.shift.openedAt===null)out.push({station:{...site.seller,contextId:site.contextId}});
  if(stall.shift&&stall.shift.personId!==actor&&inv&&inv.bread+inv.apple===0&&
     Object.values(stall.stock??{}).some(n=>n>0)&&market.wallets?.[actor]?.balanceCents>0)
   out.push({station:{...site.counter,contextId:site.contextId}});
 }
 return out;
}
function marketAction(world,a){
 if(goodRoute(a))return purposeRoute(world,a,marketDestinations(world,a.actorId));
 const stalled=world.localMarketState()?.stalls??{};
 if(!id(a.stallId)||!Object.hasOwn(stalled,a.stallId))return false;
 if(['MARKET_END_SHIFT','MARKET_START_SHIFT','MARKET_VOLUNTEER'].includes(a.type))
  return exact(a,['type','actorId','stallId']);
 if(a.type==='MARKET_ACCEPT_EMPLOYMENT')return exact(a,['type','actorId','stallId','proposalId'])&&id(a.proposalId);
 if(a.type==='MARKET_BUY')return exact(a,['type','actorId','stallId','food'])&&['bread','apple'].includes(a.food);
 return false;
}
function constructionAction(world,a,actorId){
 if(goodRoute(a)){
  const project=world.constructionState()?.project;
  return project?.workerId===actorId&&['ASSIGNED','PAUSED'].includes(project.status)&&purposeRoute(world,a,[{station:project.site?.workTile}]);
 }
 const f=world.founderAuthorityState();
 if(!f?.founderIds.includes(actorId))return false;
 if(a.type==='FOUNDER_MANDATE_SET'){
  const state=world.constructionState(),consent=world.communityConsentState();
  const active=state?.project;
  const pending=active?.status==='APPROVED'||Object.values(consent?.proposals??{}).some(p=>p.status==='APPROVED'&&parseConstructionProposal(p));
  return pending&&exact(a,['type','actorId','scope','expiresAt'])&&
  a.scope==='PROCUREMENT'&&Number.isSafeInteger(a.expiresAt)&&a.expiresAt>world.frame().simMinute&&a.expiresAt<=world.frame().simMinute+60;
 }
 if(a.type==='FOUNDER_CONSTRUCTION_APPROVE')return exact(a,['type','actorId','commitment','maxCostCents','expiresAt'])&&
  plain(a.commitment)&&['CONSTRUCTION_REGISTER','CONSTRUCTION_ORDER'].includes(a.commitment.type)&&
  constructionControlAction(world,a.commitment)&&Number.isSafeInteger(a.maxCostCents)&&a.maxCostCents>=0&&
  Number.isSafeInteger(a.expiresAt)&&a.expiresAt>world.frame().simMinute&&a.expiresAt<=world.frame().simMinute+60;
 return false;
}
function constructionControlAction(world,a){
 if(!plain(a)||a.actorId!=='world')return false;
 if(a.type==='CONSTRUCTION_REGISTER'){
  if(!exact(a,['type','actorId','proposalId'])||!id(a.proposalId))return false;
  const p=world.communityConsentState()?.proposals?.[a.proposalId];
  return p?.status==='APPROVED'&&!!parseConstructionProposal(p);
 }
 return exact(a,['type','actorId','projectId'])&&id(a.projectId)&&
  world.constructionState()?.project?.id===a.projectId;
}

function civicGreenAction(world,a,actorId){
 const job=world.civicGreenState()?.job;
 if(a.type==='CIVIC_GREEN_ASSIGN')return exact(a,['type','actorId','structureId'])&&id(a.structureId)&&!job&&Object.hasOwn(world.constructionState()?.structures??{},a.structureId);
 if(job?.actorId!==actorId)return false;
 if(a.type==='MOVE_LOCAL'){
  const structure=world.constructionState()?.structures?.[job.structureId];
  return !!structure&&nearStation(a,civicGreenSite(structure));
 }
 return ['CIVIC_GREEN_STEP','CIVIC_GREEN_RELEASE'].includes(a.type)&&exact(a,['type','actorId']);
}
function mandateAction(world,a,scope){
 const minute=world.frame().simMinute;
 return exact(a,['type','actorId','scope','expiresAt'])&&a.scope===scope&&Number.isSafeInteger(a.expiresAt)&&a.expiresAt>minute&&a.expiresAt<=minute+60;
}
function cottageAction(world,a,actorId){
 const c=world.cottageState(),f=world.founderAuthorityState();
 if(!c?.residentId)return false;
 const founder=f?.founderIds.includes(actorId);
 if(a.type==='FOUNDER_MANDATE_SET')return founder&&!!c.request&&mandateAction(world,a,'PROCUREMENT');
 if(['COTTAGE_REQUEST','COTTAGE_ORDER'].includes(a.type))return actorId===c.residentId&&exact(a,['type','actorId','food'])&&['bread','apple'].includes(a.food);
 return ['COTTAGE_REQUEST_APPROVE','COTTAGE_REQUEST_CANCEL'].includes(a.type)&&exact(a,['type','actorId','requestId'])&&id(a.requestId)&&c.request?.id===a.requestId&&(a.type==='COTTAGE_REQUEST_APPROVE'?founder:actorId===c.residentId);
}
function visitorAction(world,a,actorId){
 const f=world.founderAuthorityState(),visits=world.frame().externalVisitors??[];
 const knownContact=EXTERNAL_CONTACTS.some(c=>c.knownBy===actorId);
 if(a.type==='FOUNDER_MANDATE_SET')return f?.founderIds.includes(actorId)&&knownContact&&mandateAction(world,a,'ADMISSION');
 if(a.type==='EXTERNAL_VISIT_INVITE')return exact(a,['type','actorId','contactId'])&&EXTERNAL_CONTACTS.some(c=>c.knownBy===actorId&&c.id===a.contactId);
 const visit=visits.find(v=>v.answer==='ACCEPTED'&&['ACCEPTED','WALKING_IN','WAITING','MET'].includes(v.status));
 if(!visit)return false;
 if(a.type==='EXTERNAL_VISIT_MEET')return exact(a,['type','actorId','visitId'])&&a.visitId===visit.id&&actorId!==visit.inviterId;
 if(goodRoute(a)){
  const spots=[[0,1],[-1,0],[1,0],[0,-1]].map(([dx,dy])=>({station:{x:VISITOR_MEETING_TILE.x+dx,y:VISITOR_MEETING_TILE.y+dy}}));
  return purposeRoute(world,a,spots);
 }
 return a.type==='INTERRUPT_LOCAL'&&exact(a,['type','actorId','reason'])&&a.reason==='SOCIAL';
}
function propertyCommand(a,kind,world){
 const item=world.propertyState()?.items?.[a.itemId];
 if(!item||!id(a.itemId)||!id(a.receiptId)||!kind(item))return false;
 if(a.type==='PROPERTY_TAKE')return exact(a,['type','actorId','itemId','quantity','receiptId'])&&a.quantity===1;
 if(a.type==='PROPERTY_STORE')return exact(a,['type','actorId','itemId','storageId','receiptId'])&&a.storageId==='house-cabinet'&&item.location.kind==='CARRIED'&&item.location.id===a.actorId;
 return false;
}
function waterAction(world,a,actorId){
 const water=world.waterState();if(!water)return false;
 if(a.type==='WATER_PLAN')return exact(a,['type','actorId']);
 if(a.type==='MOVE_LOCAL'){
  if(!water.task){
   const can=world.propertyState()?.items?.['water-canister'];
   const holder=can?.location?.kind==='CARRIED'&&world.frame().residents.find(r=>r.id===can.location.id);
   return water.relayCandidates?.includes(actorId)&&!!holder&&holder.id!==actorId&&!holder.localGoal&&!holder.transit&&nearStation(a,holder.localTile);
  }
  if(water.task.actorId!==actorId)return false;
  if(water.task.phase==='SOURCE'||water.task.phase==='TANK')return nearStation(a,water.task.phase==='SOURCE'?water.config?.well:water.config?.tank);
  return ['COLLECT','STORE'].includes(water.task.phase)&&cabinetMovement(world,a);
 }
 if(a.type==='PROPERTY_HANDOVER'){
  const item=world.propertyState()?.items?.['water-canister'];
  return exact(a,['type','actorId','recipientId','itemId','receiptId'])&&a.itemId==='water-canister'&&id(a.receiptId)&&item?.location.kind==='CARRIED'&&item.location.id===actorId&&water.relayCandidates?.includes(a.recipientId)&&!water.task;
 }
 if(water.task?.actorId!==actorId)return false;
 if(a.type==='WATER_STEP')return exact(a,['type','actorId']);
 if(a.type==='WATER_CANCEL')return exact(a,['type','actorId'])||exact(a,['type','actorId','reason'])&&['WELL_EMPTY','DAILY_LIMIT','PUMP_UNAVAILABLE'].includes(a.reason);
 return propertyCommand(a,i=>i.id==='water-canister',world)&&((a.type==='PROPERTY_TAKE'&&water.task.phase==='COLLECT')||(a.type==='PROPERTY_STORE'&&water.task.phase==='STORE'));
}
function catchmentAction(world,a,actorId){
 const w=world.waterState();if(!w||w.catchment?.installedAt!=null)return false;
 const proposals=world.communityConsentState()?.proposals??{};
 const approved=Object.values(proposals).find(p=>p.summary===WATER_CATCHMENT_SUMMARY&&p.status==='APPROVED');
 if(a.type==='COMMUNITY_PROPOSE')return !w.catchment&&exact(a,['type','actorId','proposalId','areaId','summary'])&&a.areaId==='courtyard-commons'&&a.summary===WATER_CATCHMENT_SUMMARY&&a.proposalId===`water-catchment-${world.frame().simMinute}`;
 if(a.type==='COMMUNITY_VOTE')return !w.catchment&&exact(a,['type','actorId','proposalId','vote'])&&['YES','NO'].includes(a.vote)&&proposals[a.proposalId]?.summary===WATER_CATCHMENT_SUMMARY;
 if(a.type==='FOUNDER_MANDATE_SET')return !w.catchment&&!!approved&&world.founderAuthorityState()?.founderIds.includes(actorId)&&approved.electorate.includes(actorId)&&approved.votes[actorId]==='YES'&&mandateAction(world,a,'PROCUREMENT');
 if(a.type==='WATER_CATCHMENT_ORDER')return !w.catchment&&!!approved&&exact(a,['type','actorId','proposalId'])&&a.proposalId===approved.id;
 if(!w.catchment||w.catchment.deliveredAt===null)return false;
 return nearStation(a,w.config?.well)||a.type==='WATER_CATCHMENT_WORK'&&exact(a,['type','actorId']);
}
function householdPropertyAction(world,a){
 if(a.type==='MOVE_LOCAL')return cabinetMovement(world,a);
 if(!propertyCommand(a,i=>['soap','candle'].includes(i.kind),world))return false;
 if(a.type==='PROPERTY_TAKE')return true;
 const last=latestPropertyMovement(world.propertyState(),a.itemId);
 return last?.kind==='TAKE'&&last.actorId===a.actorId&&last.id.startsWith('prop-auto-');
}
function foodSupplyAction(world,a,actorId){
 const life=world.lifeState(),task=life?.supply?.task;
 if(goodRoute(a)){
  const destinations=[],p=world.propertyState(),cabinet=p?.storages?.['house-cabinet'];
  const returns=supplyBasketReturns({property:p,life,furnishings:world.furnishingState?.({includeSpots:false}),simMinute:world.frame().simMinute});
  if(returns.some(i=>i.location.id===actorId))destinations.push({station:cabinet,radius:1});
  if(task?.actorId===actorId){
   if(task.phase==='COLLECT'){
    destinations.push({station:life.supply.depot,radius:1});
    if(!task.marketId&&Object.values(p?.items??{}).some(i=>sharedSupplyBasket(i)&&i.location.kind==='STORAGE'&&i.location.id==='house-cabinet'))destinations.push({station:cabinet,radius:1});
   }else if(task.phase==='DELIVER'){
    destinations.push({station:life.fridge,radius:1});
    const site=marketLocations(world).find(r=>r.id===task.marketId)?.site;
    if(site)destinations.push({station:{...site.delivery,contextId:site.contextId}});
   }
  }
  return purposeRoute(world,a,destinations);
 }
 if(a.type==='LIFE_SUPPLY_ASSIGN')return !task&&['bread','apple'].includes(a.food)&&(exact(a,['type','actorId','food'])||exact(a,['type','actorId','food','marketId'])&&id(a.marketId)&&Object.hasOwn(world.localMarketState()?.stalls??{},a.marketId));
 if(a.type==='PROPERTY_STORE')return propertyCommand(a,sharedSupplyBasket,world)&&world.propertyState().history.findLast(h=>h.kind!=='DENIED'&&(h.resultItemId??h.itemId)===a.itemId)?.id?.startsWith('prop-basket-supply-take-');
 if(task?.actorId!==actorId)return false;
 if(a.type==='PROPERTY_TAKE')return propertyCommand(a,sharedSupplyBasket,world)&&task.phase==='COLLECT'&&!task.marketId;
 if(a.type==='LIFE_SUPPLY_RELEASE')return exact(a,['type','actorId']);
 if(a.type==='LIFE_SUPPLY_DEPOSIT')return exact(a,['type','actorId'])||exact(a,['type','actorId','toFridge'])&&a.toFridge===true;
 if(a.type==='LIFE_SUPPLY_PICKUP')return exact(a,['type','actorId'])||exact(a,['type','actorId','basketId'])&&id(a.basketId)&&world.propertyState()?.items?.[a.basketId]?.kind==='basket';
 return false;
}
const foodKind=f=>['bread','apple'].includes(f);
const foodReceipt=r=>typeof r==='string'&&/^food-[A-Za-z0-9_-]{6,72}$/.test(r);
const offerId=r=>typeof r==='string'&&/^offer-[A-Za-z0-9_-]{6,72}$/.test(r);
function mealAction(world,a){
 if(a.type==='MOVE_LOCAL')return goodRoute(a);
 if(['LIFE_TAKE','LIFE_EAT'].includes(a.type))return exact(a,['type','actorId','food','receiptId'])&&foodKind(a.food)&&foodReceipt(a.receiptId);
 if(a.type==='GARDEN_EAT')return exact(a,['type','actorId']);
 return ['GARDEN_COOK_EAT','GARDEN_COOK_START'].includes(a.type)&&exact(a,['type','actorId','recipeId'])&&Object.hasOwn(GARDEN_COOK_TIMES,a.recipeId);
}
function residentMealAction(world,a){
 if(a.type==='MOVE_LOCAL'){
  const cottage=world.cottageState();
  const fridge=cottage?.residentId===a.actorId?cottage.fridge:world.lifeState()?.fridge;
  return nearStation(a,fridge);
 }
 return mealAction(world,a);
}
function foodNeedAction(world,a){
 if(goodRoute(a)){
  const cottage=world.cottageState?.(),fridge=cottage?.residentId===a.actorId?cottage.fridge:world.lifeState()?.fridge;
  return purposeRoute(world,a,[{station:fridge,radius:1,doors:false},...marketDestinations(world,a.actorId,{seller:false})]);
 }
 return a.type==='MARKET_BUY'?marketAction(world,a):mealAction(world,a);
}
function cookingAction(world,a,actorId){
 return exact(a,['type','actorId'])&&a.type==='GARDEN_COOK_STEP'&&world.gardenState()?.cooking?.session?.actorId===actorId;
}
function aidRequestAction(world,a,actorId){
 if(['LIFE_AID_REQUEST','LIFE_AID_REQUEST_LOCAL'].includes(a.type))return exact(a,['type','actorId','helperId','food'])&&foodKind(a.food)&&a.helperId!==actorId&&actorExists(world,a.helperId);
 if(!exact(a,['type','actorId','requestId','response'])||!foodReceipt(a.requestId))return false;
 const local=a.type==='LIFE_AID_ANSWER_LOCAL';
 if(local!==a.requestId.startsWith('food-request-local-'))return false;
 const req=world.lifeState()?.history?.find(e=>e.kind==='AID_REQUEST'&&e.id===a.requestId);
 // Missing/stale requests are rejected by the canonical domain (soft error).
 return a.type==='LIFE_AID_RECEIVE'?['ACCEPT','DECLINE'].includes(a.response)&&(!req||req.actorId===actorId):['OFFER','DECLINE'].includes(a.response)&&(!req||req.otherId===actorId);
}
function socialFoodAction(world,a,actorId){
 if(a.type==='LIFE_TAKE')return mealAction(world,a);
 if(a.type.startsWith('LIFE_AID_'))return aidRequestAction(world,a,actorId);
 if(['LIFE_OFFER','LIFE_OFFER_TIMED'].includes(a.type))return exact(a,['type','actorId','recipientId','food','offerId'])&&foodKind(a.food)&&offerId(a.offerId)&&a.recipientId!==actorId&&actorExists(world,a.recipientId);
 const offer=world.lifeState()?.offers?.[a.offerId];
 if(!offerId(a.offerId))return false;
 if(a.type==='LIFE_RESPOND')return exact(a,['type','actorId','offerId','response'])&&['ACCEPT','DECLINE'].includes(a.response)&&(!offer||offer.to===actorId);
 return exact(a,['type','actorId','offerId'])&&(!offer||offer.from===actorId);
}
function foodAidAction(world,a,actorId){
 return ['LIFE_TAKE','LIFE_EAT'].includes(a.type)?mealAction(world,a):aidRequestAction(world,a,actorId);
}
const fields=(a,...keys)=>exact(a,['type','actorId',...keys]);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const money=n=>Number.isSafeInteger(n)&&n>=0;
const founder=(w,id)=>w.founderAuthorityState()?.founderIds.includes(id);
function livelihoodAction(w,a,actor){
 const l=w.livelihoodState();if(!l)return false;
 if(a.type==='MOVE_LOCAL')return l.active?.actorId===actor&&paidWorkMovement(w,a,actor);
 if(a.type==='FOUNDER_MANDATE_SET')return founder(w,actor)&&mandateAction(w,a,'EXTERNAL_WORK');
 if(a.type==='LIVELIHOOD_AUTHORIZE')return founder(w,actor)&&fields(a);
 if(a.type==='LIVELIHOOD_CLAIM')return fields(a,'authorizationId')&&id(a.authorizationId)&&l.authorization?.id===a.authorizationId;
 return a.type==='LIVELIHOOD_ACCEPT'&&fields(a)&&!w.founderAuthorityState();
}
function toolItem(p,item){return !!p?.items?.[item]&&Object.hasOwn(p.maintenance?.roots??{},item);}
function toolTake(w,a){const p=w.propertyState();return fields(a,'itemId','receiptId')&&toolItem(p,a.itemId)&&a.receiptId===`prop-tool-take-${w.frame().worldVersion}`;}
function gardenAction(w,a,actor){
 const g=w.gardenState();if(!g)return false;const job=gardenActorJob(g,actor);
 if(a.type==='MOVE_LOCAL'){
  const fridge=w.lifeState()?.fridge;
  if(job){
   if(job.phase==='DELIVER')return nearStation(a,fridge);
   if(nearStation(a,g.plots.find(p=>p.id===job.plotId)))return true;
   const p=w.propertyState();
   return job.observedAt===null&&nearStation(a,p?.storages?.['house-cabinet'])&&Object.values(p?.items??{}).some(i=>i.location.kind==='STORAGE'&&i.location.id==='house-cabinet'&&i.quantity>0&&Object.hasOwn(p.maintenance?.roots??{},i.id)&&TOOL_CATALOG[i.kind]?.phase===job.phase&&p.maintenance?.durability?.[i.id]>0);
  }
  if(gardenJobs(g).some(j=>j.actorId===null&&j.phase==='DELIVER'&&nearStation(a,g.plots.find(p=>p.id===j.plotId))))return true;
  const free=g.advanced?gardenFreeSeeds(g):g.seeds;
  return free===0&&g.seeds<6&&g.stored>=2&&g.plots.some(p=>p.plantedAt===null&&!gardenPlotJob(g,p.id))&&nearStation(a,fridge);
 }
 if(a.type==='PROPERTY_TAKE')return !!job&&toolTake(w,a)&&TOOL_CATALOG[w.propertyState().items[a.itemId].kind]?.phase===job.phase;
 if(a.type==='GARDEN_ASSIGN')return fields(a,'plotId')&&g.plots.some(p=>p.id===a.plotId);
 if(a.type==='GARDEN_SAVE_SEED')return fields(a);
 if(!job)return false;
 if(a.type==='GARDEN_HANDOVER')return fields(a,'recipientId')&&job.phase==='DELIVER'&&a.recipientId!==actor&&actorExists(w,a.recipientId);
 return ['GARDEN_STEP','GARDEN_RELEASE'].includes(a.type)&&fields(a);
}
function gardenExportAction(w,a,actor){
 if(!founder(w,actor))return false;
 if(a.type==='FOUNDER_MANDATE_SET')return mandateAction(w,a,'EXTERNAL_WORK');
 return fields(a,'cropId','quantity')&&Object.hasOwn(GARDEN_CROPS,a.cropId)&&positive(a.quantity)&&a.quantity<=GARDEN_EXPORT_MAX_UNITS_V1;
}
// Maintenance has several pre-job flows (procurement, returns, equipment and
// furniture). Restrict their physical destination families without reimplementing
// the elective policy's priorities. Active repair jobs never issue movement.
function maintenanceMovement(w,a,actor,p,m){
 if(m.job||m.infrastructure?.equipment?.job)return false;
 const frame=w.frame(),structures=Object.values(w.constructionState?.()?.structures??{});
 const layout=purposeLayout(w,frame,structures);
 if(!layout)return false;
 const destinations=[{station:p.storages?.['house-cabinet'],radius:1,doors:false},
  {station:layout.points?.find(t=>t.id==='house-workbench'),doors:false}];
 const conditions=m.infrastructure?.equipment?.condition??{};
 // Purchasing uses the same published workstation access as paid work.
 if(paidWorkMovement(w,a,actor))return true;
 if(conditions.stove<=60)destinations.push({station:w.lifeState?.()?.fridge,radius:1,doors:false});
 if(conditions.pump<=60)destinations.push({station:w.waterState?.()?.config?.well,radius:1,doors:false});
 if(m.infrastructure?.equipment?.doorRepairs)for(const d of layout.doors??[]){
  if(conditions[`door:${d.id}`]<=60)for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])destinations.push({station:{x:d.x+dx,y:d.y+dy}});
 }
 const shipment=Object.values(p.items??{}).some(i=>i.quantity>0&&i.location?.kind==='GATE'&&Object.hasOwn(m.roots??{},i.id)&&
  (i.owner?.id===actor||i.kind==='repairkit'&&i.owner?.kind==='COMMUNITY'&&w.cottageState?.()?.residentId!==actor));
 if(shipment)destinations.push({station:w.lifeState?.()?.supply?.depot,radius:1,doors:false});
 for(const row of w.furnishingUseState?.()??[])if(row.actorId===actor&&row.repairNeeded&&row.repairEligible&&!row.use)
  for(const station of row.accessTiles??[])destinations.push({station,doors:false});
 const partner=id=>frame.residents.find(r=>r.id===id);
 const addPartner=id=>{const r=partner(id);if(r?.localTile)destinations.push({station:{...r.localTile,contextId:r.contextId},radius:1,doors:false});};
 for(const c of m.trade?.contracts??[])if(c.status==='BORROWED'&&c.recipientId===actor&&
  (p.simMinute>=c.acceptedAt+c.duration||m.durability?.[c.itemId]<=0))addPartner(c.ownerId);
 for(const c of m.services?.contracts??[])if(c.workerId===actor&&['READY','RETURN_DUE'].includes(c.status))addPartner(c.clientId);
 return purposeRoute(w,a,destinations);
}
function maintenanceAction(w,a,actor){
 const p=w.propertyState(),m=p?.maintenance;if(!m)return false;
 // A started maintenance job is stepped or cancelled in place. The dispatcher
 // returns immediately in either active-job branch and never issues travel.
 if(goodRoute(a))return maintenanceMovement(w,a,actor,p,m);
 if(a.type==='PROPERTY_TAKE')return toolTake(w,a);
 if(a.type==='PROPERTY_STORE')return fields(a,'itemId','storageId','receiptId')&&p.items[a.itemId]?.location.kind==='CARRIED'&&p.items[a.itemId].location.id===actor&&a.storageId==='house-cabinet'&&a.receiptId===`prop-tool-store-${w.frame().worldVersion}`;
 if(['TOOL_STEP','TOOL_CANCEL'].includes(a.type))return fields(a)&&m.job?.actorId===actor;
 if(['TOOL_EQUIPMENT_STEP','TOOL_EQUIPMENT_CANCEL'].includes(a.type))return fields(a)&&m.infrastructure?.equipment?.job?.actorId===actor;
 if(a.type==='TOOL_EQUIPMENT_START')return fields(a,'equipment')&&Object.hasOwn(m.infrastructure?.equipment?.condition??{},a.equipment);
 if(a.type==='TOOL_COLLECT'){
  if(!fields(a,'itemId')||!toolItem(p,a.itemId))return false;
  const item=p.items[a.itemId],order=m.orders.find(o=>o.id===a.itemId);
  if(!order?.delivered||order.kind!==item.kind||item.location.kind!=='GATE')return false;
  // Communal replenishment belongs to the household, not to the purchaser.
  // The domain still checks physical presence, eligibility and free hands.
  if(order.fund==='COMMUNITY')return item.kind==='repairkit'&&item.owner.kind==='COMMUNITY'&&item.owner.id===null&&w.cottageState()?.residentId!==actor;
  return ['PERSONAL','EARNED'].includes(order.fund)&&order.actorId===actor&&item.owner.kind==='RESIDENT'&&item.owner.id===actor;
 }
 if(a.type==='TOOL_ORDER')return fields(a,'kind')&&Object.hasOwn(TOOL_CATALOG,a.kind);
 if(a.type==='TOOL_START')return fields(a,'kind','target')&&(['DIAGNOSE','REPAIR','RECYCLE'].includes(a.kind)&&toolItem(p,a.target)||a.kind==='CRAFT'&&(a.target===null||Object.hasOwn(MANUFACTURING_RECIPES,a.target)));
 if(a.type==='COMMUNITY_PROPOSE')return fields(a,'proposalId','areaId','summary')&&a.proposalId===`maintenance-kit-${w.frame().worldVersion}`&&a.areaId==='courtyard-commons'&&a.summary===COMMUNITY_REPAIR_SUMMARY;
 if(['COMMUNITY_VOTE','TOOL_COMMUNITY_ORDER'].includes(a.type)){
  const proposal=w.communityConsentState()?.proposals?.[a.proposalId];
  return proposal?.summary===COMMUNITY_REPAIR_SUMMARY&&(a.type==='COMMUNITY_VOTE'?fields(a,'proposalId','vote')&&['YES','NO'].includes(a.vote):fields(a,'proposalId'));
 }
 if(a.type==='TOOL_OFFER')return fields(a,'itemId','recipientId','kind','price','duration')&&toolItem(p,a.itemId)&&p.items[a.itemId].owner.id===actor&&actorExists(w,a.recipientId)&&a.recipientId!==actor&&(['SALE','LOAN'].includes(a.kind))&&money(a.price)&&money(a.duration);
 if(a.type==='TOOL_SERVICE_OFFER')return fields(a,'workerId','kind','target','inputs','price')&&actorExists(w,a.workerId)&&a.workerId!==actor&&money(a.price)&&Array.isArray(a.inputs)&&a.inputs.length>0&&a.inputs.length<=3&&a.inputs.every(i=>toolItem(p,i)&&p.items[i].owner.id===actor)&&((a.kind==='REPAIR'&&toolItem(p,a.target)&&p.items[a.target].owner.id===actor)||(a.kind==='CRAFT'&&Object.hasOwn(MANUFACTURING_RECIPES,a.target)));
 if(!fields(a,'contractId')||!id(a.contractId))return false;
 if(a.type.startsWith('TOOL_SERVICE_'))return m.services?.contracts.some(c=>c.id===a.contractId&&c.workerId===actor);
 return m.trade?.contracts.some(c=>c.id===a.contractId&&c.recipientId===actor);
}
function workContinuationAction(w,a,actor){
 const jobs=w.propertyState()?.workshop?.jobs??{};
 if(goodRoute(a)){
  const frame=w.frame(),sites=[...buildingProductionStations(Object.values(w.constructionState()?.structures??{})),...(frame.housePracticeStation?[frame.housePracticeStation]:[])];
  const destinations=Object.values(jobs).filter(j=>j.actorId===actor).flatMap(j=>sites.filter(site=>site.structureId===j.structureId).map(station=>({station})));
  return purposeRoute(w,a,destinations);
 }
 return fields(a,'jobId')&&jobs[a.jobId]?.actorId===actor;
}
const workHash=(...parts)=>createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,24);
function workshopAction(w,a,actor){
 const p=w.propertyState();if(!p)return false;
 const frame=w.frame(),sites=[...buildingProductionStations(Object.values(w.constructionState()?.structures??{})),...(frame.housePracticeStation?[frame.housePracticeStation]:[])];
 const siteFor=id=>sites.find(s=>s.structureId===id);
 if(goodRoute(a)){
  const items=Object.values(p.items??{}).filter(i=>i.quantity>0&&i.owner?.kind==='COMMUNITY'&&i.access==='COMMUNITY');
  const destinations=[];
  const cargo=items.filter(i=>i.location.kind==='CARRIED'&&i.location.id===actor);
  const storageDestination=storage=>({station:storage,radius:storage?.kind==='SHED'&&Object.values(w.constructionState()?.structures??{}).some(b=>b.doorId&&b.storage?.id===storage.id)?0:1});
  const carriedReceipts=cargo.map(i=>({i,last:latestPropertyMovement(p,i.id)})).filter(({last})=>last?.kind==='TAKE'&&last.actorId===actor&&last.id.startsWith('prop-craft-supply-'));
  for(const site of sites){
   const recipes=site.recipeIds.map(assemblyRecipeById).filter(Boolean),storage=p.storages[site.storageId];
   const input=i=>recipes.some(r=>(r.inputs[i.kind]??0)>0);
   const prefix=`prop-craft-supply-${workHash(`workshop:${site.structureId}`).slice(0,12)}-`;
   const carried=carriedReceipts.some(({i,last})=>input(i)&&last.id.startsWith(prefix));
   const home=site.structureId==='house-workbench';
   const output=home&&cargo.some(i=>!latestPropertyMovement(p,i.id)&&(p.workshop?.receipts??[]).some(r=>r.actorId===actor&&r.structureId===site.structureId&&r.outputId===i.id&&r.purpose==='PRACTICE'&&r.practiceVersion===2));
   if(carried||output){
    destinations.push(storageDestination(storage));
    if(home&&carried)destinations.push({station:site});
    continue;
   }
   if(carriedReceipts.length)continue;
   const count=kind=>items.filter(i=>i.kind===kind&&i.location.kind==='STORAGE'&&i.location.id===site.storageId).reduce((sum,i)=>sum+i.quantity,0);
   for(const recipe of recipes){
    if(home){
     if(Object.entries(recipe.inputs).every(([kind,n])=>count(kind)>=n))destinations.push(storageDestination(storage));
     continue;
    }
    const shortage=Object.entries(recipe.inputs).find(([kind,n])=>count(kind)<n);
    if(!shortage){destinations.push({station:site});continue;}
    for(const i of items)if(i.kind===shortage[0]&&i.location.kind==='STORAGE'&&i.location.id!==site.storageId&&p.storages[i.location.id]?.kind!=='WARDROBE')destinations.push(storageDestination(p.storages[i.location.id]));
   }
  }
  return purposeRoute(w,a,destinations);
 }
 if(a.type==='WORKSHOP_START')return (fields(a,'structureId','recipeId','jobId')||fields(a,'structureId','recipeId','jobId','purpose')&&a.purpose==='PRACTICE'||fields(a,'structureId','recipeId','jobId','purpose','practiceVersion')&&a.purpose==='PRACTICE'&&a.practiceVersion===2)&&id(a.structureId)&&/^craft-[A-Za-z0-9_-]{8,64}$/.test(a.jobId)&&!!assemblyRecipeById(a.recipeId)&&siteFor(a.structureId)?.recipeIds.includes(a.recipeId)&&(a.structureId!=='house-workbench'||a.practiceVersion===2);
 const item=p.items[a.itemId];if(!item||item.owner.kind!=='COMMUNITY'||item.access!=='COMMUNITY')return false;
 const inputLimit=site=>Math.max(0,...site.recipeIds.map(r=>assemblyRecipeById(r)?.inputs[item.kind]??0));
 if(a.type==='PROPERTY_TAKE')return fields(a,'itemId','receiptId','quantity')&&item.location.kind==='STORAGE'&&p.storages[item.location.id]?.kind!=='WARDROBE'&&positive(a.quantity)&&a.quantity<=item.quantity&&sites.some(site=>{
  const sid=`workshop:${site.structureId}`;
  return a.quantity<=inputLimit(site)&&a.receiptId===`prop-craft-supply-${workHash(sid).slice(0,12)}-${workHash(sid,actor,item.id,frame.worldVersion).slice(0,12)}`;
 });
 if(!fields(a,'itemId','storageId','receiptId')||item.location.kind!=='CARRIED'||item.location.id!==actor)return false;
 return sites.some(site=>{
  const sid=`workshop:${site.structureId}`;
  const last=latestPropertyMovement(p,item.id);
  const receipt=last?.kind==='TAKE'&&last.actorId===actor&&last.id.startsWith(`prop-craft-supply-${workHash(sid).slice(0,12)}-`);
  if(site.structureId==='house-workbench'){
   if(a.storageId!==site.storageId||a.storageId!=='house-cabinet'||a.receiptId!==`prop-craft-home-return-${workHash(item.id,frame.worldVersion)}`)return false;
   if(receipt&&inputLimit(site)>0)return true;
   // Home practice creates its finished output in the maker's hands, not
   // through PROPERTY_TAKE. Authorize its return only by the canonical
   // completion receipt for this actor, station and exact produced item.
   return !last&&(p.workshop?.receipts??[]).some(r=>r.structureId===site.structureId&&r.actorId===actor&&r.outputId===item.id&&r.purpose==='PRACTICE'&&r.practiceVersion===2&&site.recipeIds.includes(r.recipeId)&&assemblyRecipeById(r.recipeId)?.output.kind===item.kind);
  }
  return !!receipt&&inputLimit(site)>0&&a.storageId===site.storageId&&a.receiptId===`prop-craft-store-${workHash(sid,actor,item.id,frame.worldVersion)}`;
 });
}
const tileShape=t=>exact(t,['x','y'])&&Number.isSafeInteger(t.x)&&Number.isSafeInteger(t.y)&&t.x>=0&&t.y>=0;
const sameTile=(a,b)=>a?.x===b?.x&&a?.y===b?.y;
function furnishingAction(w,a,actor){
 const design=w.furnishingState({includeSpots:false});if(!design)return false;
 if(goodRoute(a)){
  const destinations=design.orders.filter(o=>o.actorId===actor).flatMap(o=>{
   if(o.status==='DELIVERED'&&design.pickup)return [[0,0],[0,-1],[-1,0],[1,0],[0,1]].map(([dx,dy])=>({station:{x:design.pickup.x+dx,y:design.pickup.y+dy}}));
   if(o.status==='CARRIED')return (o.blocking?o.accessTiles??[]:[o.tile]).map(station=>({station}));
   return [];
  });
  return purposeRoute(w,a,destinations);
 }
 if(a.type==='FURNISH_APPOINT')return fields(a,'proposalId')&&design.candidateId===actor&&design.proposals.some(p=>p.id===a.proposalId&&p.actorId===actor&&!p.productId&&!p.used&&p.status==='APPROVED');
 if(['FURNISH_COLLECT','FURNISH_PLACE'].includes(a.type))return fields(a,'orderId')&&design.orders.some(o=>o.id===a.orderId&&o.actorId===actor&&o.status===(a.type==='FURNISH_COLLECT'?'DELIVERED':'CARRIED'));
 if(!fields(a,'productId','roomId','tile','proposalId')||!tileShape(a.tile))return false;
 const room=design.rooms.find(r=>r.id===a.roomId),product=design.products.find(p=>p.id===a.productId&&p.stock>0);if(!room||!product)return false;
 if(a.type==='FURNISH_PROPOSE')return design.architect?.personId===actor&&room.scope==='PUBLIC'&&product.kind==='decoration'&&a.proposalId===`courtyard-design-${w.frame().worldVersion}`;
 const authority=w.founderAuthorityState();
 return a.type==='FURNISH_ORDER'&&room.ownerId===actor&&a.proposalId===null&&(!authority||authority.founderIds.includes(actor)&&(authority.mandates[actor]?.PROCUREMENT??-1)>w.frame().simMinute);
}
function furnishingUseAction(w,a,actor){
 const rows=w.furnishingUseState();
 if(goodRoute(a))return purposeRoute(w,a,rows.filter(r=>r.use?.actorId===actor&&r.use.startedAt===null).map(r=>({station:r.use.target})));
 const row=rows.find(r=>r.orderId===a.orderId);if(!row)return false;
 if(['FURNISH_USE_START','FURNISH_USE_CANCEL'].includes(a.type))return fields(a,'orderId')&&row.use?.actorId===actor;
 if(row.actorId!==actor||row.use||!tileShape(a.tile)||!row.accessTiles.some(t=>sameTile(t,a.tile)))return false;
 if(a.type==='FURNISH_USE_REPAIR')return fields(a,'orderId','tile','hammerId')&&row.repairNeeded&&row.repairEligible&&!!row.repairHammerId&&a.hammerId===row.repairHammerId;
 return a.type==='FURNISH_USE_RESERVE'&&fields(a,'orderId','tile')&&row.eligible;
}
function residencyDiscussionAction(w,a,actor){
 const f=w.frame();return fields(a,'visitId')&&(f.externalVisitors??[]).some(v=>v.id===a.visitId&&v.inviterId===actor&&v.answer==='ACCEPTED'&&v.metAt!==null&&f.simMinute-v.metAt<=1440);
}
function residencyDecisionAction(w,a,actor){
 const f=w.frame(),authority=w.founderAuthorityState(),prospects=f.residencyProspects??[];
 if(a.type==='RESIDENCE_VOTE')return fields(a,'prospectId','vote')&&['YES','NO'].includes(a.vote)&&prospects.some(p=>p.id===a.prospectId&&p.status==='INTERESTED'&&p.electorate.includes(actor)&&!Object.hasOwn(p.votes,actor));
 if(a.type==='FOUNDER_MANDATE_SET')return authority?.founderIds.includes(actor)&&mandateAction(w,a,'ADMISSION')&&prospects.some(p=>p.sponsorId===actor&&p.status==='SUPPORTED'&&p.votes?.[actor]==='YES');
 if(a.type!=='RESIDENCE_ROOM_OFFER'||!fields(a,'prospectId','buildingId','roomId')||authority&&(!authority.founderIds.includes(actor)||(authority.mandates[actor]?.ADMISSION??-1)<=f.simMinute))return false;
 return prospects.some(p=>p.id===a.prospectId&&p.sponsorId===actor&&p.status==='SUPPORTED'&&!f.residents.some(r=>r.id===p.contactId))&&w.housingUnits().some(u=>u.buildingId===a.buildingId&&u.roomId===a.roomId);
}
const actorValidators={market:marketAction,construction:constructionAction,civicGreen:civicGreenAction,cottage:cottageAction,visitor:visitorAction,water:waterAction,catchment:catchmentAction,property:householdPropertyAction,foodSupply:foodSupplyAction,residentMeal:residentMealAction,foodNeeds:foodNeedAction,cooking:cookingAction,socialFood:socialFoodAction,foodAid:foodAidAction,livelihood:livelihoodAction,garden:gardenAction,gardenExport:gardenExportAction,maintenance:maintenanceAction,workContinuation:workContinuationAction,workshop:workshopAction,furnishing:furnishingAction,furnishingUse:furnishingUseAction,residencyDiscussion:residencyDiscussionAction,residencyDecision:residencyDecisionAction};

function createPort(world,branch,policy=POLICY){
 validateOperationalPolicy(policy);
 const rights=FIXED[branch];
 if(!world||typeof world.frame!=='function'||typeof world.npc!=='function')deny('OPERATIONAL_WORLD_INVALID');
 const port=Object.create(null);
 for(const name of rights.reads){
  if(typeof world[name]!=='function')deny('OPERATIONAL_WORLD_INVALID');
  port[name]=(...args)=>{
   if(!(branch==='furnishing'&&name==='furnishingState'?args.length===1&&exact(args[0],['includeSpots'])&&typeof args[0].includeSpots==='boolean':permittedOperationalRead(name,args)))deny('OPERATIONAL_READ_DENIED');
   return copy(world[name](...copy(args)));
  };
 }
 if(branch!=='supplier'&&branch!=='livelihoodOffers')port.npc=actorId=>{
  if(!actorExists(world,actorId))deny('OPERATIONAL_ACTOR_DENIED');
  const actor=Object.create(null);
  if(rights.actorReads.includes('personality'))actor.personality=()=>copy(world.npc(actorId).personality());
  if(rights.actorReads.includes('relationshipTo'))actor.relationshipTo=(...args)=>{
   if(args.length!==1||!actorExists(world,args[0])||args[0]===actorId)deny('OPERATIONAL_READ_DENIED');
   return copy(world.npc(actorId).relationshipTo(args[0]));
  };
  if(rights.actorReads.includes('development'))actor.development=(...args)=>{if(args.length)deny('OPERATIONAL_READ_DENIED');return copy(world.npc(actorId).development());};
  if(rights.actorReads.includes('recall'))actor.recall=(...args)=>{
   const q=args[0];if(args.length!==1||!exact(q,['query','knowledgeType','limit','includeUnconfirmed'])||typeof q.query!=='string'||q.query.length<1||q.query.length>160||q.knowledgeType!=='EXPERIENCED'||q.limit!==32||q.includeUnconfirmed!==false)deny('OPERATIONAL_READ_DENIED');
   return copy(world.npc(actorId).recall(copy(q)));
  };
  actor.submit=envelope=>{
   if(!validEnvelope(envelope))deny('OPERATIONAL_COMMAND_INVALID');
   const a=envelope.action;
   if(!rights.actorCommands.includes(a.type))deny('OPERATIONAL_SCOPE_DENIED');
   if(a.actorId!==actorId||!actorExists(world,actorId))deny('OPERATIONAL_ACTOR_DENIED');
   if(!actorValidators[branch](world,a,actorId))
    deny('OPERATIONAL_COMMAND_INVALID');
   return world.npc(actorId).submit(copy(envelope));
  };
  return Object.freeze(actor);
 };
 if(branch==='construction')port.constructionControl=envelope=>{
  if(!validEnvelope(envelope))deny('OPERATIONAL_COMMAND_INVALID');
  if(!rights.controlCommands.includes(envelope.action.type))deny('OPERATIONAL_SCOPE_DENIED');
  if(!constructionControlAction(world,envelope.action))deny('OPERATIONAL_COMMAND_INVALID');
  return world.constructionControl(copy(envelope));
 };
 if(branch==='water'||branch==='catchment')port.waterControl=envelope=>{
  if(!validEnvelope(envelope)||!exact(envelope.action,['type'])||envelope.idempotencyKey!==`water-control-auto-${envelope.expectedVersion}`)deny('OPERATIONAL_COMMAND_INVALID');
  if(!rights.controlCommands.includes(envelope.action.type))deny('OPERATIONAL_SCOPE_DENIED');
  return world.waterControl(copy(envelope));
 };
 if(branch==='cottage')port.cottageControl=request=>{
  if(!exact(request,['type','expectedVersion','idempotencyKey'])||!version(request.expectedVersion)||
   !rights.controlCommands.includes(request.type)||request.idempotencyKey!==`cottage-control-${request.type.toLowerCase().replace('_','-')}-${request.expectedVersion}`||!world.cottageState())deny('OPERATIONAL_COMMAND_INVALID');
  return world.cottageControl(copy(request));
 };
 if(branch==='livelihood'||branch==='livelihoodOffers')port.livelihoodControl=envelope=>{
  if(!validEnvelope(envelope)||!exact(envelope.action,['type']))deny('OPERATIONAL_COMMAND_INVALID');
  const type=envelope.action.type;if(!rights.controlCommands.includes(type))deny('OPERATIONAL_SCOPE_DENIED');
  const l=world.livelihoodState(),now=world.frame().simMinute;
  const key=type==='LIVELIHOOD_AUTH_EXPIRE'&&l?.authorization&&now>=l.authorization.expiresAt?`expire-${l.authorization.id}`:type==='LIVELIHOOD_RENEW'&&l&&commissionRenewalDue(l,now)?`renew-${now}`:type==='LIVELIHOOD_OBSERVE_V2'&&l?.active?`observe-${l.active.id}-${now}`:type==='LIVELIHOOD_CANCEL'&&l?.active?`cancel-${l.active.id}`:null;
  if(!key||envelope.idempotencyKey!==`livelihood-control-${key}`)deny('OPERATIONAL_COMMAND_INVALID');
  return world.livelihoodControl(copy(envelope));
 };
 if(branch==='maintenance')port.toolControl=envelope=>{
  if(!validEnvelope(envelope)||!exact(envelope.action,['type']))deny('OPERATIONAL_COMMAND_INVALID');
  if(!rights.controlCommands.includes(envelope.action.type))deny('OPERATIONAL_SCOPE_DENIED');
  if(envelope.idempotencyKey!==`tool-control-deliver-${envelope.expectedVersion}`||!world.propertyState()?.maintenance?.orders.some(o=>!o.delivered&&o.due<=world.frame().simMinute))deny('OPERATIONAL_COMMAND_INVALID');
  return world.toolControl(copy(envelope));
 };
 if(branch==='furnishing')port.furnishingDelivery=(...args)=>{
  const [orderId,v]=args;if(args.length!==2||!id(orderId)||!version(v)||v!==world.frame().worldVersion||world.furnishingDeliveryDue()!==orderId)deny('OPERATIONAL_COMMAND_INVALID');
  return world.furnishingDelivery(orderId,v);
 };
 if(branch==='furnishingUse')port.furnishingUseObserve=(...args)=>{
  const [orderId,v]=args;if(args.length!==2||!id(orderId)||!version(v)||v!==world.frame().worldVersion)deny('OPERATIONAL_COMMAND_INVALID');
  const row=world.furnishingUseState().find(r=>r.orderId===orderId),u=row?.use,now=world.frame().simMinute;
  if(!u||now<=u.observedAt||!(u.startedAt!==null||!row.eligible||now-u.reservedAt>=45))deny('OPERATIONAL_COMMAND_INVALID');
  return world.furnishingUseObserve(orderId,v);
 };
 if(branch==='supplier')port.respondSupplier=request=>{
  if(!exact(request,['idempotencyKey','expectedVersion','proposalId'])||
     !version(request.expectedVersion)||!id(request.proposalId)||
     request.idempotencyKey!==`supplier-reply-${request.proposalId}`)deny('OPERATIONAL_COMMAND_INVALID');
  const consent=world.communityConsentState();
  const proposal=consent?.proposals?.[request.proposalId];
  if(!/^trade-[a-f0-9]{24}$/.test(request.proposalId)||
     !/^Haendlerkontakt\|v1\|(general|building|tools|furnishings|food)\|([1-9]|1[0-6])$/.test(proposal?.summary??'')||
     !consent?.supplierSearches?.[request.proposalId]||consent?.supplierResponses?.[request.proposalId])
   deny('OPERATIONAL_COMMAND_INVALID');
  return world.respondSupplier(copy(request));
 };
 return Object.freeze(port);
}
export const createMarketPort=(world,policy)=>createPort(world,'market',policy);
export const createConstructionPort=(world,policy)=>createPort(world,'construction',policy);
export const createSupplierPort=(world,policy)=>createPort(world,'supplier',policy);

export const createCivicGreenPort=(world,policy)=>createPort(world,'civicGreen',policy);
export const createCottagePort=(world,policy)=>createPort(world,'cottage',policy);
export const createVisitorPort=(world,policy)=>createPort(world,'visitor',policy);

export const createWaterPort=(world,policy)=>createPort(world,'water',policy);
export const createCatchmentPort=(world,policy)=>createPort(world,'catchment',policy);
export const createPropertyPort=(world,policy)=>createPort(world,'property',policy);
export const createFoodSupplyPort=(world,policy)=>createPort(world,'foodSupply',policy);

/** Verification only: the route adviser can inspect copies of frame/event
 * history, but cannot call any mutation or inspect the raw WorldStore. */
export function createDepotRouteAdviser(world,choose){
 if(choose===undefined)return undefined;
 if(typeof choose!=='function')deny('OPERATIONAL_ADVISER_INVALID');
 const read=Object.freeze({frame:()=>copy(world.frame()),events:query=>{
  if(!exact(query,['after','limit'])||!version(query.after)||!Number.isSafeInteger(query.limit)||query.limit<1||query.limit>500)deny('DEPOT_EVENT_QUERY_INVALID');
  return copy(world.events(copy(query)));
 }});
 return ({actorId,depot,routes})=>choose({world:read,actorId,depot:copy(depot),routes:copy(routes)});
}

export const createResidentMealPort=(world,policy)=>createPort(world,'residentMeal',policy);
export const createFoodNeedsPort=(world,policy)=>createPort(world,'foodNeeds',policy);
export const createCookingPort=(world,policy)=>createPort(world,'cooking',policy);
export const createSocialFoodPort=(world,policy)=>createPort(world,'socialFood',policy);
export const createFoodAidPort=(world,policy)=>createPort(world,'foodAid',policy);
/** Bind the soft-submit callback to an already attenuated capability, never raw world. */
export function createFoodSoftSubmit(port){
 return (personId,action,key,softCodes)=>{
  if(!plain(action)||Object.hasOwn(action,'actorId'))deny('OPERATIONAL_COMMAND_INVALID');
  try{port.npc(personId).submit({idempotencyKey:key,expectedVersion:port.frame().worldVersion,action:{actorId:personId,...action}});return true;}
  catch(err){if(!String(err?.code).startsWith('OPERATIONAL_')&&softCodes.includes(err?.code))return false;throw err;}
 };
}

export const createLivelihoodPort=(world,policy)=>createPort(world,'livelihood',policy);
export const createLivelihoodOffersPort=(world,policy)=>createPort(world,'livelihoodOffers',policy);
export const createGardenPort=(world,policy)=>createPort(world,'garden',policy);
export const createGardenExportPort=(world,policy)=>createPort(world,'gardenExport',policy);
export const createMaintenancePort=(world,policy)=>createPort(world,'maintenance',policy);
export const createWorkContinuationPort=(world,policy)=>createPort(world,'workContinuation',policy);
export const createWorkshopPort=(world,policy)=>createPort(world,'workshop',policy);

export const createFurnishingPort=(world,policy)=>createPort(world,'furnishing',policy);
export const createFurnishingUsePort=(world,policy)=>createPort(world,'furnishingUse',policy);
export const createResidencyDiscussionPort=(world,policy)=>createPort(world,'residencyDiscussion',policy);
export const createResidencyDecisionPort=(world,policy)=>createPort(world,'residencyDecision',policy);
