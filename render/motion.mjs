/** Presentation only: interpolate confirmed orthogonal tile transitions, never predict a route. */
const tile=t=>t&&Number.isSafeInteger(t.x)&&Number.isSafeInteger(t.y)?{x:t.x,y:t.y}:null;
const equal=(a,b)=>a.x===b.x&&a.y===b.y;
const adjacent=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const facing=(a,b)=>b.x>a.x?'e':b.x<a.x?'w':b.y>a.y?'s':'n';
const idle=(to,now,direction='s')=>({to,segments:[],at:now,facing:direction});
const MAX_SEGMENTS=4;
export function sampleMotion(track,now,{snap=false}={}){
 if(!track)return null;
 if(!snap)for(const s of track.segments){
  if(now<s.end){const t=Math.max(0,Math.min(1,(now-s.start)/(s.end-s.start)));
   return {x:s.from.x+(s.to.x-s.from.x)*t,y:s.from.y+(s.to.y-s.from.y)*t,moving:t<1,facing:s.facing,phase:t*Math.PI*4};}
 }
 return {...track.to,moving:false,facing:track.facing,phase:0};
}
export function observeMotion(track,position,now,{snap=false,blocked=()=>false,confirmed=[]}={}){
 const to=tile(position);if(!to)return null;
 if(!track||snap)return idle(to,now,track?.facing);
 if(track.segments.some(s=>s.end>now&&blocked(s.from,s.to)))return idle(to,now,track.facing);
 if(equal(track.to,to))return track;
 const path=[...confirmed.map(tile),to];let prev=track.to;const steps=[];
 for(const next of path){
  if(!next)return idle(to,now,track.facing);
  if(equal(prev,next))continue;
  if(!adjacent(prev,next)||blocked(prev,next))return idle(to,now,track.facing);
  steps.push({from:prev,to:next});prev=next;
 }
 const segments=track.segments.filter(s=>s.end>now);
 if(segments.length+steps.length>MAX_SEGMENTS)return idle(to,now,track.facing);
 let start=segments.at(-1)?.end??now;
 const duration=Math.max(180,Math.min(650,(now-track.at)/Math.max(1,steps.length)));
 for(const s of steps){segments.push({...s,start,end:start+duration,facing:facing(s.from,s.to)});start+=duration;}
 return {to,segments,at:now,facing:segments.at(-1)?.facing??track.facing};
}
/** Current published geometry only; if a closed door or obstacle is involved, snap rather than invent passage. */
export function motionBlocker(layout,doors={}){
 const key=p=>`${p.x},${p.y}`;
 const closed=new Set((layout?.doors??[]).filter(d=>doors?.[d.id]!==true&&doors?.[d.id]?.open!==true).map(key));
 const walls=new Set((layout?.obstacles??[]).map(key));
 return (a,b)=>closed.has(key(a))||closed.has(key(b))||walls.has(key(a))||walls.has(key(b));
}
