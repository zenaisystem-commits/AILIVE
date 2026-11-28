/** DEV69a: private bilateral coordination view. Read only; no consent,
 * execution, global reputation or authority is inferred or granted. */
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function projectVoluntaryCoordination({npc,personId,simMinute}={}){
 if(!npc||typeof npc.commitments!=='function'||!id(personId)||!integer(simMinute))throw TypeError('INVALID_COORDINATION_CONTEXT');
 let rows;
 try{rows=npc.commitments();}catch(e){if(e.code==='FEATURE_NOT_ENABLED')return {schemaVersion:1,authority:'READ_ONLY_OWN_COORDINATION',personId,at:simMinute,enabled:false,open:[],terminalCounts:{}};throw e;}
 if(!Array.isArray(rows)||rows.length>1024)throw TypeError('INVALID_COORDINATION_ROWS');
 const seen=new Set(),open=[],terminalCounts={};
 for(const r of rows){
  if(!r||!id(r.id)||seen.has(r.id)||!id(r.requesterId)||!id(r.promisorId)||r.requesterId===r.promisorId||![r.requesterId,r.promisorId].includes(personId)||!id(r.actionId)||!id(r.contextId)||!(r.targetId===null||id(r.targetId))||!integer(r.proposedAt)||r.proposedAt>simMinute||!integer(r.dueAt)||r.dueAt<=r.proposedAt||!['PROPOSED','ACCEPTED','DECLINED','EXPIRED','CANCELLED','FULFILLED','MISSED'].includes(r.status)||![undefined,'REQUEST','OFFER'].includes(r.origin))throw TypeError('INVALID_COORDINATION_RECORD');
  seen.add(r.id);
  const beneficiary=r.requesterId===personId,role=beneficiary?'BENEFICIARY':'HELPER',origin=r.origin??'REQUEST',responder=origin==='OFFER'?r.requesterId:r.promisorId;
  if(r.status==='PROPOSED'||r.status==='ACCEPTED'){
   const accepted=r.status==='ACCEPTED';
   if(accepted?(!integer(r.acceptedAt)||r.acceptedAt<r.proposedAt||r.acceptedAt>simMinute||r.acceptedAt>r.dueAt||!id(r.responseEventId)):(r.acceptedAt!==null||r.responseEventId!==null))throw TypeError('INVALID_COORDINATION_CONSENT');
   open.push({id:r.id,partnerId:beneficiary?r.promisorId:r.requesterId,role,origin,actionId:r.actionId,contextId:r.contextId,targetId:r.targetId,dueAt:r.dueAt,remainingMinutes:Math.max(0,r.dueAt-simMinute),status:r.status,
    next:simMinute>r.dueAt?'AWAIT_CANONICAL_EXPIRY':accepted?(beneficiary?'AWAIT_PERFORMANCE':'PLAN_OWN_ACCEPTED_WORK'):(responder===personId?'CONSIDER_RESPONSE':'AWAIT_RESPONSE')});
  }else{
   // Outcomes belong to the ledger. Never convert refusal/expiry into a broken promise.
   terminalCounts[r.status]=(terminalCounts[r.status]??0)+1;
  }
 }
 open.sort((a,b)=>a.dueAt-b.dueAt||cmp(a.id,b.id));
 return {schemaVersion:1,authority:'READ_ONLY_OWN_COORDINATION',personId,at:simMinute,enabled:true,open,terminalCounts:Object.fromEntries(Object.entries(terminalCounts).sort((a,b)=>cmp(a[0],b[0])))};
}
