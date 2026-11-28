/** Schedules construction decisions and executes them through the WorldStore. */
import {parseTradeInvitation} from './settlement-development.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';
import {previewApproach} from './route-preview.mjs';
import {careClosedFor} from './care-view.mjs';
import {BUILD_PROPOSAL_ID,BUILD_PROJECT_ID,CONSTRUCTION_PROFILE_V1,FIRST_PARCEL_ID,
 constructionProposal,constructionProjects,parseConstructionProposal,projectIsOpen,quoteUnitsUsed} from '../dist/core/domain-construction.js';
import {CONSTRUCTION_BLUEPRINTS,CONSTRUCTION_PARCELS,blueprintById,parcelById,constructionSite,siteContains,sitesOverlap,
 YARD_SHED_BLUEPRINT_V1} from '../dist/core/construction-catalog.js';
import {constructionExperience,constructionNeeds,civicSpaceParcels} from './settlement-needs.mjs';
import {LARGE_CONSTRUCTION_COST_CENTS} from '../dist/core/domain-founder-authority.js';
import {delegatedApproval} from '../dist/core/domain-community-consent.js';
import {cityBuildLots,cityBuildProposal,findCityBuildLot} from '../dist/core/city-construction.js';

const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const error=code=>Object.assign(new Error(code),{code});
const residents=world=>world.frame().residents.map(x=>x.id);
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&Object.keys(o).every(k=>keys.includes(k));
const KEY=/^construction-(propose|vote|volunteer)-[A-Za-z0-9_-]{8,80}$/;
const atTile=(a,b)=>a?.x===b.x&&a?.y===b.y;

function approachToSite(frame,layout,actor,target,care){
 return previewApproach({snapshot:frame,layout,personId:actor.id,target,careClosed:careClosedFor(care,actor.id)});
}

function canUseParcel(layout,state,recipe,parcel,world=null){
 if(!parcel)return false;
 const site=parcel.site??constructionSite(recipe,parcel),built=Object.values(state?.structures??{});
 const water=world?.waterState?.()?.config,life=world?.lifeState?.();
 const supplyPoints=[...layout?.protectedSupplyPoints??[],water?.well,water?.tank,life?.supply?.depot].filter(Boolean);
 if(supplyPoints.some(p=>siteContains(site,p)||atTile(p,site.workTile)))return false;
 if(built.some(b=>sitesOverlap(site,b.footprint)||siteContains(site,b.workTile)||siteContains(b.footprint,site.workTile)))return false;
 if(!layout)return true;
 const inside=(tile)=>layout.regions.some(r=>r.contextId==='park'&&siteContains(r,tile));
 if(!inside(site)||!inside({x:site.x+site.w-1,y:site.y+site.h-1})||!inside(site.workTile))return false;
 const touches=tile=>siteContains(site,tile)||atTile(tile,site.workTile);
 return ![...layout.obstacles,...layout.doors,...layout.points].some(touches)&&
  !layout.furniture.some(item=>sitesOverlap(site,item)||siteContains(item,site.workTile));
}
export function availableConstructionParcels(layout,state,recipe,world=null){
 const civicLots=recipe.kind==='PUBLIC_SPACE'&&world?new Set(civicSpaceParcels(state,world.citySurveyState?.())
  .map(p=>`${p.districtId}:${p.parcelId}`)):null;
 const city=world?cityBuildLots(world.citySurveyState?.(),recipe).filter(parcel=>
  !civicLots||civicLots.has(`${parcel.districtId}:${parcel.parcelId}`)):[];
 return [...city,...(recipe.kind==='PUBLIC_SPACE'?[]:CONSTRUCTION_PARCELS)].filter(parcel=>canUseParcel(layout,state,recipe,parcel,world));
}
const proposalFor=(recipe,parcel,supplierId)=>parcel.districtId?
 cityBuildProposal(recipe,parcel.districtId,parcel.parcelId,supplierId):constructionProposal(recipe,parcel.id,supplierId);
const parcelFor=(world,recipe,parcelId,districtId)=>districtId?
 findCityBuildLot(world.citySurveyState?.(),recipe,districtId,parcelId):parcelById(parcelId);


