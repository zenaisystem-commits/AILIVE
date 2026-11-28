/** Read-only opportunities for a resident to *consider* discussing a supplier.
 * This is not a trader spawn, an arrival schedule, a purchase or a construction
 * tech tree. The resident's Mind can pick a proposal/vote, or decline them all.
 * Only resident-approved actions pass the canonical CommunityConsent authority.
 */
import {projectSettlementDevelopment} from './settlement-development.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';
import {supplierSearchAuthorized} from '../dist/core/domain-community-consent.js';

export function listTradeDeliberationChoices(world,personId){
 const frame=world.frame();
 const development=projectSettlementDevelopment(world);
 const result=[];
 const proposals=world.communityConsentState()?.proposals??{};
 const proposalCapacityReached=Object.keys(proposals).length>=32;
 const leaderId=world.governanceState?.()?.leaderId;
 const life=world.lifeState(), care=world.careState(), water=world.waterState();
 for(const actor of frame.residents){
  if(personId!==undefined&&actor.id!==personId)continue;
  // A critical need or an ongoing task blocks starting a new elective discussion.
  if(!canStartElective(world,actor,{life,care,water}))continue;
  for(const trader of development.traders){
   if(proposalCapacityReached||!trader.canProposeNextAttempt||trader.category==='building'&&leaderId&&actor.id!==leaderId)continue;
   result.push({id:`TRADE_PROPOSE:${actor.id}:${trader.category}:${trader.nextAttempt}`,
    personId:actor.id,kind:'TRADE_PROPOSE',category:trader.category,attempt:trader.nextAttempt,
    description:`Der Gemeinschaft vorschlagen, nach einem Anbieter für ${trader.label} zu suchen. Noch kein Händler bekannt, keine Ware verfügbar.`,
    authority:'CHOSEN_PROPOSAL_ONLY',effect:'REQUEST_COMMUNITY_CONSENT_NOT_CONTACT'});
  }
  // After genuine community approval, any eligible free resident may choose
  // to initiate a supplier search. There is no implied discovery or arrival.
  for(const invitation of development.invitations.filter(i=>i.status==='APPROVED'&&!i.search).slice(0,4)){
   if(!supplierSearchAuthorized(proposals[invitation.proposalId],actor.id,leaderId))continue;
   result.push({id:`TRADE_SEARCH:${actor.id}:${invitation.proposalId}`,
    personId:actor.id,kind:'TRADE_SEARCH',proposalId:invitation.proposalId,category:invitation.category,
    description:`Eine Suche nach einem Anbieter fuer ${development.traders.find(t=>t.category===invitation.category)?.label??invitation.category} anstossen. Noch kein Lieferant identifiziert.`,
    authority:'CHOSEN_SEARCH_ONLY',effect:'JOURNALED_SEARCH_NOT_SUPPLIER_DISCOVERY'});
  }
  // Keep the prompt bounded even when the community has many unresolved ideas.
  // Remaining proposals stay in the canonical journal and become selectable later.
  for(const invitation of development.invitations.filter(i=>i.status==='PENDING').slice(0,4)){
   if(invitation.status!=='PENDING'||!invitation.electorate.includes(actor.id)||
      Object.hasOwn(invitation.votes,actor.id))continue;
   for(const vote of ['YES','NO'])result.push({
    id:`TRADE_VOTE:${actor.id}:${invitation.proposalId}:${vote}`,
    personId:actor.id,kind:'TRADE_VOTE',proposalId:invitation.proposalId,
    category:invitation.category,vote,
    description:vote==='YES'?
     `Der Suche nach einem Anbieter für ${development.traders.find(t=>t.category===invitation.category)?.label??invitation.category} zustimmen – keine Warenzusage.`:
     `Die Suche nach diesem Anbieter ablehnen; andere Ziele bleiben möglich.`,
    authority:'CHOSEN_VOTE_ONLY',effect:'COMMUNITY_VOTE_NOT_DELIVERY'});
  }
 }
 return result;
}
