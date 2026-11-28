import {meetingsNeededForInterest} from '../dist/core/domain-residency-prospects.js';
import {P07_ROOM_SITE} from '../dist/core/domain-residential-housing.js';
import {careBusy} from './care-view.mjs';

export function chooseResidencyDiscussion(world,eligible){
 const frame=world.frame(),history=frame.residencyProspects??[];
 const visits=frame.externalVisitors??[];
 const available=visits.filter(v=>v.metAt!==null&&v.answer==='ACCEPTED'&&
    frame.simMinute-v.metAt<=1440&&!history.some(p=>p.visitId===v.id||p.contactId===v.contactId&&
       (!['DECLINED','REJECTED'].includes(p.status)||frame.simMinute-(p.respondedAt??p.openedAt)<1440))&&
    visits.filter(other=>other.contactId===v.contactId&&other.metAt!==null).length>=meetingsNeededForInterest(v.contactId));
 for(const visit of available.sort((a,b)=>a.metAt-b.metAt||a.id.localeCompare(b.id))){
  const actor=frame.residents.find(r=>r.id===visit.inviterId);
  if(!actor||!eligible(actor))continue;
  const traits=world.npc(actor.id).personality()?.traits??{};
  const meetings=visits.filter(v=>v.contactId===visit.contactId&&v.metAt!==null).length;
  if(traits.initiative+2*meetings-traits.quietPreference/3<6)continue;
  return {personId:actor.id,visitId:visit.id};
 }
 return null;
}
export function dispatchResidencyDiscussion(world,eligible){
 const proposal=chooseResidencyDiscussion(world,eligible);
 if(!proposal)return false;
 const frame=world.frame();
 try{
  world.npc(proposal.personId).submit({expectedVersion:frame.worldVersion,
   idempotencyKey:`prospect-open-${proposal.personId}-${proposal.visitId}`,
   action:{type:'RESIDENCE_EXPLORE',actorId:proposal.personId,visitId:proposal.visitId}});
  return true;
 }catch(error){if(['RESIDENCE_CANDIDACY_EXISTS','RESIDENCE_NO_CONFIRMED_RELATION','RESIDENCE_UNSUPPORTED_WORLD'].includes(error?.code))return false;throw error;}
}

/** Read-only, inspectable decision. Publicly verified visits establish a
 * sponsor's recommendation; a resident gains independent confidence ONLY by
 * their own recorded encounter. A prior refusal does not become a veto or an
 * approval: it only motivates an optional personal conversation. */
export function assessResidencyVote(world,frame,prospect,actorId){
 const traits=world.npc(actorId).personality().traits;
 const visits=(frame.externalVisitors??[]).filter(v=>v.contactId===prospect.contactId&&
   v.answer==='ACCEPTED'&&(v.metAt!==null||Object.keys(v.peerMeetings??{}).length>0)&&
   frame.simMinute-Math.max(v.metAt??-1,...Object.values(v.peerMeetings??{}))<=3*1440);
 const direct=visits.filter(v=>(v.inviterId===actorId&&v.metAt!==null)||v.peerMeetings?.[actorId]!==undefined);
 const publicExperience=Math.min(6,visits.length*2);
 const firstHandExperience=Math.min(8,direct.length*4);
 const sponsorBonus=actorId===prospect.sponsorId?3:0;
 const confidence=3+publicExperience+firstHandExperience+traits.uncertaintyTolerance+sponsorBonus;
 const threshold=5+Math.floor(traits.quietPreference/2);
 return {actorId,prospectId:prospect.id,contactId:prospect.contactId,
   vote:confidence>=threshold?'YES':'NO',confidence,threshold,
   evidence:{publicVisitIds:visits.map(v=>v.id),directVisitIds:direct.map(v=>v.id),
     publicExperience,firstHandExperience,uncertaintyTolerance:traits.uncertaintyTolerance,
     quietPreference:traits.quietPreference,sponsorBonus},
   reason:confidence>=threshold?
     (direct.length?'FIRSTHAND_AND_REFERRED_TRUST':'REFERENCES_AND_PERSONALITY'):
     'INSUFFICIENT_PERSONAL_CONFIDENCE'};
}

export function projectResidencyVoteEvidence(world,frame=world.frame()){
 const prospects=(frame.residencyProspects??[]).filter(p=>p.status==='INTERESTED');
 return prospects.map(p=>({prospectId:p.id,contactId:p.contactId,status:p.status,
   voters:p.electorate.map(actorId=>({...assessResidencyVote(world,frame,p,actorId),
     castVote:p.votes[actorId]??null}))}));
}

export const residencyDecisionDue=now=>now%5===0&&now%1440>=480&&now%1440<1200;

function availableForDecision(frame,life,care,actorId){
 const actor=frame.residents.find(r=>r.id===actorId);
 return actor?.localTile&&!actor.transit&&actor.activity==='WAIT'&&
  !careBusy(care,actorId)&&(life.hunger[actorId]??0)<90;
}

