/** Autonomous City · navigation projection from the canonical SDK snapshot. */
export function projectJournaledNavigation(snapshot){
 if(snapshot.localSpaceVersion<4)throw new Error('UNSUPPORTED_HISTORICAL_LOCAL_SPACE');
 const agents=snapshot.residents.map(r=>{
  if(!r.localTile||r.transit)throw new Error('INVALID_WORLD_POSITION');
  return {id:r.id,grid:r.localTile,x:(r.localTile.x+.5)*10,y:(r.localTile.y+.5)*10,
   state:r.localGoal?'SDK_LOCAL_MOVING':'SDK_LOCAL_STATIONARY',authority:'SDK_DOMAIN_JOURNAL',
   ...(r.localGoal?{goal:r.localGoal}:{})};
 });
 return {schemaVersion:3,authority:'SDK_CONTINUOUS_JOURNALED_TILES',simMinute:snapshot.simMinute,
  doors:snapshot.localDoors,agents};
}
