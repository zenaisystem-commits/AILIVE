/** Resident-initiated social opportunities, subject to the existing shared
 * voluntary-task arbiter. A possible invitation is never an automatic meeting
 * or admission. The world journal alone decides whether it is accepted as an
 * action. Contacts are a small, declared outside-world seed directory. */
import {EXTERNAL_CONTACTS,EXTERNAL_VISIT_STAY_MINUTES,EXTERNAL_VISIT_WAIT_MINUTES,
 VISITOR_MEETING_TILE} from '../dist/core/domain-external-visits.js';
import {previewApproach} from './route-preview.mjs';
import {careClosedFor} from './care-view.mjs';

const distance=(from,to)=>Math.abs(from.x-to.x)+Math.abs(from.y-to.y);
const meetingSpots=[
 {x:VISITOR_MEETING_TILE.x,y:VISITOR_MEETING_TILE.y+1},
 {x:VISITOR_MEETING_TILE.x-1,y:VISITOR_MEETING_TILE.y},
 {x:VISITOR_MEETING_TILE.x+1,y:VISITOR_MEETING_TILE.y},
 {x:VISITOR_MEETING_TILE.x,y:VISITOR_MEETING_TILE.y-1}
];

export function rankExternalInvitation(world,available){
 const frame=world.frame(),now=frame.simMinute,hour=(now%1440)/60;
 const authority=world.founderAuthorityState?.();
 if(hour<9||hour>=18)return null;
 const visits=frame.externalVisitors??[];
 if(visits.length>=12||visits.some(v=>!['LEFT','DECLINED'].includes(v.status)))return null;
 const options=[];
 for(const contact of EXTERNAL_CONTACTS){
  const person=available.find(p=>p.id===contact.knownBy);
  if(!person||authority&&!authority.founderIds.includes(person.id)||frame.residents?.some(r=>r.id===contact.id)||visits.some(v=>v.contactId===contact.id&&now-v.invitedAt<1440))continue;
  const traits=world.npc(person.id).personality()?.traits??{};
  // An outgoing resident can choose a known contact on an otherwise free day;
  // quiet residents are never drafted into hosting a visitor.
  // Positive experience with an earlier guest makes a quiet one-to-one
  // courtyard invitation an option even for a resident who avoids crowds.
  const quietMeeting=visits.some(v=>v.metAt!==null&&
   frame.residents?.some(r=>r.id===v.contactId));
  if((traits.initiative??0)<5||((traits.quietPreference??10)>6&&!quietMeeting))continue;
  const history=visits.filter(v=>v.contactId===contact.id);
  const confirmedMeetings=history.filter(v=>v.metAt!==null).length;
  const refusedInvitations=history.filter(v=>v.status==='DECLINED').length;
  const score=36+2*traits.initiative-traits.quietPreference+
    Math.min(12,confirmedMeetings*6)-Math.min(12,refusedInvitations*4);
  options.push({kind:'VISIT',personId:person.id,contactId:contact.id,
   score,steps:0,reason:'KNOWN_CONTACT_AND_FREE_SOCIAL_TIME'});
 }
 return options.sort((a,b)=>b.score-a.score||a.personId.localeCompare(b.personId))[0]??null;
}

export function dispatchExternalInvitation(world,choice){
 if(choice?.kind!=='VISIT')return false;
 const before=world.frame();
 const authority=world.founderAuthorityState?.();
 if(authority&&!authority.founderIds.includes(choice.personId))return false;
 if(authority&&(authority.mandates[choice.personId]?.ADMISSION??-1)<=before.simMinute){
  // A selected voluntary social opportunity may establish its own scoped mandate,
  // but the invitation remains a separate decision on a later dispatch.
  const person=before.residents.find(p=>p.id===choice.personId);
  if(!person||person.activity!=='WAIT'||person.localGoal||person.transit||!person.localTile)return false;
  if(rankExternalInvitation(world,[person])?.contactId!==choice.contactId)return false;
  world.npc(choice.personId).submit({expectedVersion:before.worldVersion,
   idempotencyKey:`visitor-mandate-auto-${choice.personId}-${before.simMinute}`,
   action:{type:'FOUNDER_MANDATE_SET',actorId:choice.personId,scope:'ADMISSION',expiresAt:before.simMinute+60}});
  return false;
 }
 try{
  world.npc(choice.personId).submit({expectedVersion:before.worldVersion,
   idempotencyKey:`visitor-invite-auto-${choice.personId}-${choice.contactId}-${before.simMinute}`,
   action:{type:'EXTERNAL_VISIT_INVITE',actorId:choice.personId,contactId:choice.contactId}});
  return true;
 }catch(error){
  if(['VISITOR_ALREADY_PENDING','VISITOR_COOLDOWN','VISITOR_HISTORY_LIMIT','VISITOR_CONTACT_UNAVAILABLE','VISITOR_ROUTE_BLOCKED'].includes(error?.code))return false;
  throw error;
 }
}

