import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from './settlement-layout.mjs';
import {availableConstructionParcels,dispatchConstruction} from './construction-policy.mjs';
import {dispatchSettlementDecisions} from './settlement-decisions.mjs';
import {dispatchSupplierResponses} from './settlement-development.mjs';
import {projectHousingNeeds} from './need-decisions.mjs';
import {applyDomainEvent,initialDomainState,nextDomainSchedulerChanges,prepareDomainAction,
 authorizeDomain,prepareDomainScheduler,validateDomainState} from '../dist/core/domain-v2.js';
import {nextMemoryChange} from '../dist/core/domain-memory.js';
import {applyRoomDecision} from '../dist/core/domain-resident-admission.js';
import {eligibleHousingUnits,housingBuildFinance,needsCottage,P07_ROOM_SITE,supportedHousingProspects} from '../dist/core/domain-residential-housing.js';
import {blueprintById,buildingWorkstations,constructionSite,cottageFixtures,COTTAGE_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {constructionBlock,constructionOnDuty} from '../dist/core/domain-construction.js';
import {assessHousingPosition} from '../dist/core/domain-community-consent.js';
import {leadershipStyle} from '../dist/core/domain-governance.js';
import {careNeeds} from '../dist/core/domain-house-care.js';
import {lifeHunger} from '../dist/core/domain-life.js';
import {domainCharacter,domainEventFeed} from '../dist/read-models/domain-public.js';
import {replay} from '../dist/core/runtime.js';
import {projectFurnishings} from '../dist/core/domain-furnishings.js';
import {initialFounderAuthority} from '../dist/core/domain-founder-authority.js';
import {prepareHouseholdAction} from '../dist/core/domain-household.js';

test('P07 residents deliberate, procure and build from supported housing demand in a prepared world',()=>{
 let state=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 state.version=1;
 let events=[];
 const commit=change=>{
  const seq=state.version+1;
  const event={...change,worldId:state.worldId,seq,eventId:`${state.worldId}:${seq}`,simMinute:state.simMinute,
   schemaVersion:2,rulesetVersion:2,causationId:`fixture-${seq}`,recordedAt:'2026-11-21T00:00:00Z',authorizationRef:null};
  state=applyDomainEvent(state,event);
  events.push(event);
  const memory=nextMemoryChange(state);
  if(memory)commit(memory);
 };
 const act=(type,actorId='world',fields={})=>commit(prepareDomainAction(state,{type,actorId,...fields}));
 const to=minute=>{
  while(state.queue[0]?.at<=minute)for(const change of nextDomainSchedulerChanges(state))commit(change);
  if(state.simMinute<minute)commit({type:'WorldTimeAdvanced',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{toMinute:minute}});
 };
 commit(prepareDomainScheduler(state));
 for(const action of ['CARE_OPEN','PROPERTY_OPEN','LIFE_OPEN','HOUSEHOLD_OPEN','LIVELIHOOD_OPEN'])act(action);
 act('WATER_OPEN','world',{config:HOUSE_WATER_CONFIG});

 // A controlled post-admission starting state. The new building and every
 // subsequent receipt run through the real reducers and deterministic replay.
 state.simMinute=3400;
 const visit=(contactId,name,inviterId,invitedAt)=>({id:`visit-${contactId}-${invitedAt}`,contactId,name,inviterId,
  status:'LEFT',invitedAt,arrivesAt:invitedAt+30,tile:null,metAt:invitedAt+42,leftAt:invitedAt+78,
  answer:'ACCEPTED',answeredAt:invitedAt+5,answerReason:'AVAILABLE_FOR_VISIT'});
 const emil=visit('emil','Emil','jonas',520),tessa=visit('tessa','Tessa','lea',3230);
 const prospect=(v,supportedBy)=>({id:`prospect-${v.id}`,contactId:v.contactId,name:v.name,visitId:v.id,sponsorId:v.inviterId,
  purpose:'RESIDENCE',status:'SUPPORTED',openedAt:v.metAt,respondedAt:v.metAt+15,responseReason:'KNOWN_PERSON',
  electorate:supportedBy,votes:Object.fromEntries(supportedBy.map(id=>[id,'YES']))});
 state.externalVisits={schemaVersion:1,visits:[emil,tessa]};
 const first=prospect(emil,Object.keys(state.people).sort());
 state.residencyProspects={schemaVersion:1,items:[first]};
 const offerId=`housing-${first.id}-3300`;
 state.residentialHousing={schemaVersion:1,offers:[{id:offerId,prospectId:first.id,contactId:'emil',unit:P07_ROOM_SITE.unit,
  offeredBy:'jonas',offeredAt:3300,expiresAt:4740,status:'HELD',releasedAt:null}]};
 applyRoomDecision(state,'ResidentAdmittedV1',{offerId,contactId:'emil',answer:{at:3330,reason:'FAMILIAR_CONTACT_AND_PRIVATE_ROOM'}});
 state.scheduler={enabled:false,agents:{},nextTaskId:1,processedTasks:0};
 state.queue=[];
 const scheduler=prepareDomainScheduler(state);
 state.scheduler=scheduler.payload.scheduler;
 state.people.emil.contextId=state.scheduler.agents.emil.contextId='home';
 state.localSpace.positions.emil={contextId:'home',tile:{...P07_ROOM_SITE.bed},goal:null};
 state.queue=scheduler.payload.queue.map(task=>({...task,at:9000}));
 state.queue.sort((a,b)=>a.priority-b.priority||a.id-b.id);
 assert.equal(needsCottage(state),false);
 const electorate=Object.keys(state.people).sort();
 const waiting=prospect(tessa,electorate);
 state.residencyProspects.items.push(waiting);
 const recipe=blueprintById(COTTAGE_BLUEPRINT_ID);
 const parcel=availableConstructionParcels(HOUSE_LAYOUT,null,recipe)[0];
 assert.ok(parcel);
 const {workTile}=constructionSite(recipe,parcel);
 state.people.nora.contextId=state.scheduler.agents.nora.contextId='park';
 state.localSpace.positions.nora={contextId:'park',tile:workTile,goal:null};
 for(const id of electorate){
  state.life.residents[id]={hungerBase:40,atMinute:3400,inventory:{bread:0,apple:0}};
  state.houseCare.residents[id]={hygieneBase:95,bladderBase:0,atMinute:3400};
 }
 act('GOVERNANCE_FOUND','world',{draw:electorate.indexOf('lea')});
 validateDomainState(state);
 const start=structuredClone(state);
 events=[];
 assert.equal(needsCottage(state),true);

 const submit=(origin,{expectedVersion,action})=>{
  assert.equal(expectedVersion,state.version);
  authorizeDomain(state,action,origin);
  commit(prepareDomainAction(state,action));
  return {ok:true};
 };
 const world={
  frame:()=>({worldVersion:state.version,simMinute:state.simMinute,localDoors:state.localSpace.doors,
   externalVisitors:state.externalVisits.visits,
   residents:Object.keys(state.people).map(id=>domainCharacter(state,id))}),
  npc:id=>({personality:()=>state.personalities.profiles.find(p=>p.personId===id),
   submit:envelope=>{assert.equal(id,envelope.action.actorId);return submit('npc',envelope);}}),
  lifeState:()=>({...state.life,hunger:Object.fromEntries(Object.keys(state.people).map(id=>[id,lifeHunger(state,id)]))}),
  careState:()=>({...state.houseCare,needs:Object.fromEntries(Object.keys(state.people).map(id=>[id,careNeeds(state,id)]))}),
  propertyState:()=>state.property,waterState:()=>state.water,gardenState:()=>state.garden,
  householdState:()=>state.household,livelihoodState:()=>state.livelihood,
  constructionState:()=>state.construction,communityConsentState:()=>state.communityConsent,
  governanceState:()=>({...state.governance,style:leadershipStyle(state)}),
  housingOffers:()=>state.residentialHousing.offers,housingUnits:()=>eligibleHousingUnits(state),
  supportedHousingProspects:()=>supportedHousingProspects(state,{renewAfterDecline:true}),
  needsCottage:id=>needsCottage(state,id),housingBuildFinance:()=>housingBuildFinance(state),
  assessHousingPosition:(id,actor)=>assessHousingPosition(state,state.communityConsent?.proposals[id],actor),
  constructionWorkerBlock:id=>constructionBlock(state,id),
  constructionWorkerOnDuty:id=>constructionOnDuty(state.construction?.project,id),
  localMarketState:()=>null,
  respondSupplier:({expectedVersion,proposalId})=>submit('system',{expectedVersion,
   action:{type:'COMMUNITY_SUPPLIER_RESPOND',actorId:'world',proposalId}}),
  constructionControl:envelope=>submit('system',envelope)
 };
 const [need]=projectHousingNeeds(world,HOUSE_LAYOUT);
 assert.equal(need.selected.kind,'BUILD');
 assert.deepEqual(need.evidence.prospectId,waiting.id);
 const lowReserve={...world,housingBuildFinance:()=>({...housingBuildFinance(state),balanceCents:1})};
 assert.equal(projectHousingNeeds(lowReserve,HOUSE_LAYOUT)[0].selected.reason,'RESERVE_TOO_LOW');
 const freeBed={...world,housingOffers:()=>[],needsCottage:()=>false,admissionSupply:()=>({phase:'MEASURED',blockers:[]})};
 assert.equal(projectHousingNeeds(freeBed,HOUSE_LAYOUT)[0].selected.kind,'OFFER_ROOM');
 let restartedDuringBuild=false,approvedChecked=false,positionChecked=false;
 for(let i=0;i<1100&&state.construction?.project?.status!=='COMPLETED';i++){
  to(state.simMinute+1);
  dispatchSupplierResponses(world);
  dispatchSettlementDecisions(world,HOUSE_LAYOUT,{needDecisions:true});
  const proposal=Object.values(state.communityConsent?.proposals??{}).find(p=>p.housingProspectId);
  if(proposal&&!positionChecked){
   positionChecked=true;
   assert.throws(()=>prepareDomainAction(state,{type:'COMMUNITY_VOTE',actorId:'lea',
    proposalId:proposal.id,vote:'YES'}),/COMMUNITY_POSITION_REQUIRED/);
  }
  const project=state.construction?.project;
  if(project?.status==='APPROVED'&&!approvedChecked){
   approvedChecked=true;
   const satisfied={...state,residencyProspects:{schemaVersion:1,items:[first]}};
   assert.throws(()=>prepareDomainAction(satisfied,{type:'CONSTRUCTION_ORDER',actorId:'world',
    projectId:project.id}),/CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED/);
   const expired={...state,simMinute:project.supplierQuote.expiresAt};
   assert.throws(()=>prepareDomainAction(expired,{type:'CONSTRUCTION_ORDER',actorId:'world',
    projectId:project.id}),/CONSTRUCTION_SUPPLIER_QUOTE_EXPIRED/);
  }
  if(project?.workMinutes===20&&!restartedDuringBuild){
   const restored=replay(events,start);
   assert.deepEqual(restored,state);
   state=restored;
   restartedDuringBuild=true;
  }
  dispatchConstruction(world,HOUSE_LAYOUT);
 }
 assert.equal(state.construction?.project?.status,'COMPLETED');
 assert.equal(state.construction.project.workMinutes,recipe.workMinutes);
 assert.ok(restartedDuringBuild&&positionChecked&&approvedChecked);
 assert.equal(events.filter(e=>e.type==='ConstructionMaterialsOrderedV1').length,1);
 assert.equal(events.filter(e=>e.type==='ConstructionCompletedV2').length,1);
 const approval=state.communityConsent.proposals[state.construction.project.proposalId];
 assert.equal(approval.housingProspectId,waiting.id);
 assert.equal(approval.positions.lea.preference,'BUILD');
 assert.ok(Object.keys(approval.positions).some(id=>id!=='lea'));
 assert.equal(approval.votes.lea,'YES');
 const building=state.construction.structures[state.cottage.buildingId];
 const {unit,pantry,care}=cottageFixtures(building);
 assert.deepEqual(eligibleHousingUnits(state)[1],unit);
 assert.equal(state.cottage.water,0);
 assert.equal(state.cottage.residentId,null);
 const builder=state.construction.project.workerId;
 const exit=state.construction.project.site.workTile;
 act('MOVE_LOCAL',builder,{x:exit.x+1,y:exit.y});
 to(state.simMinute+1);

 to(4800);
 act('COTTAGE_RAIN');
 act('RESIDENCE_ROOM_OFFER','lea',{prospectId:waiting.id,buildingId:unit.buildingId,roomId:unit.roomId});
 to(4830);
 const offer=state.residentialHousing.offers.at(-1);
 const mainBudget=state.household.balanceCents,mainWater=state.houseCare.waterRemaining;
 act('RESIDENCE_ROOM_REVIEW','world',{offerId:offer.id});
 assert.equal(state.cottage.residentId,'tessa');
 assert.equal(state.household.balanceCents,mainBudget-2400);
 assert.equal(state.localSpace.config.privateRooms.find(r=>r.personId==='tessa').doorId,unit.doorId);
 assert.throws(()=>prepareDomainAction(state,{type:'COTTAGE_ORDER',actorId:'lea',food:'bread'}),/COTTAGE_ORDER_DENIED/);
 act('COTTAGE_ORDER','tessa',{food:'bread'});
 assert.equal(state.household.balanceCents,mainBudget-2400);
 assert.equal(state.cottage.balanceCents,1500);
 to(4920);
 act('COTTAGE_DELIVER');
 assert.equal(state.cottage.stock.bread,4);
 assert.equal(state.life.fridge.stock.bread,4);
 assert.equal(state.houseCare.waterRemaining,mainWater);
 assert.ok(state.localSpace.config.autonomy.landmarks.some(m=>m.id===unit.bedId));
 const tiled=()=>state.localSpace.positions.tessa;
 const walkTo=target=>{
  for(let i=0;i<180&&tiled().goal;i++)to(state.simMinute+1);
  if(tiled().tile.x!==target.x||tiled().tile.y!==target.y){
   act('MOVE_LOCAL','tessa',{x:target.x,y:target.y});
   for(let i=0;i<180&&tiled().goal;i++)to(state.simMinute+1);
  }
  assert.deepEqual(tiled().tile,{x:target.x,y:target.y});
 };
 walkTo(pantry);
 act('LIFE_TAKE','tessa',{food:'bread',receiptId:'food-cottage-take-first'});
 act('LIFE_EAT','tessa',{food:'bread',receiptId:'food-cottage-eat-first'});
 assert.equal(state.cottage.stock.bread,3);
 assert.equal(state.life.fridge.stock.bread,4);
 assert.throws(()=>prepareDomainAction(state,{type:'CARE_RESERVE',actorId:'tessa',kind:'TOILET',roomId:'shared-wc'}),/CARE_BAD_ACTION/);
 act('CARE_RESERVE','tessa',{kind:'TOILET',roomId:care.id});
 walkTo(care.fixtures.TOILET);
 act('CARE_START','tessa',{kind:'TOILET'});
 for(let i=0;i<3;i++){to(state.simMinute+1);act('CARE_OBSERVE','world',{personId:'tessa'});}
 act('CARE_FINISH','tessa');
 assert.equal(state.cottage.water,9);
 assert.equal(state.houseCare.waterRemaining,mainWater);
 act('LIVELIHOOD_ACCEPT','tessa');
 walkTo(buildingWorkstations([building])[0]);
 for(let i=0;i<25;i++){to(state.simMinute+1);act('LIVELIHOOD_OBSERVE_V2');}
 assert.equal(state.cottage.balanceCents,3900);
 assert.equal(state.cottage.earnedCents,2400);
 assert.equal(state.household.balanceCents,mainBudget-2400);
 // An order in an established two-household world has versioned stock rules.
 // A historical V1 order remains replayable using its original rule.
 const order={type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:1};
 const legacy=prepareHouseholdAction(state,order,true),seq=state.version+1;
 const legacyEvent={...legacy,worldId:state.worldId,seq,eventId:`${state.worldId}:${seq}`,simMinute:state.simMinute,
  schemaVersion:2,rulesetVersion:2,causationId:`fixture-${seq}`,recordedAt:'2026-11-21T00:00:00Z',authorizationRef:null};
 const legacyResult=applyDomainEvent(state,legacyEvent);
 act('HOUSEHOLD_ORDER','lea',{food:'bread',quantity:1});
 assert.equal(events.at(-1).type,'HouseholdOrderedV2');
 assert.deepEqual(state,legacyResult);
 const decorationRoom=projectFurnishings(state).rooms.find(room=>room.ownerId==='tessa');
 assert.equal(decorationRoom.scope,'PRIVATE');
 const cottageCash=state.cottage.balanceCents,houseCash=state.household.balanceCents;
 act('FURNISH_ORDER','tessa',{productId:'leaf-pot',roomId:decorationRoom.id,tile:decorationRoom.spots[0],proposalId:null});
 assert.equal(state.cottage.balanceCents,cottageCash-180);
 assert.equal(state.household.balanceCents,houseCash);
 assert.equal(state.furnishings.orders[0].fund,'COTTAGE');
 assert.deepEqual(replay(events,start),state);
 // Prepared two-household state: preserve the legacy scenario above, then
 // separately exercise V2 through canonical receipts and replay.
 state.founderAuthority=initialFounderAuthority(['lea','mia','tim','jonas','sarah','nora'],2);
 validateDomainState(state);const v2Start=structuredClone(state);events=[];
 const cash=state.cottage.balanceCents,main=state.household.balanceCents,stock=state.household.marketAvailable.apple;
 const requestAction={type:'COTTAGE_REQUEST',actorId:'tessa',food:'apple'};
 assert.throws(()=>authorizeDomain(state,requestAction,'system'),{code:'POLICY_DENIED'});
 assert.equal(authorizeDomain(state,requestAction,'npc'),false);
 assert.throws(()=>prepareDomainAction(state,{...requestAction,actorId:'lea'}),/COTTAGE_REQUEST_DENIED/);
 act('COTTAGE_REQUEST','tessa',{food:'apple'});
 const firstRequest=state.cottage.request.id;
 assert.equal(state.cottage.balanceCents,cash);assert.equal(state.household.marketAvailable.apple,stock);
 assert.throws(()=>prepareDomainAction(state,requestAction),/COTTAGE_REQUEST_DENIED/);
 const requestApproval={type:'COTTAGE_REQUEST_APPROVE',actorId:'lea',requestId:firstRequest};
 assert.throws(()=>prepareDomainAction(state,requestApproval),/FOUNDER_MANDATE_REQUIRED/);
 assert.throws(()=>prepareDomainAction(state,{...requestApproval,actorId:'tessa'}),/FOUNDER_REQUIRED/);
 assert.throws(()=>prepareDomainAction(state,{type:'COTTAGE_REQUEST_CANCEL',actorId:'lea',requestId:firstRequest}),/COTTAGE_REQUEST_DENIED/);
 act('COTTAGE_REQUEST_CANCEL','tessa',{requestId:firstRequest});
 act('COTTAGE_REQUEST','tessa',{food:'apple'});const id=state.cottage.request.id;
 assert.notEqual(id,firstRequest);
 act('FOUNDER_MANDATE_SET','lea',{scope:'PROCUREMENT',expiresAt:state.simMinute+60});
 assert.throws(()=>prepareDomainAction(state,requestApproval),/COTTAGE_REQUEST_DENIED/);
 const good={...requestApproval,requestId:id},prepared=prepareDomainAction(state,good),before=structuredClone(state);
 const expired=structuredClone(state);expired.cottage.request.expiresAt=expired.simMinute;
 assert.throws(()=>prepareDomainAction(expired,good),/COTTAGE_REQUEST_DENIED/);
 const broke=structuredClone(state);broke.cottage.balanceCents=0;
 assert.throws(()=>prepareDomainAction(broke,good),/COTTAGE_REQUEST_DENIED/);
 const emptyMarket=structuredClone(state);emptyMarket.household.marketAvailable.apple=0;
 assert.throws(()=>prepareDomainAction(emptyMarket,good),/COTTAGE_REQUEST_DENIED/);
 const requestSeq=state.version+1;
 const forged={...prepared,payload:{...prepared.payload,costCents:0},worldId:state.worldId,seq:requestSeq,eventId:`${state.worldId}:${requestSeq}`,simMinute:state.simMinute,schemaVersion:2,rulesetVersion:2,causationId:`fixture-${requestSeq}`,recordedAt:'2026-11-21T00:00:00Z',authorizationRef:null};
 assert.throws(()=>applyDomainEvent(before,forged));
 const cost=state.cottage.request.costCents;
 act('COTTAGE_REQUEST_APPROVE','lea',{requestId:id});
 assert.equal(state.cottage.balanceCents,cash-cost);assert.equal(state.household.balanceCents,main);
 assert.equal(state.household.marketAvailable.apple,stock-4);assert.equal(state.cottage.request,undefined);
 assert.throws(()=>prepareDomainAction(state,good),/COTTAGE_REQUEST_DENIED/);
 act('FOUNDER_MANDATE_SET','lea',{scope:'PROCUREMENT',expiresAt:null});
 to(state.simMinute+90);act('COTTAGE_DELIVER');assert.equal(state.cottage.stock.apple,4);
 assert.equal(state.cottage.balanceCents,cash-cost);assert.deepEqual(replay(events,v2Start),state);
 const feed=domainEventFeed(state,events).items;
 assert.ok(feed.some(e=>e.type==='CottageProcurementRequestedV1'&&e.requestId===id&&e.personId==='tessa'&&e.costCents===cost));
 assert.ok(feed.some(e=>e.type==='CottageProcurementApprovedV1'&&e.requestId===id&&e.personId==='lea'&&e.residentId==='tessa'&&e.costCents===cost));
});
