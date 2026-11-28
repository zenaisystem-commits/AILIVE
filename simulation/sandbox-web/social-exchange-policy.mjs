/**
 * Live social claim, commitment report, and location-sighting exchange policy.
 *
 * Registered in `architecture/contracts/dispatcher-ownership.json` (orchestrator:
 * `simulation/sandbox-web/server.mjs`). Called from `dispatchMinute()` when
 * `coordinateActivities=true`.
 *
 * All dispatches use authentic first-person evidence (`npc.placeHints()`,
 * `npc.locationReports()`, `npc.socialClaims()`, `npc.commitments()`) and go
 * exclusively through `world.npc(actorId).submit()` with domain validation.
 */
import {directSight} from '../dist/core/domain-local-space.js';

const REPORT_COOLDOWN_MINUTES=30;
const CLAIM_RELAY_COOLDOWN_MINUTES=30;
const SOFT_SOCIAL_ERRORS=new Set([
 'FEATURE_NOT_ENABLED','NOT_COPRESENT','ACTION_BUSY','LOCAL_BUSY','CONTEXT_BUSY',
 'CONTACT_BUSY','REPORT_RATE_LIMIT','DUPLICATE_REPORT','STALE_REPORT','REPORT_CYCLE',
 'NO_PERSONAL_EVIDENCE','ALREADY_CHECKED','INVALID_LOCATION_REPORT',
 'INVALID_SOCIAL_CLAIM','CLAIM_COOLDOWN','CIRCULAR_CLAIM','DUPLICATE_CLAIM','CLAIM_RATE_LIMIT'
]);

const sameDistrictStationary=(a,b,world)=>{
 if(!a?.localTile||!b?.localTile||a.id===b.id)return false;
 if(a.localGoal||b.localGoal||a.transit||b.transit)return false;
 if(a.activity!=='WAIT'||b.activity!=='WAIT')return false;
 if(a.contextId!==b.contextId)return false;
 if(Math.max(Math.abs(a.localTile.x-b.localTile.x),Math.abs(a.localTile.y-b.localTile.y))>2)return false;
 const ls=world.localSpaceState?.();
 return !!ls&&directSight({localSpace:ls},a.localTile,b.localTile);
};

function trySubmit(port,idempotencyKey,expectedVersion,action){
 try{port.submit({idempotencyKey,expectedVersion,action});return true;}
 catch(e){if(SOFT_SOCIAL_ERRORS.has(e?.code))return false;throw e;}
}

/** Share verified first-hand place sightings and check received location reports. */
function runLocationReports(world){
 const s=world.frame();
 const ls=world.localSpaceState?.();
 if((ls?.config?.schemaVersion??ls?.schemaVersion??0)<8)return;
 for(const actor of s.residents){
  if(!actor.localTile||actor.localGoal||actor.transit||actor.activity!=='WAIT')continue;
  const port=world.npc(actor.id);
  const hints=port.placeHints?.()??[];
  const reports=port.locationReports?.();
  if(!reports)continue;
  // 1. Independently verify an unchecked received report if we have a matching own sight.
  const unchecked=reports.received.find(r=>
   !reports.checks.some(c=>c.reportId===r.eventId)&&
   hints.some(h=>h.personId===r.subjectId&&h.lastSeenAt===r.seenAt));
  if(unchecked){
   trySubmit(port,`social-check-loc-${actor.id}-${s.worldVersion}`,s.worldVersion,{
    type:'CHECK_LOCATION_REPORT',actorId:actor.id,reportId:unchecked.eventId
   });
  }
  // 2. Tell one fresh personal sighting to a stationary co-present neighbor.
  const lastSentAt=reports.sent.reduce((max,r)=>Math.max(max,r.at??-Infinity),-Infinity);
  if(s.simMinute-lastSentAt<REPORT_COOLDOWN_MINUTES)continue;
  const recipient=s.residents.find(other=>sameDistrictStationary(actor,other,world));
  if(!recipient)continue;
  const recentHints=hints.filter(h=>
   h.personId!==actor.id&&h.personId!==recipient.id&&
   h.confidence>=35&&h.ageMinutes<=1440&&
   !reports.sent.some(sent=>sent.recipientId===recipient.id&&sent.subjectId===h.personId&&s.simMinute-sent.at<60));
  const hint=recentHints.sort((a,b)=>b.lastSeenAt-a.lastSeenAt)[0];
  if(!hint)continue;
  trySubmit(port,`social-tell-loc-${actor.id}-${s.worldVersion}`,s.worldVersion,{
   type:'TELL_LOCATION_REPORT',
   actorId:actor.id,
   recipientId:recipient.id,
   subjectId:hint.personId,
   contextId:hint.contextId,
   x:hint.tile.x,
   y:hint.tile.y,
   seenAt:hint.lastSeenAt
  });
 }
}

/** Share resolved missed commitments or relay received claims to co-present peers. */
function runClaimExchange(world){
 const s=world.frame();
 const ls=world.localSpaceState?.();
 if((ls?.config?.schemaVersion??ls?.schemaVersion??0)<7)return;
 for(const actor of s.residents){
  if(!actor.localTile||actor.localGoal||actor.transit||actor.activity!=='WAIT')continue;
  const port=world.npc(actor.id);
  const claims=port.socialClaims?.();
  if(!claims)continue;
  const lastSpokenAt=claims.spoken.reduce((max,c)=>Math.max(max,c.at??-Infinity),-Infinity);
  if(s.simMinute-lastSpokenAt<CLAIM_RELAY_COOLDOWN_MINUTES)continue;
  const recipient=s.residents.find(other=>sameDistrictStationary(actor,other,world));
  if(!recipient)continue;
  // First: relay one heard claim that the recipient is not yet part of.
  const relayCandidate=claims.received
   .filter(c=>c.chain.length<4&&!c.chain.includes(recipient.id)&&c.subjectId!==recipient.id&&
    !claims.spoken.some(sp=>sp.recipientId===recipient.id&&sp.originEventId===c.originEventId))
   .sort((a,b)=>b.at-a.at)[0];
  if(relayCandidate){
   if(trySubmit(port,`social-relay-claim-${actor.id}-${s.worldVersion}`,s.worldVersion,{
    type:'RELAY_CLAIM',actorId:actor.id,recipientId:recipient.id,claimId:relayCandidate.eventId
   }))continue;
  }
  // Second (schemaVersion >= 9): share an own resolved missed commitment.
  if((ls?.config?.schemaVersion??ls?.schemaVersion??0)>=9){
   const missed=(port.commitments?.()??[]).find(c=>
    c.status==='MISSED'&&c.acceptedAt!==null&&c.proposedEventId&&
    (c.requesterId===actor.id||c.promisorId===actor.id)&&
    c.promisorId!==recipient.id&&
    !claims.spoken.some(sp=>sp.commitmentRef===c.proposedEventId&&sp.recipientId===recipient.id));
   if(missed){
    trySubmit(port,`social-tell-claim-${actor.id}-${s.worldVersion}`,s.worldVersion,{
     type:'TELL_CLAIM',actorId:actor.id,recipientId:recipient.id,
     subjectId:missed.promisorId,topic:'BROKEN_PROMISE',commitmentRef:missed.proposedEventId
    });
   }
  }
 }
}

/** Orchestrator entry point registered in dispatcher-ownership.json. */
export function dispatchSocialExchange(world,{enableSocialClaims=false,enableLocationReports=false}={}){
 if(!world?.frame)return;
 if(enableLocationReports)runLocationReports(world);
 if(enableSocialClaims)runClaimExchange(world);
}