/** Invitee approach is an offered social commitment, not a forced teleport.
 * Occupied, tired, hungry or otherwise unavailable hosts are left alone.
 * Only a real MOVE_LOCAL/door command may bring them near the guest. */
export function planVisitorHostApproach(world,layout,eligible){
 const snapshot=world.frame();
 const visit=(snapshot.externalVisitors??[]).find(v=>v.answer==='ACCEPTED'&&
   ['ACCEPTED','WALKING_IN','WAITING'].includes(v.status));
 if(!visit)return null;
 const host=snapshot.residents.find(p=>p.id===visit.inviterId);
 if(!host?.localTile||host.transit)return null;
 if(visit.tile&&distance(host.localTile,visit.tile)<=2)return null;
 if(host.localGoal){
  // Only non-committed elective travel can yield to the invitation.
  if(!eligible({...host,localGoal:null}))return null;
  if(distance(host.localGoal,VISITOR_MEETING_TILE)<=2)return null;
  return {personId:host.id,visitId:visit.id,action:{type:'INTERRUPT_LOCAL',reason:'SOCIAL'}};
 }
 if(!eligible(host))return null;
 const care=world.careState();
 const choices=meetingSpots.map(target=>previewApproach({snapshot,layout,personId:host.id,target,
   careClosed:careClosedFor(care,host.id)})).filter(Boolean);
 const choice=choices.sort((a,b)=>a.steps-b.steps)[0];
 if(!choice?.action)return null;
 return {personId:host.id,visitId:visit.id,action:choice.action};
}
export function dispatchVisitorHostApproach(world,layout,eligible){
 const plan=planVisitorHostApproach(world,layout,eligible);
 if(!plan)return false;
 const snapshot=world.frame();
 try{
  world.npc(plan.personId).submit({expectedVersion:snapshot.worldVersion,
   idempotencyKey:`visitor-host-approach-${plan.visitId}-${snapshot.worldVersion}`,
   action:{...plan.action,actorId:plan.personId}});
  return true;
 }catch(error){
  if(['LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY','CONTACT_BUSY','LOCAL_DOOR_BLOCKED'].includes(error?.code))return false;
  throw error;
 }
}

/** Peer introductions are optional and spatial, not implied by a host's visit.
 * A resident who is curious enough can walk to a guest; the domain records a
 * meeting ONLY once both are really within conversational distance. Previous
 * NO votes create a reason to investigate, never an automatic YES vote. */