function fittingQuote(consent,state,supplierId,recipe,minute){
 const proposal=consent?.proposals?.[supplierId],response=consent?.supplierResponses?.[supplierId];
 if(parseTradeInvitation(proposal)?.category!=='building'||proposal.status!=='APPROVED'||response?.outcome!=='QUOTED')return false;
 const quote=response.quote;
 return quote?.item==='planks'&&quote.unitPriceCents===recipe.unitPriceCents&&quote.expiresAt>minute&&
  quote.maximumUnits-quoteUnitsUsed(state,supplierId)>=recipe.materials.planks;
}

export function describeConstructionProposal(body,world,layout,housingNeed){
 const fields=['actorId','supplierProposalId','expectedVersion','idempotencyKey'];
 if(body?.blueprintId!==undefined||body?.parcelId!==undefined)fields.push('blueprintId','parcelId');
 if(body?.districtId!==undefined)fields.push('districtId');
 if(!exact(body,fields)||!residents(world).includes(body.actorId)||!integer(body.expectedVersion)||
   typeof body.idempotencyKey!=='string'||!KEY.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('construction-propose-')||
   typeof body.supplierProposalId!=='string'||!/^trade-[a-f0-9]{24}$/.test(body.supplierProposalId)||
   (body.districtId!==undefined&&!/^[a-z][a-z0-9-]{0,63}$/.test(body.districtId)))throw error('INVALID_CONSTRUCTION_PROPOSAL');
 const recipe=blueprintById(body.blueprintId??YARD_SHED_BLUEPRINT_V1.id),
  parcel=recipe?availableConstructionParcels(layout,world.constructionState(),recipe,world).find(p=>
   (p.parcelId??p.id)===(body.parcelId??FIRST_PARCEL_ID)&&p.districtId===body.districtId)??null:null;
 if(!recipe||!parcel)throw error('INVALID_CONSTRUCTION_PARCEL_OR_BLUEPRINT');
 if(recipe.kind==='RESIDENCE'&&!world.needsCottage?.())throw error('CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED');
 if(recipe.kind==='RESIDENCE'&&housingNeed!==undefined&&
    (housingNeed?.selected.kind!=='BUILD'||!housingNeed.selected.parcelIds.includes(parcel.parcelId??parcel.id)))
  throw error('CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED');
 const consent=world.communityConsentState(),state=world.constructionState();
 if(projectIsOpen(state?.project))throw error('CONSTRUCTION_PROJECT_ALREADY_ACTIVE');
 if(!fittingQuote(consent,state,body.supplierProposalId,recipe,world.frame().simMinute))throw error('CONSTRUCTION_SUPPLIER_QUOTE_REQUIRED');
 if(!canUseParcel(layout,state,recipe,parcel,world))throw error('CONSTRUCTION_SITE_COLLISION');
 const {proposalId,summary}=proposalFor(recipe,parcel,body.supplierProposalId);
 if(own(consent?.proposals??{},proposalId)||consent?.archived?.ids.includes(proposalId))throw error('CONSTRUCTION_PROPOSAL_ALREADY_EXISTS');
 return {proposalId,action:{type:'COMMUNITY_PROPOSE',actorId:body.actorId,proposalId,areaId:'courtyard-commons',summary,
  ...(recipe.kind==='RESIDENCE'&&housingNeed?{housingProspectId:housingNeed.evidence.prospectId}:{})}};
}
export function describeConstructionVote(body,world){
 const fields=['actorId','proposalId','vote','expectedVersion','idempotencyKey'];
 if(!exact(body,fields)||!residents(world).includes(body.actorId)||!integer(body.expectedVersion)||
  typeof body.idempotencyKey!=='string'||!KEY.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('construction-vote-')||
  typeof body.proposalId!=='string'||!BUILD_PROPOSAL_ID.test(body.proposalId)||!['YES','NO'].includes(body.vote))throw error('INVALID_CONSTRUCTION_VOTE');
 const proposal=world.communityConsentState()?.proposals?.[body.proposalId];
 if(!parseConstructionProposal(proposal))throw error('CONSTRUCTION_PROPOSAL_NOT_FOUND');
 if(proposal.status!=='PENDING'||!proposal.electorate.includes(body.actorId)||own(proposal.votes,body.actorId))throw error('CONSTRUCTION_VOTE_UNAVAILABLE');
 return {type:'COMMUNITY_VOTE',actorId:body.actorId,proposalId:body.proposalId,vote:body.vote};
}
export function describeConstructionVolunteer(body,world,layout){
 const fields=['actorId','projectId','expectedVersion','idempotencyKey'];
 if(!exact(body,fields)||!residents(world).includes(body.actorId)||!integer(body.expectedVersion)||
  typeof body.idempotencyKey!=='string'||!KEY.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('construction-volunteer-')||
  typeof body.projectId!=='string'||!BUILD_PROJECT_ID.test(body.projectId))throw error('INVALID_CONSTRUCTION_VOLUNTEER');
 const project=world.constructionState()?.project;
 if(!project||project.id!==body.projectId||!['MATERIALS_READY','PAUSED'].includes(project.status)||
  (project.workerId&&project.workerId!==body.actorId))throw error('CONSTRUCTION_VOLUNTEER_UNAVAILABLE');
 if(!listConstructionChoices(world,layout,body.actorId).some(c=>c.kind==='CONSTRUCTION_VOLUNTEER'&&c.projectId===project.id))
  throw error('CONSTRUCTION_VOLUNTEER_UNAVAILABLE');
 return {type:'CONSTRUCTION_VOLUNTEER',actorId:body.actorId,projectId:body.projectId};
}

