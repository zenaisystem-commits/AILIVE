/** Canonical domain object completion; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
/** Terminal OBJECT_ACTION only, populated by the trusted, verified action reducer. */
export function recordWorldObjectCompletion(s:DomainStateV2,e:{id:string;actorId:string;actionId:string;contextId:string;targetId:string|null;status:string}):void {
  const w=s.worldInteractions;
  if(w?.config.ruleVersion!==3||e.status!=='COMPLETED'||!e.id.startsWith('obj-'))return;
  const matches=w.config.objects.filter(o=>o.actionId===e.actionId&&o.contextId===e.contextId&&(o.targetId??null)===e.targetId);
  const remembered=Object.hasOwn(w.lastChoices,e.actorId)?w.lastChoices[e.actorId].objectId:null;
  const match=matches.find(o=>o.id===remembered)??(matches.length===1?matches[0]:undefined);
  // If several objects share one action and the execution cannot prove which one
  // was used, do not invent provenance for a habit memory.
  if(!match)return;
  const all=w.recentCompletions!;
  const list=Object.hasOwn(all,e.actorId)?all[e.actorId]:(all[e.actorId]=[]);
  list.push({objectId:match.id,actionId:e.actionId,at:s.simMinute});
  if(list.length>16)list.shift();
}
