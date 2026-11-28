import {constructionProjects,projectIsOpen} from '../dist/core/domain-construction.js';
import {blueprintById} from '../dist/core/construction-catalog.js';
import {availableConstructionParcels,describeConstructionProposal,listConstructionChoices,projectConstruction} from './construction-policy.mjs';
import {describeTradeInvitation,parseTradeInvitation,projectSettlementDevelopment} from './settlement-development.mjs';
import {careBusy} from './care-view.mjs';
import {constructionExperience,constructionNeeds,rankCivicAlternatives} from './settlement-needs.mjs';
import {COTTAGE_START_CENTS} from '../dist/core/domain-cottage.js';
import {delegatedApproval,supplierSearchAuthorized} from '../dist/core/domain-community-consent.js';
import {prioritizeConstruction} from './governance-policy.mjs';
import {actionChoices} from './resident-controller.mjs';
import {projectHousingNeeds} from './need-decisions.mjs';
import {primaryNeed} from './resident-task-arbiter.mjs';
const costFor=recipe=>recipe.costCents+(recipe.kind==='RESIDENCE'?COTTAGE_START_CENTS:0);

function submit(world,actorId,action,key){
 const expectedVersion=world.frame().worldVersion;
 return world.npc(actorId).submit({idempotencyKey:`${key}-${actorId}-${expectedVersion}`,expectedVersion,action:{...action,actorId}});
}

/** Rank real, routable voluntary construction offers. A long walk is a cost,
 * not an absolute veto on building outside the starter settlement. Never
 * manufacture a route or waive care, location or domain authorization. */
export function rankConstructionVolunteers(options,personalityOf,workExperience=[]){
 const experienceById=new Map(workExperience.map(row=>[row.personId,row.minutes]));
 return options.filter(option=>option.kind==='CONSTRUCTION_VOLUNTEER'&&
   Number.isSafeInteger(option.steps)&&option.steps>=0).map(option=>{
  const {initiative=0,persistence=0}=personalityOf(option.personId)?.traits??{};
  const experience=Math.min(3,Math.max(0,(experienceById.get(option.personId)??0)/60));
  // A linear penalty of 1 per 10 tiles previously made remote city lots
  // practically unbuildable. Preserve preference for proximity, but cap the
  // penalty: capable residents may still volunteer for distant public work.
  const distancePenalty=Math.min(4,option.steps/30);
  return {option,willingness:initiative+persistence+experience-distancePenalty};
 }).filter(candidate=>candidate.willingness>=5)
  .sort((a,b)=>b.willingness-a.willingness||a.option.steps-b.option.steps||
   a.option.personId.localeCompare(b.option.personId));
}

function decideVolunteer(world,layout,project){
 const options=listConstructionChoices(world,layout).filter(choice=>choice.kind==='CONSTRUCTION_VOLUNTEER');
 const candidates=rankConstructionVolunteers(options,id=>world.npc(id).personality(),constructionExperience(world.constructionState()));
 const volunteer=candidates[0]?.option;
 if(volunteer)submit(world,volunteer.personId,{type:'CONSTRUCTION_VOLUNTEER',projectId:project.id},'construction-volunteer-rules');
}

function deliberateHousing(world,frame,proposal){
 const life=world.lifeState(),care=world.careState();
 const available=frame.residents.filter(p=>p.localTile&&!p.transit&&p.activity==='WAIT'&&!careBusy(care,p.id)&&
  !primaryNeed({...care?.needs?.[p.id],hunger:life.hunger[p.id]}));
 const voter=available.find(p=>proposal.electorate.includes(p.id)&&!Object.hasOwn(proposal.votes,p.id));
 const record=person=>submit(world,person.id,{type:'COMMUNITY_POSITION',proposalId:proposal.id},'housing-position');
 const position=voter?world.assessHousingPosition(proposal.id,voter.id):null;
 if(position&&proposal.positions[voter.id]?.reason!==position.reason)return record(voter);
 if(delegatedApproval(proposal)&&(!position||position.preference==='BUILD')&&
    !Object.keys(proposal.positions).some(id=>id!==proposal.proposerId)){
  const peer=available.find(p=>p.id!==proposal.proposerId);
  if(peer)record(peer);
  return;
 }
 if(position)submit(world,voter.id,{type:'COMMUNITY_VOTE',proposalId:proposal.id,
  vote:position.preference==='BUILD'?'YES':'NO'},'housing-vote');
}