export function listConstructionChoices(world,layout=null,personId){
 const frame=world.frame(),state=world.constructionState(),consent=world.communityConsentState();
 const result=[];const actorRows=frame.residents.filter(r=>personId===undefined||r.id===personId);
 const proposals=Object.values(consent?.proposals??{});
 const buildProposals=proposals.flatMap(p=>{
  const parsed=parseConstructionProposal(p);
  if(!parsed||p.status!=='PENDING')return [];
  const recipe=blueprintById(parsed.blueprintId);
  return fittingQuote(consent,state,parsed.supplierProposalId,recipe,frame.simMinute)&&
   canUseParcel(layout,state,recipe,parcelFor(world,recipe,parsed.parcelId,parsed.districtId),world)?[{p,parsed,recipe}]:[];
 });
 const activeProject=projectIsOpen(state?.project)?state.project:null;
 const care=world.careState();
 if(!activeProject){
  const life=world.lifeState(),water=world.waterState();
  const drafts=CONSTRUCTION_BLUEPRINTS.flatMap(recipe=>{
   if(recipe.kind==='RESIDENCE'&&!world.needsCottage?.())return [];
   const lots=availableConstructionParcels(layout,state,recipe,world);
   if(recipe.kind==='MARKET'&&life?.schemaVersion!==2)return [];
   if(recipe.kind==='MARKET'){
    const depot=life.supply.depot,entrance=layout?.points.find(point=>point.id==='house-front-door')??depot;
    const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    const travel=parcel=>{
     const {doorTile}=parcel.site??constructionSite(recipe,parcel);
     return distance(depot,doorTile)+2*distance(entrance,doorTile);
    };
    lots.sort((a,b)=>travel(a)-travel(b)||(a.parcelId??a.id).localeCompare(b.parcelId??b.id));
   }
   return lots.flatMap(parcel=>{
    const supplier=proposals.find(p=>{
     if(!fittingQuote(consent,state,p.id,recipe,frame.simMinute))return false;
     const {proposalId}=proposalFor(recipe,parcel,p.id);
     return !own(consent?.proposals??{},proposalId)&&!consent?.archived?.ids.includes(proposalId);
    });
    return supplier?[{recipe,parcel,supplier}]:[];
   }).slice(0,2);
  });
  const leaderId=world.governanceState?.()?.leaderId;
  for(const actor of actorRows){
   if(leaderId&&actor.id!==leaderId)continue;
   if(!canStartElective(world,actor,{life,care,water}))continue;
   for(const {recipe,parcel,supplier} of drafts){
    const {proposalId}=proposalFor(recipe,parcel,supplier.id);
    result.push({id:`CONSTRUCTION_PROPOSE:${actor.id}:${proposalId}`,personId:actor.id,kind:'CONSTRUCTION_PROPOSE',
     proposalId,supplierProposalId:supplier.id,blueprintId:recipe.id,parcelId:parcel.parcelId??parcel.id,
     ...(parcel.districtId?{districtId:parcel.districtId}:{}),
     description:`${recipe.label} am Standort ${parcel.label} zur Abstimmung stellen.`,
     authority:'CHOSEN_PROPOSAL_WITH_CONSENT',effect:'COMMUNITY_PROPOSAL_NOT_A_BUILD'});
   }
  }
 }
 for(const actor of actorRows){
  for(const {p,parsed,recipe} of buildProposals){
   if(!p.electorate.includes(actor.id)||own(p.votes,actor.id))continue;
   let votes=['YES','NO'];
   if(p.housingProspectId){
    const position=world.assessHousingPosition(p.id,actor.id);
    if(!position||p.positions[actor.id]?.reason!==position.reason)continue;
    if(position.preference!=='BUILD'||(delegatedApproval(p)&&!Object.keys(p.positions).some(id=>id!==actor.id)))
     votes=['NO'];
   }
   for(const vote of votes)result.push({id:`CONSTRUCTION_VOTE:${actor.id}:${p.id}:${vote}`,personId:actor.id,
    kind:'CONSTRUCTION_VOTE',proposalId:p.id,vote,description:vote==='YES'?
     `Für ${recipe.label} am Standort ${parcelFor(world,recipe,parsed.parcelId,parsed.districtId)?.label??parsed.parcelId} stimmen. Bedarf ${recipe.materials.planks} Bretter, ${recipe.costCents/100} Euro und ${recipe.workMinutes} Arbeitsminuten.`:
     `Bauvorhaben ${recipe.label} ablehnen.`,
    authority:'COMMUNITY_VOTE_ONLY',effect:'VOTE_NOT_CONSTRUCTION'});
  }
  if(activeProject&&['MATERIALS_READY','PAUSED'].includes(activeProject.status)&&!activeProject.workerId&&
     !actor.localGoal&&!world.marketWorkerOnDuty?.(actor.id)&&!world.constructionWorkerBlock(actor.id)){
   const approach=layout?approachToSite(frame,layout,actor,activeProject.site.workTile,care):null;
   if(layout&&!approach)continue;
   result.push({id:`CONSTRUCTION_VOLUNTEER:${actor.id}:${activeProject.id}`,personId:actor.id,kind:'CONSTRUCTION_VOLUNTEER',
    projectId:activeProject.id,steps:approach?.steps??null,description:`Freiwillig am Bau mitarbeiten. Bauvorhaben ${blueprintById(activeProject.blueprintId).label}.`,
    authority:'VOLUNTARY_WORK_ASSIGNMENT',effect:'REAL_ROUTE_AND_VERIFIED_WORK'});
  }
 }
 return result;
}

