import type {AgentRuntime} from './types.js';
import {WorldError} from './types.js';
import type {CharacterProfile} from './personality.js';
import type {VenueDefinitionV1} from './venue-capabilities.js';
import type {VenueActionKindV1} from './venue-actions.js';

const clamp=(n:number)=>Math.max(0,Math.min(100,n));
type Needs=AgentRuntime['needs'];

export interface MeasuredRestAccrual {
  energyPer30Minutes:number;stressReliefPer30Minutes:number;
  isRestSpan:(modelMinute:number)=>boolean;
  /** Optional (V9+): deterministic, trait-aware WAIT drift outside of protected REST spans. */
  waitDrift?:(needs:Needs)=>{energyDelta:number;socialDelta:number;stressDelta:number};
  /** Optional opt-in per-span recovery for daytime naps vs scheduled sleep. */
  restGainPer30Minutes?:(startMinute:number)=>number;
}
export function advanceNeeds(agent:(Pick<AgentRuntime,'updatedAt'|'needs'> & {activity:AgentRuntime['activity']|'ACTION'}),until:number,
  measuredRest?:MeasuredRestAccrual):void {
  const delta=until-agent.updatedAt;
  if(delta<0)throw new WorldError('INVALID_SCHEDULE','Agent time travel');
  const spans=Math.floor(delta/30);
  // Keep fractional time across events to avoid losing time at short task intervals.
  const start=agent.updatedAt;
  agent.updatedAt+=spans*30;
  if(!spans)return;
  const n=agent.needs;
  if(measuredRest&&agent.activity==='WAIT'){
    for(let i=0;i<spans;i++){
      if(measuredRest.isRestSpan(start+i*30)){
        n.energy=clamp(n.energy+(measuredRest.restGainPer30Minutes?.(start+i*30)??measuredRest.energyPer30Minutes));
        n.social=clamp(n.social-1);
        n.stress=clamp(n.stress-measuredRest.stressReliefPer30Minutes);
      }else if(measuredRest.waitDrift){
        const d=measuredRest.waitDrift(n);
        n.energy=clamp(n.energy+d.energyDelta);
        n.social=clamp(n.social+d.socialDelta);
        n.stress=clamp(n.stress+d.stressDelta);
      }else {
        n.energy=clamp(n.energy-1);n.social=clamp(n.social-1);n.stress=clamp(n.stress-1);
      }
    }
    return;
  }
  switch(agent.activity){
    case 'WORK':n.energy=clamp(n.energy-2*spans);n.social=clamp(n.social-spans);n.stress=clamp(n.stress+2*spans);break;
    case 'TRAVEL':n.energy=clamp(n.energy-spans);n.stress=clamp(n.stress+spans);break;
    case 'LEISURE':n.energy=clamp(n.energy-spans);n.social=clamp(n.social+5*spans);n.stress=clamp(n.stress-2*spans);break;
    case 'REST':n.energy=clamp(n.energy+5*spans);n.social=clamp(n.social-spans);n.stress=clamp(n.stress-3*spans);break;
    default:n.energy=clamp(n.energy-spans);n.social=clamp(n.social-spans);n.stress=clamp(n.stress-spans);break;
  }
}
export function venueOpen(venue:VenueDefinitionV1,at:number):boolean {
  const minute=((at%1440)+1440)%1440;
  return venue.opensAt<venue.closesAt ? minute>=venue.opensAt&&minute<venue.closesAt
    : minute>=venue.opensAt||minute<venue.closesAt;
}

export function musicActivity(venue:VenueDefinitionV1,needs:Needs,profile?:Pick<CharacterProfile,'traits'> & {interests:readonly string[]}):VenueActionKindV1 {
  const willingToDance=venue.capabilities.includes('DANCE')&&needs.energy>=48&&needs.stress<75&&
    (profile?profile.traits.initiative>=profile.traits.quietPreference||profile.interests.includes('music'):
      needs.social<=60);
  return willingToDance?'DANCE':'LISTEN_TO_MUSIC';
}

export function applyMusicEffects(needs:Needs,kind:VenueActionKindV1):void {
  if(kind==='DANCE'){
    needs.energy=clamp(needs.energy-5);needs.stress=clamp(needs.stress-3);
    if(needs.entertainment!==undefined)needs.entertainment=clamp(needs.entertainment+9);
    if(needs.autonomy!==undefined)needs.autonomy=clamp(needs.autonomy+2);
  }else{
    needs.stress=clamp(needs.stress-4);
    if(needs.entertainment!==undefined)needs.entertainment=clamp(needs.entertainment+7);
  }
}

export function rankSocialVenue(venues:VenueDefinitionV1[],needs:Needs|undefined,
    profile:(Pick<CharacterProfile,'traits'> & {interests:readonly string[]})|undefined,at:number,rng:number,travelTime:(to:string)=>number,
    memoryPreferredId?:string,tagAffinity?:(placeId:string)=>number):string|null {
  const choices=venues.filter(v=>{
    if(!v.capabilities.includes('SOCIAL')||!v.capabilities.includes('CONVERSATION'))return false;
    try{return venueOpen(v,at+travelTime(v.locationId));}catch{return false;}
  }).map(v=>{
    const travel=travelTime(v.locationId);
    const music=v.capabilities.includes('MUSIC');
    const quiet=v.capabilities.includes('QUIET');
    const socialPressure=100-(needs?.social??60);
    const stress=needs?.stress??40;
    const energy=needs?.energy??60;
    const desireForMusic=music?(profile?.interests.includes('music')?32:18)+(energy>=45?6:-14):0;
    const desireForQuiet=quiet?Math.floor(stress/7)+(profile?.traits.quietPreference??0):0;
    // Small seeded tie-breaker, never an external random number or static person script.
    const variation=((rng>>>((v.locationId.length%4)*6))%13)-6;
    const score=socialPressure+desireForMusic+desireForQuiet+(memoryPreferredId===v.locationId?25:0)-travel+variation+(tagAffinity?.(v.locationId)??0);
    return {id:v.locationId,score};
  });
  choices.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id,'en'));
  return choices[0]?.id??null;
}