export function planVisitorPeerContact(world,layout,eligible){
 const frame=world.frame();
 const visit=(frame.externalVisitors??[]).find(v=>v.answer==='ACCEPTED'&&
   ['WALKING_IN','WAITING','MET'].includes(v.status));
 if(!visit)return null;
 // The inviter owns the appointment greeting. Peer approaches begin once
 // the meeting is established ('MET') or when the visitor is already on site
 // and the host is within arrival distance (<=24 tiles). This prevents
 // crowding the host while giving distant residents sufficient travel time.
 const host=frame.residents.find(p=>p.id===visit.inviterId);
 if(!host?.localTile)return null;
 if(visit.status!=='MET'&&distance(host.localTile,VISITOR_MEETING_TILE)>24)return null;
 // The world can end a visit earlier. The deadline bounds the route estimate,
 // and departures are processed before new peer actions within a minute.
 const deadline=visit.status==='MET'?visit.metAt+EXTERNAL_VISIT_STAY_MINUTES:
   visit.arrivesAt+EXTERNAL_VISIT_WAIT_MINUTES;
 const remaining=deadline-frame.simMinute;
 if(remaining<=0)return null;
 const canMeet=visit.status!=='WALKING_IN'&&Boolean(visit.tile);
 const previousNo=new Set((frame.residencyProspects??[])
   .filter(p=>p.contactId===visit.contactId&&p.status==='REJECTED')
   .flatMap(p=>Object.entries(p.votes??{}).filter(([,vote])=>vote==='NO').map(([id])=>id)));
 const meetings=[],eligiblePeers=[];
 const compare=(a,b)=>b.score-a.score||a.steps-b.steps||a.personId.localeCompare(b.personId);
 for(const actor of frame.residents){
  if(actor.id===visit.inviterId||visit.peerMeetings?.[actor.id]!==undefined||!actor.localTile||actor.transit)continue;
  const moving=Boolean(actor.localGoal);
  if(!eligible(moving?{...actor,localGoal:null}:actor))continue;
  const traits=world.npc(actor.id).personality()?.traits??{};
  const curiosity=(traits.curiosity??0)+(traits.initiative??0)+(traits.uncertaintyTolerance??0)-
    (traits.quietPreference??0);
  if(curiosity<5)continue;
  const score=curiosity+(previousNo.has(actor.id)?7:0);
  const candidate={personId:actor.id,visitId:visit.id,score};
  const inReach=canMeet&&distance(actor.localTile,visit.tile)<=2;
  if(inReach&&!moving){
   meetings.push({...candidate,steps:0,action:{type:'EXTERNAL_VISIT_MEET',visitId:visit.id}});
   continue;
  }
  if(moving&&(!canMeet||distance(actor.localGoal,VISITOR_MEETING_TILE)<=2||score<6))continue;
  if(inReach||layout)eligiblePeers.push({actor,candidate,moving,inReach});
 }
 if(meetings.length)return meetings.sort(compare)[0];
 if(!eligiblePeers.length)return null;

 const nearby=meetingSpots.filter(target=>distance(target,host.localTile)>0&&
   (!host.localGoal||distance(target,host.localGoal)>0));
 const care=layout?world.careState():null;
 const approaches=[];
 for(const {actor,candidate,moving,inReach} of eligiblePeers){
  const interrupt=moving?{type:'INTERRUPT_LOCAL',reason:'SOCIAL'}:null;
  if(inReach){
   if(remaining>1)approaches.push({...candidate,steps:1,action:interrupt});
   continue;
  }
  const careClosed=careClosedFor(care,actor.id);
  const retargetMinutes=moving?1:0;
  const routes=nearby.filter(target=>distance(actor.localTile,target)+retargetMinutes<remaining)
    .map(target=>previewApproach({snapshot:frame,layout,personId:actor.id,target,careClosed}))
    .filter(route=>route?.action)
    .map(({steps,action})=>({steps:steps+retargetMinutes+(action.type==='USE_LOCAL_DOOR'?1:0),action}))
    .sort((a,b)=>a.steps-b.steps);
  const route=routes[0];
  if(route&&route.steps<remaining)approaches.push({...candidate,steps:route.steps,action:interrupt??route.action});
 }
 return approaches.sort(compare)[0]??null;
}
export function dispatchVisitorPeerContact(world,layout,eligible){
 const plan=planVisitorPeerContact(world,layout,eligible);
 if(!plan)return false;
 const frame=world.frame();
 try{
  world.npc(plan.personId).submit({expectedVersion:frame.worldVersion,
   idempotencyKey:`visitor-${plan.action.type==='EXTERNAL_VISIT_MEET'?'meet':'peer-approach'}-${plan.personId}-${plan.visitId}-${frame.worldVersion}`,
   action:{...plan.action,actorId:plan.personId}});
  return true;
 }catch(error){
  if(['VISITOR_MEETING_NOT_CONFIRMED','LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY',
    'CONTACT_BUSY','LOCAL_DOOR_BLOCKED','DOMAIN_ACTION_REJECTED'].includes(error?.code))return false;
  throw error;
 }
}
