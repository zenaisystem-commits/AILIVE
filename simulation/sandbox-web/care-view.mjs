/** Read helpers over the published careState() for H2b (single bathroom) and H4 (several sanitary rooms). */
export function careOccupants(care){
 if(!care)return {};
 if(care.schemaVersion===2){const out={};for(const [roomId,s] of Object.entries(care.rooms)){
  if(s.session)out[s.session.personId]={roomId,kind:s.session.kind,phase:'IN_USE',since:s.session.startedAt,minutes:s.session.minutes};
  else if(s.reservation)out[s.reservation.personId]={roomId,kind:s.reservation.kind,phase:'RESERVED',since:s.reservation.requestedAt};}
  return out;}
 const s=care.session,r=care.reservation;
 if(s)return {[s.personId]:{roomId:'shared-bath',kind:s.kind,phase:'IN_USE',since:s.startedAt,minutes:s.minutes}};
 if(r)return {[r.personId]:{roomId:'shared-bath',kind:r.kind,phase:'RESERVED',since:r.requestedAt}};
 return {};
}
export const careBusy=(care,id)=>!!careOccupants(care)[id];
export function careClosedFor(care,personId){
 if(care?.schemaVersion!==2)return [];
 return (care.careRooms??[]).filter(r=>{const s=care.rooms[r.id];const o=s?.session?.personId??s?.reservation?.personId;return o&&o!==personId;});
}
export function legacyOccupant(care){return care?.schemaVersion===2?null:care?.session?.personId??care?.reservation?.personId??null;}