// The offline residents use the same actor ports and ballots as Mind. Each
// decision is an ordinary NPC command, followed by the normal construction tick.
export function dispatchSettlementDecisions(world,layout,{needDecisions=false}={}){
 const state=world.constructionState(),project=state?.project;
 if(projectIsOpen(project)){
  if(['MATERIALS_READY','PAUSED'].includes(project.status)&&!project.workerId)decideVolunteer(world,layout,project);
  return;
 }
 const frame=world.frame();
 if(frame.simMinute%3!==0)return;
 const government=world.governanceState?.(),leaderId=government?.leaderId;
 const house=world.householdState(),reserve=house.pricesCents.bread*frame.residents.length*(government?.style==='SUPPLY'?3:2);
 const consent=world.communityConsentState();
 const proposals=Object.values(consent?.proposals??{});
 const pendingHousing=proposals.find(p=>p.housingProspectId&&p.status==='PENDING');
 if(pendingHousing)return deliberateHousing(world,frame,pendingHousing);
 const housing=needDecisions?projectHousingNeeds(world,layout,frame).find(need=>need.selected.kind==='BUILD'):null;
 const needs=constructionNeeds(world.propertyState(),world.livelihoodState(),state,frame.simMinute,world.lifeState(),
  needDecisions?!!housing:world.needsCottage?.(),world.citySurveyState?.());
 const initiators=frame.residents.filter(actor=>(!leaderId||actor.id===leaderId)&&!actor.localGoal&&
  !world.marketWorkerOnDuty?.(actor.id)&&!world.constructionWorkerBlock(actor.id))
  .map(actor=>({id:actor.id,...world.npc(actor.id).personality().traits}))
  .sort((a,b)=>b.initiative-a.initiative||b.curiosity-a.curiosity||a.id.localeCompare(b.id));
 const affordable=rankCivicAlternatives(prioritizeConstruction(needs,government?.style),initiators[0],state)
  .map(need=>blueprintById(need.blueprintId)).filter(recipe=>
  house.balanceCents>=costFor(recipe)+reserve&&availableConstructionParcels(layout,state,recipe,world).length);
 const registered=new Set(constructionProjects(state).map(p=>p.proposalId));
 const openBuilds=proposals.some(p=>p.status==='PENDING'||p.status==='APPROVED')?
  projectConstruction(world,layout).proposals.filter(p=>!registered.has(p.proposalId)&&p.offerValid&&
   (!consent.proposals[p.proposalId]?.housingProspectId||
    world.needsCottage(consent.proposals[p.proposalId].housingProspectId))&&
   availableConstructionParcels(layout,state,blueprintById(p.blueprintId),world).some(parcel=>
    (parcel.parcelId??parcel.id)===p.parcelId&&parcel.districtId===p.districtId)):[];
 const pendingBuild=openBuilds.find(p=>p.status==='PENDING');
 const pendingTrade=proposals.find(p=>p.status==='PENDING'&&parseTradeInvitation(p)?.category==='building');
 const pending=pendingBuild??pendingTrade;
 if(pending){
  // A short ballot can be cast during an ordinary local route. It never
  // interrupts movement or a care session or reserves a new physical job.
  const care=world.careState(),life=world.lifeState();
  const voter=frame.residents.find(actor=>actor.localTile&&!actor.transit&&actor.activity==='WAIT'&&
   !careBusy(care,actor.id)&&(life.hunger[actor.id]??0)<90&&
   pending.electorate.includes(actor.id)&&!Object.hasOwn(pending.votes,actor.id));
  if(voter){
   const {uncertaintyTolerance}=world.npc(voter.id).personality().traits;
   const cost=pendingBuild?costFor(blueprintById(pendingBuild.blueprintId)):affordable.length?costFor(affordable[0]):Infinity;
   const roomForRisk=pendingBuild?(10-uncertaintyTolerance)*house.pricesCents.bread:0;
   const vote=house.balanceCents-cost>=reserve+roomForRisk?'YES':'NO';
   submit(world,voter.id,{type:'COMMUNITY_VOTE',proposalId:pendingBuild?.proposalId??pending.id,vote},pendingBuild?'construction-vote-rules':'trade-vote-building-rules');
  }
  return;
 }
 if(!affordable.length||!initiators.length||proposals.length>=32||openBuilds.some(p=>p.status==='APPROVED'))return;
 const actor=initiators[0];
 const offered=actionChoices(listConstructionChoices(world,layout,actor.id),
  {personId:actor.id,kind:'CONSTRUCTION_PROPOSE'});
 const offer=affordable.map(recipe=>offered.find(choice=>
  choice.kind==='CONSTRUCTION_PROPOSE'&&choice.blueprintId===recipe.id)).find(Boolean);
 if(offer){
  const request={actorId:actor.id,supplierProposalId:offer.supplierProposalId,blueprintId:offer.blueprintId,parcelId:offer.parcelId,...(offer.districtId?{districtId:offer.districtId}:{}),
   expectedVersion:frame.worldVersion,idempotencyKey:`construction-propose-rules-${actor.id}-${frame.worldVersion}`};
  const {action}=describeConstructionProposal(request,world,layout,needDecisions?(housing??null):undefined);
  world.npc(actor.id).submit({idempotencyKey:request.idempotencyKey,expectedVersion:request.expectedVersion,action});
  return;
 }
 const development=projectSettlementDevelopment(world);
 const ready=development.invitations.find(p=>p.category==='building'&&p.status==='APPROVED'&&!p.search&&
  supplierSearchAuthorized(consent.proposals[p.proposalId],actor.id,leaderId));
 if(ready){
  submit(world,actor.id,{type:'COMMUNITY_SEARCH_SUPPLIER',proposalId:ready.proposalId},'trade-search-building-rules');
  return;
 }
 const trade=development.traders.find(trader=>trader.category==='building');
 if(!trade.canProposeNextAttempt)return;
 const request={actorId:actor.id,category:'building',attempt:trade.nextAttempt,expectedVersion:frame.worldVersion,
  idempotencyKey:`trade-propose-rules-${actor.id}-${frame.worldVersion}`};
 const {action}=describeTradeInvitation(request,world);
 world.npc(actor.id).submit({expectedVersion:request.expectedVersion,idempotencyKey:request.idempotencyKey,action});
}
