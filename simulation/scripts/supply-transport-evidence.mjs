/** Trusted, ephemeral experiment evidence. Never used to decide NPC actions.
 * Counts observed one-minute intervals, not inferred reasons for delays.
 * No inventory, authority, world writes or persisted task state. */
export function createSupplyTransportEvidence(){
 let previous=null, active=null;
 const completed=[];
 const start=(t,minute)=>({actorId:t.actorId,food:t.food,startedAt:t.startedAt,marketId:t.marketId??null,
  observedFrom:minute,intervals:0,collect:{tileChanged:0,tileUnchanged:0,unknown:0},
  deliver:{tileChanged:0,tileUnchanged:0,unknown:0},signals:{care:0,food:0,recovery:0,route:0},
  pickedAt:t.pickedAt,quantity:t.quantity});
 const same=(a,b)=>a&&b&&a.actorId===b.actorId&&a.food===b.food&&a.startedAt===b.startedAt&&(a.marketId??null)===(b.marketId??null);
 function observe({minute,task,actor,endActor=actor,startActor=actor,signals={},history=[]}){
  if(!Number.isSafeInteger(minute)||previous&&minute!==previous.minute+1)throw Error('SUPPLY_TRACE_REQUIRES_CONSECUTIVE_MINUTES');
  if(previous?.task&&active){
   const phase=previous.task.phase==='COLLECT'?'collect':'deliver';
   const a=previous.actor?.localTile,b=endActor?.localTile;
   const comparable=previous.actor?.id===endActor?.id&&a&&b&&previous.actor.contextId===endActor.contextId&&!previous.actor.transit&&!endActor.transit;
   const metric=!comparable?'unknown':a.x!==b.x||a.y!==b.y?'tileChanged':'tileUnchanged';
   active[phase][metric]++;active.intervals++;
   for(const k of Object.keys(active.signals))if(previous.signals[k]===true)active.signals[k]++;
   if(!same(previous.task,task)){
    const receipt=history.findLast(r=>r.actorId===active.actorId&&r.food===active.food&&(r.marketId??null)===active.marketId&&r.minute===minute&&['DELIVERED','RELEASED'].includes(r.kind));
    completed.push({...active,observedUntil:minute,outcome:receipt?.kind??'UNRESOLVED_TRANSITION',receiptId:receipt?.id??null,
     deliveredQuantity:receipt?.kind==='DELIVERED'?receipt.quantity:null});active=null;
   }
  }
  if(task&&!active)active=start(task,minute);
  if(task&&active){active.pickedAt=task.pickedAt;active.quantity=task.quantity;}
  previous=structuredClone({minute,task,actor:startActor,signals});
 }
 return {observe,report:()=>structuredClone({schemaVersion:1,method:'consecutive snapshots; signals overlap; unchanged tile is not proven waiting; phase attributed to interval start',completed,active})};
}