/** Project the same published collision and door geometry for the UI and host routes. */
export function layoutWithConstruction(layout,structures){
 if(!structures.length)return layout;
 return {...layout,
  obstacles:[...layout.obstacles,...structures.flatMap(s=>s.wallTiles.map(t=>({...t,kind:'wall'})))],
  doors:[...layout.doors,...structures.filter(s=>s.doorId).map(s=>({id:s.doorId,...s.doorTile,roomId:s.id}))],
  points:[...layout.points,...structures.map(s=>({
   id:s.storage.id,contextId:s.storage.contextId,x:s.storage.x,y:s.storage.y,purpose:'EXPLORE',label:s.storage.title}))],
  structures};
}

export function projectConstruction(world,layout=null){
 const state=world.constructionState(),consent=world.communityConsentState(),frame=world.frame();
 const proposals=Object.values(consent?.proposals??{}).flatMap(p=>{
  const parsed=parseConstructionProposal(p);
  if(!parsed)return [];
  const recipe=blueprintById(parsed.blueprintId),parcel=parcelFor(world,recipe,parsed.parcelId,parsed.districtId);
  if(!parcel)return [];
  return [{...parsed,status:p.status,label:recipe.label,parcelLabel:parcel.label,site:parcel.site??constructionSite(recipe,parcel),
   requiredWorkMinutes:recipe.workMinutes,materials:recipe.materials,costCents:recipe.costCents,proposerId:p.proposerId,
   votes:{...p.votes},electorate:[...p.electorate],createdAt:p.createdAt,
   offerValid:fittingQuote(consent,state,parsed.supplierProposalId,recipe,frame.simMinute)}];
 });
 const project=state?.project??null;
 const recipe=project?blueprintById(project.blueprintId):null;
 const structures=Object.values(state?.structures??{});
 const invitation=Object.values(consent?.proposals??{}).findLast(p=>parseTradeInvitation(p)?.category==='building');
 const response=invitation?consent?.supplierResponses?.[invitation.id]:null;
 const procurement=invitation?{status:response?.outcome??(consent?.supplierSearches?.[invitation.id]?'SEARCHING':invitation.status),
  votes:Object.values(invitation.votes).filter(v=>v==='YES').length,electorate:invitation.electorate.length}:null;
 return {schemaVersion:1,worldVersion:frame.worldVersion,simMinute:frame.simMinute,
  principle:'NEEDS_AND_EVIDENCE_DRIVEN_NOT_TECH_TREE',profileId:CONSTRUCTION_PROFILE_V1,
  proposals,procurement,project:project?{...project,label:recipe.label,requiredWorkMinutes:recipe.workMinutes,
   parcelLabel:parcelFor(world,recipe,project.parcelId??FIRST_PARCEL_ID,project.districtId)?.label??'Unbekannter Bauplatz'}:null,
  history:Object.values(state?.previousProjects??{}).sort((a,b)=>(a.completedAt??a.cancelledAt)-(b.completedAt??b.cancelledAt)),
  materialStock:{...(state?.materialStock??{planks:0})},
  structures:structures.map(structure=>({...structure,services:blueprintById(structure.blueprintId).services})),
  needs:constructionNeeds(world.propertyState(),world.livelihoodState(),state,frame.simMinute,world.lifeState(),world.needsCottage?.(),world.citySurveyState?.()),
  civicDesignOptions:CONSTRUCTION_BLUEPRINTS.filter(r=>r.kind==='PUBLIC_SPACE').map(recipe=>({
   blueprintId:recipe.id,label:recipe.label,civicStyle:recipe.civicStyle,materials:{...recipe.materials},
   costCents:recipe.costCents,workMinutes:recipe.workMinutes,
   eligibleParcels:availableConstructionParcels(layout,state,recipe,world).length,
   meaning:'ELIGIBILITY_ONLY_NO_CONSENT_OR_SUPPLIER_QUOTE'
  })),
  roles:constructionExperience(state).filter(row=>row.minutes>=60)
   .map(row=>({...row,kind:'BUILDER',label:'Bauhandwerk'})),
  buildPermission:'EXPLICIT_UNANIMOUS_CONSENT_REQUIRED',
  constructionLedger:state?'JOURNALED':'READY_FOR_PROJECTS',
  nextActions:['MATERIALS_READY','PAUSED'].includes(project?.status)?['RESIDENT_VOLUNTEER']:
   project?.status==='WORKING'?['VERIFIED_WORK_MINUTE','INTERRUPT_IF_NEED']:
   project?.status==='COMPLETED'?['USE_NEW_COMMUNITY_STORAGE','CONSIDER_NEW_PROJECT']:
   projectIsOpen(project)?['CONTINUE_PROJECT_LIFECYCLE']:['RESIDENT_PROPOSAL_AFTER_VERIFIED_SUPPLIER_QUOTE'],
  parcels:[...CONSTRUCTION_PARCELS,...CONSTRUCTION_BLUEPRINTS.flatMap(recipe=>cityBuildLots(world.citySurveyState?.(),recipe))
   .filter((p,i,a)=>a.findIndex(q=>q.districtId===p.districtId&&q.parcelId===p.parcelId)===i)].map(parcel=>({...parcel,buildable:CONSTRUCTION_BLUEPRINTS
   .filter(blueprint=>availableConstructionParcels(layout,state,blueprint,world).some(p=>
    (p.parcelId??p.id)===(parcel.parcelId??parcel.id)&&p.districtId===parcel.districtId)).map(blueprint=>blueprint.id)}))
 };
}

