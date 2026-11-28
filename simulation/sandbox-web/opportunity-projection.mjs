/** M3a public, read-only opportunity *candidates* from actual SDK tiles.
 * This is not a story/quest engine and is never fed into NPC decision-making.
 * Uses only publicly observable coordinates and declared landmarks. */
export function projectOpportunityCandidates(snapshot,landmarks,{radius=3,limit=24}={}){
 if(!Number.isSafeInteger(radius)||radius<1||radius>8)throw new TypeError('Invalid observation radius');
 const residents=snapshot.residents.filter(r=>r.localTile&&!r.transit).sort((a,b)=>a.id.localeCompare(b.id));
 const near=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=radius;
 const items=[];
 for(const p of residents){
  for(const m of landmarks){
   if(m.contextId!==p.contextId||!near(p.localTile,m))continue;
   items.push({id:`landmark:${p.id}:${m.id}`,kind:'NEAR_LANDMARK',personId:p.id,contextId:p.contextId,
      landmarkId:m.id,purpose:m.purpose,source:'JOURNALED_POSITION_AND_DECLARED_LANDMARK'});
  }
 }
 for(let i=0;i<residents.length;i++)for(let j=i+1;j<residents.length;j++){
  const a=residents[i],b=residents[j];
  if(a.contextId!==b.contextId||!near(a.localTile,b.localTile))continue;
  items.push({id:`proximity:${a.id}:${b.id}`,kind:'NEAR_PERSON',personId:a.id,otherPersonId:b.id,
    contextId:a.contextId,source:'JOURNALED_PUBLIC_PROXIMITY'});
 }
 return {schemaVersion:1,authority:'OBSERVER_ONLY_NOT_ACTIONABLE',total:items.length,
   items:items.slice(0,limit)};
}
