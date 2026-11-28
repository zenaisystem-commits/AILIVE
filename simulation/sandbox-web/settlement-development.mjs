/**
 * First settlement growth slice: verified starter possibilities and journaled
 * consent to seek specialist trade contacts. This NEVER creates a trader,
 * catalog inventory, building, land claim or construction transaction.
 *
 * Trade proposals use the existing CommunityConsent journal, not a shadow DB.
 * All availability is projected from canonical WorldStore fields.
 */
import {createHash} from 'node:crypto';
import {parseConstructionProposal,quoteUnitsUsed,constructionProjects} from '../dist/core/domain-construction.js';
import {projectLocalMarket} from './local-market-policy.mjs';
import {supplierSearchAuthorized} from '../dist/core/domain-community-consent.js';
import {SUPPLIER_RESPONSE_DELAY_MINUTES} from '../dist/core/domain-supplier-directory.js';

export const TRADE_CATEGORIES=Object.freeze({
 general:Object.freeze({label:'Alltagswaren',offers:['Alltagsbedarf','einfache Ersatzteile'],benefit:'regelmaessige Versorgung und Kontakt zu weiteren Lieferanten'}),
 building:Object.freeze({label:'Baumaterial',offers:['Bretter','Ziegel','Dachmaterial'],benefit:'Bauvorhaben koennen Material beschaffen'}),
 tools:Object.freeze({label:'Werkzeuge',offers:['Handwerkzeug','Transporthilfen','Reparaturzubehoer'],benefit:'Arbeit kann effizienter und vielseitiger werden'}),
 furnishings:Object.freeze({label:'Einrichtung & Deko',offers:['Moebel','Textilien','Dekoration'],benefit:'Wohnqualitaet und Gestaltungsspielraum steigen'}),
 food:Object.freeze({label:'Lebensmittel & Saatgut',offers:['Lebensmittel','Saatgut'],benefit:'Versorgungswege und Gartenmoeglichkeiten erweitern sich'})
});
const SEARCH_FIELDS=new Set(['actorId','expectedVersion','idempotencyKey','proposalId']);
const SEARCH_KEY_RX=/^trade-search-[A-Za-z0-9_-]{8,72}$/;
const INVITE_FIELDS=new Set(['actorId','expectedVersion','idempotencyKey','category','attempt']);
const VOTE_FIELDS=new Set(['actorId','expectedVersion','idempotencyKey','proposalId','vote']);
const ID_RX=/^trade-[a-f0-9]{24}$/;
const KEY_RX=/^trade-(propose|vote)-[A-Za-z0-9_-]{8,72}$/;
const INT_RX=/^Haendlerkontakt\|v1\|(general|building|tools|furnishings|food)\|([1-9]|1[0-6])$/;
const error=code=>Object.assign(new Error(code),{code});
const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
const exact=(obj,keys,req)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>keys.has(k))&&req.every(k=>own(obj,k));
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const residents=world=>world.frame().residents.map(p=>p.id);
const idFor=(category,attempt)=>`trade-${createHash('sha256').update(`Haendlerkontakt|v1|${category}|${attempt}`).digest('hex').slice(0,24)}`;

