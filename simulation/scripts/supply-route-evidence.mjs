/** Verification-only correlation of committed public movement receipts.
 * Elapsed intervals are attributed by interval start; event counts by canonical receipt sequence.
 * Route estimates are contemporaneous host previews, not optimal future paths. */
import {supplyStationApproach} from '../sandbox-web/food-supply-policy.mjs';
const point=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)?{x:p.x,y:p.y}:null;
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const identity=t=>t?JSON.stringify([t.actorId,t.food,t.startedAt,t.marketId??null]):null;
const phase=()=>({intervals:0,steps:0,zeroDisplacement:0,unresolvedDisplacement:0,waitBlocked:0,abortBlocked:0,cancelledTransit:0,doorOpened:0,doorClosed:0,moveRequests:0,interruptions:{},blockReasons:{},yieldSteps:0,intervalEndMismatch:0,firstSeq:null,lastSeq:null,receiptStartSeq:null,receiptEndSeq:null,missingBoundary:0,preview:null});
const inc=(obj,k)=>{if(typeof k==='string')obj[k]=(obj[k]??0)+1;};
export function readRoutePreview(world,frame,life,task){
 if(!task||task.marketId)return null; // no approximation for market delivery
 const c=world.localSpaceState()?.config;
 if(!c||c.schemaVersion<4)return null;
 const layout={width:c.width,height:c.height,obstacles:c.blocked,doors:c.doors,regions:c.zones,privateRooms:(c.privateRooms??[]).map(r=>({...r,residentId:r.personId,access:'RESIDENT_ONLY'}))};
 const station=task.phase==='COLLECT'?life.supply.depot:life.fridge;
 const q={snapshot:frame,layout,personId:task.actorId,station,care:world.careState()};
 const direct=supplyStationApproach({...q,preferShortcuts:false});
 const adaptive=supplyStationApproach({...q,preferShortcuts:true});
 const compact=p=>p?{estimatedCost:p.steps,tile:p.tile,nextAction:p.action}:null;
 return {minute:frame.simMinute,station:{x:station.x,y:station.y,contextId:station.contextId},direct:compact(direct),adaptive:compact(adaptive),method:'host station preview; current occupancy/doors; not a lower bound or guaranteed travel time'};
}
/** Consume all pages of the existing read-only public event feed without skipping. */
export function readIntervalEvents(world,after,through){
 const out=[];let cursor=after;
 while(cursor<through){
  const page=world.events({after:cursor,limit:500});
  if(page.throughVersion!==through||!Number.isSafeInteger(page.nextCursor)||page.nextCursor<=cursor||page.nextCursor>through)throw Error('ROUTE_FEED_CURSOR_INVALID');
  for(const e of page.items){if(e.sequence<=cursor||e.sequence>page.nextCursor||out.length&&e.sequence<=out.at(-1).sequence)throw Error('ROUTE_FEED_SEQUENCE_INVALID');out.push(e);}
  cursor=page.nextCursor;
  if(!page.hasMore&&cursor!==through)throw Error('ROUTE_FEED_INCOMPLETE');
 }
 return out;
}
function receiptSequence(history,task,kinds,minute,after,through){
 const hits=history.filter(r=>r.actorId===task.actorId&&r.food===task.food&&r.minute===minute&&kinds.includes(r.kind))
  .map(r=>/^food-supply-(\d+)$/.exec(r.id??'')).filter(Boolean).map(m=>Number(m[1])).filter(n=>Number.isSafeInteger(n)&&n>after&&n<=through);
 return hits.length===1?hits[0]:null;
}
export function createSupplyRouteEvidence(){
 let previous=null,active=null;const completed=[];
 function observe({minute,version,task,actors,events=[],history=[],preview=null}){
  if(!Number.isSafeInteger(minute)||!Number.isSafeInteger(version)||previous&&(minute!==previous.minute+1||version<previous.version))throw Error('ROUTE_TRACE_INVALID_INTERVAL');
  let last=previous?.version??version;
  for(const e of events){if(!Number.isSafeInteger(e.sequence)||e.sequence<=last||e.sequence>version)throw Error('ROUTE_TRACE_INVALID_SEQUENCE');last=e.sequence;}
  const key=identity(task),phaseName=task?.phase==='COLLECT'?'collect':'deliver';
  const old=active,oldPhase=previous?.phase,transition=!!previous&&(previous.key!==key||oldPhase!==phaseName);
  if(old&&previous)old[oldPhase].intervals++;
  if(task&&(!old||old.key!==key))active={key,actorId:task.actorId,food:task.food,startedAt:task.startedAt,observedFrom:minute,collect:phase(),deliver:phase()};
  else if(!task)active=null;
  if(active&&(!previous||transition))active[phaseName].preview=preview;
  const segments=[];
  if(previous){
   if(old){
    let end=version+1;
    if(transition){end=receiptSequence(history,old,old.key===key?['PICKED_UP']:['DELIVERED','RELEASED'],minute,previous.version,version);old[oldPhase].receiptEndSeq=end;if(end===null)old[oldPhase].missingBoundary++;}
    if(end!==null)segments.push({id:old.actorId,p:old[oldPhase],lo:previous.version,hi:end});
   }
   if(active&&transition){
    const begin=receiptSequence(history,active,old?.key===key?['PICKED_UP']:['ASSIGNED'],minute,previous.version,version);
    active[phaseName].receiptStartSeq=begin;if(begin===null)active[phaseName].missingBoundary++;
    else segments.push({id:active.actorId,p:active[phaseName],lo:begin,hi:version+1});
   }
   // Reject ambiguous overlaps rather than double-count movement for the same actor.
   if(segments.length===2&&segments[0].id===segments[1].id&&segments[0].hi>segments[1].lo)throw Error('ROUTE_TRACE_OVERLAPPING_BOUNDARIES');
   const tiles=new Map(previous.tiles);
   for(const e of events){
    const id=e.personId,p=segments.find(s=>s.id===id&&e.sequence>s.lo&&e.sequence<s.hi)?.p;
    if(!['LocalPositionAdvancedV2','LocalDoorChangedV2','LocalMoveRequestedV2','LocalWorldRouteRequestedV2','LocalMoveInterruptedV1'].includes(e.type))continue;
    const tile=tiles.get(id)??null,next=e.type==='LocalPositionAdvancedV2'?point(e.tile):null;
    if(e.type==='LocalPositionAdvancedV2')tiles.set(id,next);
    if(!p)continue;
    p.firstSeq??=e.sequence;p.lastSeq=e.sequence;
    if(e.type==='LocalPositionAdvancedV2'){
     if(tile&&next&&dist(tile,next)===1&&['MOVED','ARRIVED'].includes(e.outcome)){p.steps++;if(e.blocked?.resolution?.startsWith('YIELD_'))p.yieldSteps++;}
     else if(tile&&next&&dist(tile,next)===0)p.zeroDisplacement++;
     else p.unresolvedDisplacement++;
     if(e.outcome==='WAIT_BLOCKED')p.waitBlocked++;
     if(e.outcome==='ABORT_BLOCKED')p.abortBlocked++;
     if(e.outcome==='CANCELLED_TRANSIT')p.cancelledTransit++;
     inc(p.blockReasons,e.blocked?.reason);
    }else if(e.type==='LocalDoorChangedV2'){if(e.open===true)p.doorOpened++;else if(e.open===false)p.doorClosed++;}
    else if(e.type==='LocalMoveInterruptedV1')inc(p.interruptions,e.reason);
    else p.moveRequests++;
   }
   // Compare the full observed interval, including events outside the task's receipt window.
   for(const id of new Set(segments.map(s=>s.id))){
    const p=segments.findLast(s=>s.id===id).p,tile=tiles.get(id)??null,end=point(actors.find(a=>a.id===id)?.localTile);
    if((tile===null)!==(end===null)||tile&&end&&dist(tile,end)!==0)p.intervalEndMismatch++;
   }
  }
  if(old&&old!==active)completed.push({...old,observedUntil:minute});
  previous={minute,version,key,phase:phaseName,tiles:actors.map(a=>[a.id,point(a.localTile)])};
 }
 return {observe,report:()=>structuredClone({schemaVersion:2,method:'committed public movement receipts within supply receipt sequence windows; elapsed intervals by start phase; no causal task ownership claim; missing boundaries excluded',completed,active})};
}