export function projectRoomOffer(world,frame,supported){
 const now=frame.simMinute;
 if(!supported.length||!residencyDecisionDue(now))return null;
 const offers=world.housingOffers();
 if(offers.length>=24)return null;
 const unavailable=offers.filter(o=>o.status==='OCCUPIED'||o.status==='HELD'&&o.expiresAt>now);
 const meetings=contactId=>frame.externalVisitors.filter(v=>v.contactId===contactId&&v.metAt!==null&&now-v.metAt<=3*1440);
 const life=world.lifeState(),care=world.careState();
 const authority=world.founderAuthorityState?.();
 const candidate=supported.find(prospect=>{
  if(authority&&!authority.founderIds.includes(prospect.sponsorId))return false;
  if(unavailable.some(o=>o.prospectId===prospect.id))return false;
  const recent=meetings(prospect.contactId);
  if(!recent.length||!availableForDecision(frame,life,care,prospect.sponsorId))return false;
  const last=offers.findLast(o=>o.prospectId===prospect.id);
  if(!last)return true;
  if(last.status==='DECLINED')return recent.some(v=>v.metAt>last.answer.at);
  return now>=last.expiresAt+1440;
 });
 if(!candidate)return null;
 const unit=world.housingUnits().find(u=>!unavailable.some(o=>o.unit.bedId===u.bedId));
 if(!unit)return null;
 if(unit.buildingId===P07_ROOM_SITE.unit.buildingId){
  const supply=world.admissionSupply();
  if(supply?.phase!=='MEASURED'||supply.blockers.length)return null;
 }else if(world.cottageState()?.water<7)return null;
 const {buildingId,roomId}=unit;
 return {type:'RESIDENCE_ROOM_OFFER',actorId:candidate.sponsorId,prospectId:candidate.id,buildingId,roomId};
}

export function dispatchResidencyDecisions(world,frame,{roomOffer}={}){
 const now=frame.simMinute;
 if(!residencyDecisionDue(now))return;
 const prospects=frame.residencyProspects??[];
 const interested=prospects.find(p=>p.status==='INTERESTED');
 if(interested){
  const life=world.lifeState(),care=world.careState();
  for(const actorId of interested.electorate){
   if(Object.hasOwn(interested.votes,actorId)||!availableForDecision(frame,life,care,actorId))continue;
   const assessment=assessResidencyVote(world,frame,interested,actorId);
   if(assessment.vote==='NO'&&now-interested.respondedAt<720)continue;
   world.npc(actorId).submit({expectedVersion:frame.worldVersion,
    idempotencyKey:`prospect-vote-auto-${interested.id}-${actorId}`,
    action:{type:'RESIDENCE_VOTE',actorId,prospectId:interested.id,vote:assessment.vote}});
   return;
  }
 }
 const action=roomOffer===undefined?projectRoomOffer(world,frame,
  prospects.filter(p=>p.status==='SUPPORTED'&&!frame.residents.some(r=>r.id===p.contactId))):roomOffer;
 if(!action)return;
 const authority=world.founderAuthorityState?.();
 if(authority&&!authority.founderIds.includes(action.actorId))return;
 if(authority&&(authority.mandates[action.actorId]?.ADMISSION??-1)<=now){
  // A supported proposal and a willing sponsor are not a binding offer. Recheck
  // the current opportunity before a separate voluntary, short mandate.
  const supported=prospects.filter(p=>p.status==='SUPPORTED'&&!frame.residents.some(r=>r.id===p.contactId));
  const prospect=supported.find(p=>p.id===action.prospectId&&p.sponsorId===action.actorId&&p.votes?.[action.actorId]==='YES');
  if(!prospect)return;
  const sponsor=frame.residents.find(r=>r.id===action.actorId);
  if(!sponsor||sponsor.localGoal||!availableForDecision(frame,world.lifeState(),world.careState(),action.actorId))return;
  const traits=world.npc(action.actorId).personality()?.traits??{};
  if((traits.initiative??0)<5)return;
  const current=projectRoomOffer(world,frame,supported);
  if(!current||current.actorId!==action.actorId||current.prospectId!==action.prospectId||current.buildingId!==action.buildingId||current.roomId!==action.roomId)return;
  world.npc(action.actorId).submit({expectedVersion:frame.worldVersion,
   idempotencyKey:`housing-mandate-auto-${action.actorId}-${now}`,
   action:{type:'FOUNDER_MANDATE_SET',actorId:action.actorId,scope:'ADMISSION',expiresAt:now+60}});
  return;
 }
 try{
  world.npc(action.actorId).submit({expectedVersion:frame.worldVersion,
   idempotencyKey:`housing-offer-auto-${action.prospectId}-${now}`,action});
 }catch(error){if(authority&&['FOUNDER_REQUIRED','FOUNDER_MANDATE_REQUIRED'].includes(error?.code))return;throw error;}
}
