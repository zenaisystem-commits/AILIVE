/** P2-01 foundation: observed, bounded *possible activities* — not decisions.
 * No skills, intentions, visitor generation, journal events or resource changes.
 * A later domain planner must validate actor knowledge, motivation and permissions
 * before using a candidate. This module only reads public positions + H5 objects.
 */
const within=(a,b,radius)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=radius;
const nearest=(tile,footprint)=>({x:Math.max(footprint.x,Math.min(tile.x,footprint.x+footprint.w-1)),
 y:Math.max(footprint.y,Math.min(tile.y,footprint.y+footprint.h-1))});
const ACTIVITIES=Object.freeze([
 {kind:'READ_BOOKS',objectKind:'bookshelf',purpose:'INTEREST',label:'Am Bücherregal stöbern'},
 {kind:'EXPLORE_WORKSHOP',objectKind:'workbench',purpose:'INTEREST',label:'Werkbank ansehen'}
]);
export function projectLifeFirstOpportunities(snapshot,layout,personId,{radius=3,limit=8}={}){
 if(!Number.isSafeInteger(radius)||radius<1||radius>4||!Number.isSafeInteger(limit)||limit<1||limit>16)
  throw new TypeError('INVALID_OPPORTUNITY_BOUNDS');
 const residents=snapshot?.residents,actor=Array.isArray(residents)?residents.find(p=>p.id===personId):null;
 if(!actor)throw new TypeError('UNKNOWN_OPPORTUNITY_PERSON');
 const items=[];
 // A position is observational evidence, not proof of motive or personal knowledge.
 if(actor.localTile&&!actor.transit&&!actor.localGoal){
  for(const f of layout.furniture??[]){
   const rule=ACTIVITIES.find(x=>x.objectKind===f.kind);
   if(!rule)continue;
   const room=layout.floors.find(r=>r.id===f.room);
   if(!room||actor.contextId!==room.contextId||!within(actor.localTile,nearest(actor.localTile,f),radius))continue;
   items.push({id:`observed:${personId}:${rule.kind}:${f.id}`,personId,kind:rule.kind,label:rule.label,
    objectId:f.id,contextId:room.contextId,evidence:{layoutRevision:layout.revision,
      objectId:f.id,actorTile:{...actor.localTile}},authority:'OBSERVER_ONLY'});
  }
  for(const other of residents){
   if(other.id===personId||other.transit||other.localGoal||!other.localTile||other.contextId!==actor.contextId||
     !within(actor.localTile,other.localTile,radius))continue;
   items.push({id:`observed:${personId}:MEET_PERSON:${other.id}`,personId,kind:'MEET_PERSON',label:'Kontakt in der Nähe',
    targetPersonId:other.id,contextId:actor.contextId,evidence:{actorTile:{...actor.localTile},
     targetTile:{...other.localTile}},authority:'OBSERVER_ONLY'});
  }
 }
 items.sort((a,b)=>a.id.localeCompare(b.id));
 return {schemaVersion:1,authority:'OBSERVER_ONLY_NOT_EXECUTABLE',worldId:snapshot.worldId,
  worldVersion:snapshot.worldVersion,simMinute:snapshot.simMinute,personId,total:items.length,
  items:items.slice(0,limit),limitation:'Observation is neither NPC knowledge nor a chosen action; no skills or events were created.'};
}
