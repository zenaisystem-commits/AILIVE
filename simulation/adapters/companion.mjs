import {graphView} from '../dist/core/social-graph.js';
import {retrieveMemories} from '../dist/core/memory.js';
import {WorldError} from '../dist/core/types.js';
import {originView} from '../dist/core/social-opportunity.js';
/** The trusted host binds identity ONCE. No caller-selected viewer, raw store, debug or write capability. */
export function createCompanionPort(store,worldId,personId){
  if(!store.load(worldId).intelligence?.mood[personId])throw new WorldError('POLICY_DENIED','Enabled NPC required');
  return Object.freeze({
    socialConnections:()=>graphView(store.load(worldId),personId),
    memories:(query='',options={})=>retrieveMemories(store.load(worldId),personId,query,options),
    socialOrigins:()=>originView(store.load(worldId),personId),
    conversations:()=>{const state=store.load(worldId);return state.intelligence.conversations.filter(c=>c.participants.includes(personId)).map(c=>({...c,
      memoryIds:c.memoryIds.filter(id=>state.intelligence.memories[id]?.ownerId===personId),
      messages:c.messages.map(m=>({...m,memoryIds:m.senderId===personId?m.memoryIds:[]}))}));},
    messages:()=>store.load(worldId).intelligence.pending.filter(p=>p.senderId===personId||p.recipientId===personId)
      .map(p=>({...p,memoryIds:p.senderId===personId?p.memoryIds:[]})),
    /** Canonical archive access remains available after bounded hot conversations are evicted. */
    history:({after=0,limit=50}={})=>store._readConsistent(()=>{
      const state=store.load(worldId);
      if(!Number.isSafeInteger(after)||after<0||after>state.version||!Number.isSafeInteger(limit)||limit<1||limit>200)
        throw new WorldError('INVALID_READ','Invalid conversation cursor');
      const visible=store.events(worldId,after).filter(e=>e.type==='MessageDelivered'&&e.affectedIds.includes(personId));
      const entries=visible.slice(0,limit);
      return {items:entries.map(e=>({id:e.payload.id,at:e.simMinute,participants:e.affectedIds,text:e.payload.text,generation:e.payload.generation})),
        nextCursor:visible.length>limit?entries.at(-1).seq:state.version,hasMore:visible.length>limit};
    }),
  });
}
