#!/usr/bin/env node
/** Reproducible, read-only navigation audit of the canonical sandbox.
 * No direct edits to local tiles, replay, supply or world geometry.
 * Usage: ALW_NAV_HOURS=4 ALW_NAV_SEED=17 node scripts/house-navigation-audit.mjs
 */
import {createSandboxServer} from '../sandbox-web/server.mjs';

const hours=Number(process.env.ALW_NAV_HOURS??1);
const seed=Number(process.env.ALW_NAV_SEED??17);
if(!Number.isSafeInteger(hours)||hours<1||hours>72||!Number.isSafeInteger(seed)||seed<0||seed>1000000)
 throw new Error('INVALID_NAV_AUDIT_ARGUMENTS');
const token='local-navigation-audit-only-operator-token';
const app=createSandboxServer({port:0,token,seed,worldProfileId:'house',waterSupply:true});
const port=await app.start();
const base=`http://127.0.0.1:${port}`;
async function request(path,body){
 const res=await fetch(base+path,{method:body?'POST':'GET',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
 const data=await res.json();if(!res.ok||!data.ok)throw new Error(`${path}: ${res.status} ${JSON.stringify(data).slice(0,260)}`);
 return data;
}
try{
 let state=await request('/api/state');
 const initial=state.world.simMinute;
 for(let i=0;i<hours*4;i++){
  state=await request('/api/advance',{minutes:15,expectedVersion:state.world.version});
 }
 let cursor=0,events=0;
 const outcomes={},reasons={},resolutions={},byPerson={},samples=[];
 for(;;){
  const {feed}=await request(`/api/events?after=${cursor}`);
  for(const e of feed.items){
   if(e.type!=='LocalPositionAdvancedV2')continue;
   events++;
   const outcome=e.outcome??e.payload?.outcome??'UNKNOWN';
   outcomes[outcome]=(outcomes[outcome]??0)+1;
   if(e.blocked){
    reasons[e.blocked.reason]=(reasons[e.blocked.reason]??0)+1;
    const resolution=e.blocked.resolution??'NONE';
    resolutions[resolution]=(resolutions[resolution]??0)+1;
    const who=e.personId??e.actorId??'unknown';
    byPerson[who]=(byPerson[who]??0)+1;
    if(process.env.ALW_NAV_DETAILS==='1'&&samples.length<64)samples.push({person:who,at:e.at,tile:e.tile,goal:e.goal,outcome,blocked:e.blocked});
   }
  }
  if(!feed.hasMore)break;
  if(!Number.isSafeInteger(feed.nextCursor)||feed.nextCursor<=cursor)throw new Error('NON_ADVANCING_EVENT_CURSOR');
  cursor=feed.nextCursor;
 }
 const result=await request('/api/verify');
 const report={worldId:state.world.id,seed,hours,startMinute:initial,endMinute:state.world.simMinute,
  worldVersion:state.world.version,people:state.world.residents.length,
  observedMovementEvents:events,outcomes,reasons,resolutions,blockedByResident:byPerson,
  ...(process.env.ALW_NAV_DETAILS==='1'?{samples}:{}),
  verification:result.verification.ok??result.verification};
 console.log(JSON.stringify(report,null,2));
 if(result.verification.ok===false)process.exitCode=1;
}finally{await app.stop();}
