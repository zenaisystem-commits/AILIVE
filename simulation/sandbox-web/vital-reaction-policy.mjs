/** DEV68f2: read-only reaction to the existing physical recovery requirement.
 * No invented energy, clocks or state; no effect on already carried food. */
export function gardenRecoveryRequired(world,actorId,phase,audit=null){
 if(phase==='DELIVER')return false;
 const a=audit??world.activityAuditState?.()?.actors?.[actorId];
 return a?.recoveryRequired===true;
}
