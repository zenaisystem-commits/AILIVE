import {sameExperiencedEpisode} from './social-experience.js';
import type {WorldState} from './types.js';
import {WorldError} from './types.js';
import {profileFor} from './personality.js';
import {moodAt} from './daily-life.js';
import {relationshipView} from './intelligence.js';
export interface ResponseContext {
  schemaVersion:1;characterId:string;recipientId:string;identity:unknown;personality:unknown;
  emotionalState:unknown;activity:string;needs:unknown;relationship:unknown;
  memories:{id:string;summary:string;source:string;status:string}[];
  recentConversation:{speakerId:string;text:string}[];intent:string;knownWorldFacts:unknown[];constraints:string[];
}
export function buildResponseContext(state:WorldState,messageId:string):ResponseContext {
  const s=state.intelligence,p=s?.pending.find(p=>p.id===messageId);
  if(!s||!p)throw new WorldError('INVALID_AI_CONTEXT','No pending message');
  const identity=s.config.identities.find(i=>i.personId===p.senderId)!,a=state.scheduler.agents[p.senderId];
  const shared=Object.values(s.memories).filter(m=>m.ownerId===p.senderId&&m.source==='experienced'&&!m.socialAction&&
    Object.values(s.memories).some(other=>other.ownerId===p.recipientId&&sameExperiencedEpisode(m,other)))
    .sort((a,b)=>b.importance-a.importance||b.timestamp-a.timestamp||a.id.localeCompare(b.id,'en')).slice(0,8);
  const conversation=s.conversations.find(c=>c.id===p.conversationId);
  const context:ResponseContext={schemaVersion:1,characterId:p.senderId,recipientId:p.recipientId,
    identity:{name:state.people[p.senderId].name,biography:identity.biography.slice(0,800),boundaries:identity.boundaries.slice(0,4),communication:identity.communication},
    personality:profileFor(state,p.senderId)?.traits,emotionalState:moodAt(s.mood[p.senderId],state.simMinute,s.config.moodDecayMinutes),
    activity:a.activity,needs:a.needs,relationship:relationshipView(state,p.senderId,p.recipientId),
    memories:shared.map(m=>({id:m.id,summary:m.summary.slice(0,240),source:m.source,status:m.status})),
    recentConversation:(conversation?.messages??[]).slice(-4).map(m=>({speakerId:m.senderId,text:m.text.slice(0,400)})),
    intent:p.reason,knownWorldFacts:state.claims.filter(c=>c.visibility==='PUBLIC').slice(0,4).map(c=>({statement:c.text.slice(0,240),sourceId:c.sourceId,provenance:'confirmed-public-seed'})),constraints:['Memory references must exist in this context.','Reported/inferred claims are not lived experience.',
      'Do not invent biography, private knowledge, actions or promises.','Return JSON with text, tone and referencedMemoryIds. No world mutations.']};
  // Priority: identity, boundaries, current state, then episodes, then older dialogue. Hard 8k character cap.
  while(JSON.stringify(context).length>8000&&context.recentConversation.length)context.recentConversation.shift();
  while(JSON.stringify(context).length>8000&&context.memories.length)context.memories.pop();
  if(JSON.stringify(context).length>8000)throw new WorldError('CONTEXT_BUDGET','Required context exceeds budget');
  return context;
}
export interface GeneratedResponse {text:string;tone?:string;referencedMemoryIds:string[];proposedMemoryUpdates?:{text:string}[];}
export function validateGeneratedResponse(raw:unknown,context:ResponseContext):GeneratedResponse {
  if(typeof raw==='string'){if(raw.length>12000)throw new WorldError('INVALID_AI_RESPONSE','Response too large');try{raw=JSON.parse(raw);}catch{throw new WorldError('INVALID_AI_RESPONSE','Invalid JSON');}}
  const r=raw as GeneratedResponse;
  const allowed=['text','tone','referencedMemoryIds','proposedMemoryUpdates'];
  const good=r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).every(k=>allowed.includes(k))&&
    typeof r.text==='string'&&r.text.trim().length>0&&r.text.length<=2000&&
    (r.tone===undefined||typeof r.tone==='string'&&r.tone.length<=80)&&Array.isArray(r.referencedMemoryIds)&&
    r.referencedMemoryIds.length<=8&&new Set(r.referencedMemoryIds).size===r.referencedMemoryIds.length&&
    r.referencedMemoryIds.every(id=>context.memories.some(m=>m.id===id))&&
    (r.proposedMemoryUpdates===undefined||Array.isArray(r.proposedMemoryUpdates)&&r.proposedMemoryUpdates.length<=3&&
      r.proposedMemoryUpdates.every(x=>x&&Object.keys(x).join('|')==='text'&&typeof x.text==='string'&&x.text.length<=1000));
  if(!good)throw new WorldError('INVALID_AI_RESPONSE','Unknown fields, invented memory reference or invalid structured response');
  return r;
}