export function parseTradeInvitation(p){
 if(!p||typeof p.id!=='string'||!ID_RX.test(p.id)||p.areaId!=='courtyard-commons'||typeof p.summary!=='string')return null;
 const m=INT_RX.exec(p.summary);if(!m)return null;
 const category=m[1],attempt=Number(m[2]);
 if(p.id!==idFor(category,attempt))return null;
 return {category,attempt,proposalId:p.id};
}
function quoteStillOpen(invitation,construction,minute){
 return invitation.response?.outcome==='QUOTED'&&invitation.response.quote?.expiresAt>minute&&
  (invitation.category!=='building'||quoteUnitsUsed(construction,invitation.proposalId)===0);
}
export function describeTradeInvitation(body,world){
 if(!exact(body,INVITE_FIELDS,[...INVITE_FIELDS])||!residents(world).includes(body.actorId)||
    !integer(body.expectedVersion,0,Number.MAX_SAFE_INTEGER)||
    typeof body.idempotencyKey!=='string'||!KEY_RX.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('trade-propose-')||
    !own(TRADE_CATEGORIES,body.category)||!integer(body.attempt,1,16))throw error('INVALID_TRADE_INVITATION');
 const proposalId=idFor(body.category,body.attempt);
 const proposals=world.communityConsentState()?.proposals??{};
 if(own(proposals,proposalId))throw error('TRADE_INVITATION_ALREADY_EXISTS');
 const replies=world.communityConsentState()?.supplierResponses??{};
 const activePrevious=Object.values(proposals).flatMap(p=>{
  const parsed=parseTradeInvitation(p);return parsed?.category===body.category?[{...parsed,status:p.status,response:replies[p.id]??null}]:[];
 }).sort((a,b)=>a.attempt-b.attempt).at(-1);
 const archivedRecord=world.communityConsentState()?.archived?.lastTrade?.[body.category];
 // The generic community API accepts arbitrary summaries. A forged trade-like
 // summary must not advance the authenticated deterministic invitation chain.
 const archived=archivedRecord&&archivedRecord.proposalId===idFor(body.category,archivedRecord.attempt)?archivedRecord:null;
 const previous=archived&&archived.attempt>(activePrevious?.attempt??0)?
  {category:body.category,attempt:archived.attempt,proposalId:archived.proposalId,status:'REJECTED',response:null}:
  activePrevious;
 if(previous?.status==='PENDING'||previous?.status==='APPROVED'&&
    (!previous.response||quoteStillOpen(previous,world.constructionState?.(),world.frame().simMinute)))
    throw error('TRADE_INVITATION_ALREADY_ACTIVE');
 if(body.attempt!==(previous?.attempt??0)+1)throw error('INVALID_TRADE_ATTEMPT');
 const summary=`Haendlerkontakt|v1|${body.category}|${body.attempt}`;
 return {proposalId,category:body.category,action:{type:'COMMUNITY_PROPOSE',actorId:body.actorId,proposalId,areaId:'courtyard-commons',summary}};
}
export function describeTradeVote(body,world){
 if(!exact(body,VOTE_FIELDS,[...VOTE_FIELDS])||!residents(world).includes(body.actorId)||
    !integer(body.expectedVersion,0,Number.MAX_SAFE_INTEGER)||
    typeof body.idempotencyKey!=='string'||!KEY_RX.test(body.idempotencyKey)||!body.idempotencyKey.startsWith('trade-vote-')||
    typeof body.proposalId!=='string'||!ID_RX.test(body.proposalId)||!['YES','NO'].includes(body.vote))throw error('INVALID_TRADE_VOTE');
 if(!parseTradeInvitation(world.communityConsentState()?.proposals?.[body.proposalId]))throw error('TRADE_INVITATION_NOT_FOUND');
 return {type:'COMMUNITY_VOTE',actorId:body.actorId,proposalId:body.proposalId,vote:body.vote};
}

/** A resident's chosen action opens a canonical search record; it does NOT
 * claim an external merchant was found, contacted, or responded. */
export function describeTradeSearch(body,world){
 if(!exact(body,SEARCH_FIELDS,[...SEARCH_FIELDS])||!residents(world).includes(body.actorId)||
   !integer(body.expectedVersion,0,Number.MAX_SAFE_INTEGER)||
   typeof body.idempotencyKey!=='string'||!SEARCH_KEY_RX.test(body.idempotencyKey)||
   typeof body.proposalId!=='string'||!ID_RX.test(body.proposalId))throw error('INVALID_TRADE_SEARCH');
 const consent=world.communityConsentState();
 const proposal=consent?.proposals?.[body.proposalId];
 if(!parseTradeInvitation(proposal))throw error('TRADE_INVITATION_NOT_FOUND');
 if(proposal.status!=='APPROVED'||!supplierSearchAuthorized(proposal,body.actorId,world.governanceState?.()?.leaderId))
  throw error('TRADE_SEARCH_NOT_AUTHORIZED');
 // Duplicate submission handling is delegated to the canonical idempotency key.
 return {type:'COMMUNITY_SEARCH_SUPPLIER',actorId:body.actorId,proposalId:body.proposalId};
}