function control(world,projectId,type){
 const frame=world.frame();
 return world.constructionControl({idempotencyKey:`construction-control-${type.slice(13).toLowerCase()}-${projectId}-${frame.worldVersion}`,
  expectedVersion:frame.worldVersion,action:{type,actorId:'world',projectId}});
}
const SOFT_CONSTRUCTION_ERRORS=new Set(['FOUNDER_APPROVAL_REQUIRED','FOUNDER_APPROVAL_STALE','CONSTRUCTION_SUPPLY_STATION_COLLISION','CONSTRUCTION_SITE_COLLISION','CONSTRUCTION_SITE_INVALID','CONSTRUCTION_SITE_OCCUPIED',
 'CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED',
 'CONSTRUCTION_LANDMARK_COLLISION','CONSTRUCTION_ROUTE_DISCONNECTED','CONSTRUCTION_PROPERTY_UNAVAILABLE',
 'CONSTRUCTION_SUPPLIER_QUOTE_UNAVAILABLE','CONSTRUCTION_SUPPLIER_QUOTE_EXPIRED','CONSTRUCTION_INSUFFICIENT_FUNDS',
 'CONSTRUCTION_WORKER_NOT_AT_SITE','CONSTRUCTION_WORK_MINUTE_UNVERIFIED','CONSTRUCTION_WORKER_BUSY',
 'LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY','CARE_NOT_AT_FIXTURE','DOMAIN_ACTION_REJECTED']);
