/** Read-only projection of committed local movement evidence from the trusted host. */
const same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const goalTypes=new Set(['LocalMoveRequestedV2','LocalWorldRouteRequestedV2','LocalSearchRequestedV3','LocalGoalChosenV2','LocalPerceptionEvaluatedV2']);
function source(e,property){
 if(property)return 'PROPERTY_ERRAND';
 if(e.type==='LocalPerceptionEvaluatedV2')return 'PERCEPTION_APPROACH';
 if(e.type==='LocalGoalChosenV2')return `AUTONOMY_${e.payload.reason??'UNKNOWN'}`;
 const k=e.causationId??'';
 for(const [prefix,name] of [['supply-auto-','HOUSE_SUPPLY'],['food-supply-','FOOD_SUPPLY'],['life-auto-','MEAL'],['care-auto-','CARE'],['mind-pantry-','PERSONAL_FOOD'],['mind-intent-','PERSONAL_INTENT']])if(k.startsWith(prefix))return name;
 return `OTHER:${k.replace(/[-_].*$/,'')||'UNKNOWN'}`;
}
export function summarizeMovement(events,propertyRanges,failures=[]){
 const routes=[],active=new Map(),counts={},abortLinks=[];
 let rangeIndex=0;
 const count=(src,key)=>{const c=counts[src]??={requests:0,steps:0,arrivals:0,blocked:0,aborts:0,interruptions:0,superseded:0};c[key]++;};
 for(const e of events){
  const p=e.payload,id=p?.personId;if(!id)continue;
  while(rangeIndex<propertyRanges.length&&propertyRanges[rangeIndex].end<e.seq)rangeIndex++;
  const range=propertyRanges[rangeIndex];
  if(goalTypes.has(e.type)&&(e.type!=='LocalGoalChosenV2'||p.choice==='MOVE')&&(e.type!=='LocalPerceptionEvaluatedV2'||p.choice==='APPROACH')){
   const target=p.target??p.to;if(!target)continue;
   const src=source(e,!!range&&e.seq>=range.start&&e.seq<=range.end);
   const r={seq:e.seq,minute:p.at??e.simMinute,personId:id,source:src,target:{x:target.x,y:target.y},commandKey:e.causationId};
   if(active.has(id))count(active.get(id).source,'superseded');
   routes.push(r);active.set(id,r);count(src,'requests');continue;
  }
  const r=active.get(id);if(!r)continue;
  if(e.type==='LocalPositionAdvancedV2'){
   if(p.outcome==='MOVED')count(r.source,'steps');
   if(p.outcome==='ARRIVED'){count(r.source,'arrivals');active.delete(id);}
   if(p.outcome==='WAIT_BLOCKED')count(r.source,'blocked');
   if(p.outcome==='ABORT_BLOCKED'||p.outcome==='CANCELLED_TRANSIT'){count(r.source,'aborts');active.delete(id);}
  }else if(e.type==='LocalMoveInterruptedV1'){count(r.source,'interruptions');active.delete(id);}
 }
 for(const f of failures){
  const goal=f.actor?.goal;
  const route=goal?routes.findLast(r=>r.personId===f.personId&&r.seq<=f.version):null;
  abortLinks.push({traceId:f.traceId,reason:f.reason,goal:goal??null,route:route&&same(route.target,goal)?route:null});
 }
 return {schemaVersion:2,counts,routes,abortLinks,limitations:'Committed local movement events including minimized perception approaches; MOVED excludes the final ARRIVED step. Other command families retain their prefix. Non-local transit is not inferred.'};
}