/** A recorded search can yield a delayed, independently validated response. */
export function dispatchSupplierResponses(world){
 const consent=world.communityConsentState();
 if(!consent?.supplierSearches)return;
 const now=world.frame().simMinute;
 for(const search of Object.values(consent.supplierSearches).sort((a,b)=>a.requestedAt-b.requestedAt||a.proposalId.localeCompare(b.proposalId))){
  if(consent.supplierResponses?.[search.proposalId]||now<search.requestedAt+SUPPLIER_RESPONSE_DELAY_MINUTES)continue;
  world.respondSupplier({idempotencyKey:`supplier-reply-${search.proposalId}`,
   expectedVersion:world.frame().worldVersion,proposalId:search.proposalId});
 }
}

/** Read-only view. Availability of a supplier is NOT assumed from an approved invitation. */
export function projectSettlementDevelopment(world,capacity=null,waterCatchment=null){
 const s=world.frame(),food=world.lifeState(),house=world.householdState(),garden=world.gardenState(),
  property=world.propertyState(),water=world.waterState(),work=world.livelihoodState();
 const items=Object.values(property?.items??{});
 const stored=items.filter(item=>item.location?.kind==='STORAGE'&&item.owner?.kind!=='RESIDENT')
  .map(item=>({kind:item.kind,quantity:item.quantity,access:item.access}));
 const construction=world.constructionState?.()??null;
 const localMarket=projectLocalMarket(world);
 const buildProposals=Object.values(world.communityConsentState()?.proposals??{}).flatMap(p=>{
  const parsed=parseConstructionProposal(p);return parsed?[{...parsed,status:p.status,proposerId:p.proposerId,votes:{...p.votes},electorate:[...p.electorate]}]:[];
 });
 const searches=world.communityConsentState()?.supplierSearches??{};
 const replies=world.communityConsentState()?.supplierResponses??{};
 const invitations=Object.values(world.communityConsentState()?.proposals??{}).flatMap(p=>{
  const parsed=parseTradeInvitation(p);return parsed?[{...parsed,proposerId:p.proposerId,status:p.status,
    votes:{...p.votes},electorate:[...p.electorate],
    contactStatus:replies[p.id]?replies[p.id].outcome==='QUOTED'?(replies[p.id].quote.expiresAt<=s.simMinute?'REMOTE_QUOTE_EXPIRED':'REMOTE_QUOTE_NON_BINDING'):replies[p.id].outcome==='DECLINED'?'CONTACT_DECLINED':'CONTACT_UNAVAILABLE':searches[p.id]?'SEARCH_REQUESTED_NO_VERIFIED_LEAD':p.status==='APPROVED'?'COMMUNITY_APPROVED_AWAITING_REAL_CONTACT':p.status==='REJECTED'?'REJECTED':'AWAITING_COMMUNITY_VOTES',
    search:searches[p.id]?{...searches[p.id]}:null,
    response:replies[p.id]?structuredClone(replies[p.id]):null,
    traderPresent:false,supplierContract:false,deliveries:0}]:[];
 }).sort((a,b)=>a.category.localeCompare(b.category)||a.attempt-b.attempt);
 const traders=Object.entries(TRADE_CATEGORIES).map(([category,def])=>{
  const history=invitations.filter(x=>x.category===category);
  const archivedRecord=world.communityConsentState()?.archived?.lastTrade?.[category];
  const archived=archivedRecord&&archivedRecord.proposalId===idFor(category,archivedRecord.attempt)?archivedRecord:null;
  const activePrevious=history.at(-1)??null;
  const previous=archived&&archived.attempt>(activePrevious?.attempt??0)?
   {category,attempt:archived.attempt,proposalId:archived.proposalId,status:'REJECTED',response:null,search:null,contactStatus:'REJECTED'}:
   activePrevious;
  return {category,label:def.label,potentialGoods:[...def.offers],potentialBenefit:def.benefit,
    lastInvitation:previous?.proposalId??null,
    searchStatus:previous?.response?.outcome??previous?.search?.status??'NOT_STARTED',
    consentStatus:previous?.status??'NOT_REQUESTED',
    canProposeNextAttempt:!previous||previous.attempt<16&&(previous.status==='REJECTED'||
     previous.status==='APPROVED'&&!!previous.response&&!quoteStillOpen(previous,construction,s.simMinute)),
    nextAttempt:previous?Math.min(16,previous.attempt+1):1,
    traderPresent:false,goodsAvailableForPurchase:false,contactState:previous?.contactStatus??'NO_CONTACT_REQUEST'};
 });
 return {
  schema:'alw.settlement-development.read-model',version:1,worldVersion:s.worldVersion,simMinute:s.simMinute,
  principle:'NEEDS_AND_EVIDENCE_DRIVEN_NOT_TECH_TREE',
  starterActivities:[
   {id:'food-self-supply',label:'Nahrung und Vorrat organisieren',status:food?.supply?'EXISTING_SYSTEM':'UNAVAILABLE',evidence:{fridge:food?.fridge?.stock??null,supply:food?.supply?.remaining??null}},
   {id:'garden',label:'Garten anlegen und pflegen',status:garden?'EXISTING_SYSTEM':'UNAVAILABLE',evidence:{seeds:garden?.seeds??null,plots:garden?.plots?.length??0}},
   {id:'water',label:'Wasser beschaffen',status:water?'EXISTING_SYSTEM':'UNAVAILABLE',evidence:{waterAvailable:water?.waterAvailable??null}},
   {id:'storage',label:'Gemeinsames Lager nutzen',status:property?'EXISTING_SYSTEM':'UNAVAILABLE',evidence:{knownStoredItems:stored}},
   {id:'paid-work',label:'Geld verdienen und priorisieren',status:work&&house?'EXISTING_SYSTEM':'UNAVAILABLE',evidence:{availableOffers:work?.availableOffers??null,balanceCents:house?.balanceCents??null}},
   {id:'simple-repairs',label:'Einfache Reparaturen',status:'DESIGN_ONLY',missing:['REPAIR_RECIPE','TOOLS_AND_SKILLS','VERIFIED_ACTION']},
   {id:'handmade-furniture',label:'Moebel selbst herstellen',status:'DESIGN_ONLY',missing:['CRAFTING_RECIPES','CONSTRUCTION_MATERIAL_LEDGER','WORK_EXECUTION']},
   {id:'small-market-stall',label:'Waren am Marktstand verkaufen',status:localMarket?'EXISTING_SYSTEM':'BUILDABLE',
    evidence:{openStalls:localMarket?.stands.filter(stand=>stand.status==='OPEN').length??0,
     sales:localMarket?.stands.reduce((count,stand)=>count+stand.sold.bread+stand.sold.apple,0)??0}}
  ],
  traders,invitations,...(localMarket?{localMarket}:{}),
  ...(capacity?{capacity,waterCatchment}:{}),
  currentExternalFoodMarket:house?{available:{...house.marketAvailable},pricesCents:{...house.pricesCents},meaning:'ABSTRACT_EXISTING_FOOD_MARKET_NOT_A_LOCAL_TRADER'}:null,
  buildPermission:buildProposals.some(p=>p.status==='APPROVED')?'EXPLICIT_UNANIMOUS_CONSENT_REQUIRED':'NONE',
  constructionLedger:construction?'JOURNALED':'READY_FOR_PROJECTS',
  construction:{profileId:construction?.profileId??'p06-courtyard-tool-shed-v1',proposals:buildProposals,project:construction?.project??null,projects:constructionProjects(construction),
   materialStock:construction?.materialStock??{planks:0},structures:Object.values(construction?.structures??{})},
  note:'Händlerangebote sind unverbindlich, bis eine konkrete Gemeinschaftsentscheidung einen Bauauftrag freigibt. Fertige Geometrie entsteht erst nach bestätigter Lieferung und tatsächlicher Arbeit.'
 };
}