function safeControl(world,projectId,type){
 try{return control(world,projectId,type);}catch(error){if(SOFT_CONSTRUCTION_ERRORS.has(error?.code))return null;throw error;}
}
function routeWorkerToSite(world,layout,actor,project){
 if(!layout||!actor.localTile||actor.localGoal||actor.transit||actor.activity!=='WAIT')return null;
 const frame=world.frame();
 const approach=approachToSite(frame,layout,actor,project.site.workTile,world.careState());
 if(!approach?.action)return null;
 try{return world.npc(actor.id).submit({idempotencyKey:`construction-route-${project.id}-${actor.id}-${frame.worldVersion}`,
  expectedVersion:frame.worldVersion,action:{...approach.action,actorId:actor.id}});}
 catch(error){if(SOFT_CONSTRUCTION_ERRORS.has(error?.code))return null;throw error;}
}

// Only a completed building changes the host's obstacle/door projection.
// Signal that once, rather than rebuilding the whole layout every minute.
function completeConstruction(world,projectId){
 const receipt=safeControl(world,projectId,'CONSTRUCTION_COMPLETE');
 return receipt?{...receipt,layoutChanged:true}:null;
}
// Only acts on existing approved proposals / registered projects. No implicit
// vote, spending override or appointment; every approval is an NPC command.
function seekFounderApproval(world,commitment,costCents){
 const f=world.founderAuthorityState?.();if(!f)return null;
 const frame=world.frame(),now=frame.simMinute,finance=world.housingBuildFinance();
 const life=world.lifeState(),care=world.careState();
 if(!life||!care||finance.balanceCents<costCents+finance.reserveCents)return null;
 const matching=(f.approvals??[]).filter(a=>a.expiresAt>now&&a.commitment.type===commitment.type&&
  (commitment.type==='CONSTRUCTION_REGISTER'?a.commitment.proposalId===commitment.proposalId:a.commitment.projectId===commitment.projectId));
 const required=f.ruleVersion===2&&commitment.type==='CONSTRUCTION_ORDER'&&costCents>=LARGE_CONSTRUCTION_COST_CENTS?2:1;
 if(new Set(matching.map(a=>a.actorId)).size>=required)return null; // stale receipts expire naturally
 const candidates=frame.residents.filter(a=>f.founderIds.includes(a.id)&&!matching.some(x=>x.actorId===a.id)&&
  a.activity==='WAIT'&&a.localTile&&!a.transit&&!a.localGoal&&!world.constructionWorkerBlock(a.id))
  .map(a=>{const t=world.npc(a.id).personality()?.traits;
   const score=t?t.initiative+t.persistence-t.quietPreference:-Infinity;
   return {id:a.id,score,active:(f.mandates[a.id]?.PROCUREMENT??-1)>now};})
  .filter(a=>a.score>=5).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 for(const a of candidates){
  const action=a.active?{type:'FOUNDER_CONSTRUCTION_APPROVE',actorId:a.id,commitment,maxCostCents:costCents,expiresAt:now+60}:
   {type:'FOUNDER_MANDATE_SET',actorId:a.id,scope:'PROCUREMENT',expiresAt:now+60};
  try{return world.npc(a.id).submit({idempotencyKey:`construction-founder-${a.id}-${frame.worldVersion}`,expectedVersion:frame.worldVersion,action});}
  catch(e){if(!SOFT_CONSTRUCTION_ERRORS.has(e.code)&&!['FOUNDER_APPROVAL_EXISTS','FOUNDER_MANDATE_REQUIRED','FOUNDER_APPROVAL_LIMIT','CONSTRUCTION_CONSENT_REQUIRED','CONSTRUCTION_REGISTER_INVALID','CONSTRUCTION_ORDER_UNAVAILABLE','CONSTRUCTION_HOUSEHOLD_UNAVAILABLE','CONSTRUCTION_MARKET_UNAVAILABLE'].includes(e.code))throw e;}
 }
 return null;
}
export function dispatchConstruction(world,layout=null){
 const frame=world.frame(),state=world.constructionState(),consent=world.communityConsentState();
 if(!projectIsOpen(state?.project)){
  const registered=new Set(constructionProjects(state).map(p=>p.proposalId));
  const approved=Object.values(consent?.proposals??{}).filter(p=>p.status==='APPROVED'&&!registered.has(p.id))
   .sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
  for(const proposal of approved){
   const parsed=parseConstructionProposal(proposal);
   if(!parsed)continue;
   const recipe=blueprintById(parsed.blueprintId);
   if(!fittingQuote(consent,state,parsed.supplierProposalId,recipe,frame.simMinute)||
      !canUseParcel(layout,state,recipe,parcelFor(world,recipe,parsed.parcelId,parsed.districtId),world))continue;
   try{return world.constructionControl({idempotencyKey:`construction-control-register-${proposal.id}`,
    expectedVersion:frame.worldVersion,action:{type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId:proposal.id}});}
   catch(error){if(!SOFT_CONSTRUCTION_ERRORS.has(error?.code))throw error;
    if(error.code==='FOUNDER_APPROVAL_REQUIRED'||error.code==='FOUNDER_APPROVAL_STALE'){
     const result=seekFounderApproval(world,{type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId:proposal.id},recipe.costCents);
     if(result)return result;
    }
   }
  }
  return null;
 }
 const p=state.project;
 if(p.status==='APPROVED'){
  if(p.supplierQuote.expiresAt<=frame.simMinute)return safeControl(world,p.id,'CONSTRUCTION_CANCEL');
  const housingProspectId=consent?.proposals?.[p.proposalId]?.housingProspectId;
  if(housingProspectId){
   const {costCents,reserveCents,balanceCents}=world.housingBuildFinance();
   if(!world.needsCottage(housingProspectId)||balanceCents<costCents+reserveCents)
    return safeControl(world,p.id,'CONSTRUCTION_CANCEL');
  }
  const result=safeControl(world,p.id,'CONSTRUCTION_ORDER');
  return result??seekFounderApproval(world,{type:'CONSTRUCTION_ORDER',actorId:'world',projectId:p.id},p.costCents);
 }
 if(p.status==='ORDERED'&&p.deliverAt!==null&&frame.simMinute>=p.deliverAt)return safeControl(world,p.id,'CONSTRUCTION_DELIVER');
 if(!['ASSIGNED','WORKING','PAUSED'].includes(p.status)||!p.workerId)return null;
 const actor=frame.residents.find(x=>x.id===p.workerId);if(!actor)return control(world,p.id,'CONSTRUCTION_CANCEL');
 const at=atTile(actor.localTile,p.site.workTile)&&!actor.localGoal&&!actor.transit;
 const readyAtSite=at&&actor.activity==='WAIT';
 if(world.constructionWorkerBlock(actor.id))return safeControl(world,p.id,'CONSTRUCTION_PAUSE');
 if(p.status==='ASSIGNED'||p.status==='PAUSED'){
  if(readyAtSite)return safeControl(world,p.id,'CONSTRUCTION_START');
  return routeWorkerToSite(world,layout,actor,p);
 }
 if(p.status==='WORKING'){
  const required=blueprintById(p.blueprintId).workMinutes;
  if(p.workMinutes>=required)return completeConstruction(world,p.id);
  if(!readyAtSite)return safeControl(world,p.id,'CONSTRUCTION_PAUSE');
  if(p.lastWorkAt===frame.simMinute)return null;
  const result=safeControl(world,p.id,'CONSTRUCTION_WORK_MINUTE');
  if(!result)return safeControl(world,p.id,'CONSTRUCTION_PAUSE');
  const updated=world.constructionState()?.project;
  if(updated?.workMinutes>=required){
   return completeConstruction(world,p.id);
  }
  return result;
 }
 return null;
}
