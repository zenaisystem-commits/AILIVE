/** DEV68f5d4: a bounded positive preference for voluntary contact, NOT trust,
 * a moral judgement, consent, or an independent action provider. */
import {reflectSocialExperience} from './contextual-social-reflection.mjs';

export function preferSocialContact(eligible,{personId,worldVersion,simMinute,readOwnExperience}={}){
 const baseline=eligible[0];
 // At most one rank displacement; no extra searches for a single candidate.
 if(eligible.length<2||typeof readOwnExperience!=='function')return {choice:baseline,changed:false};
 const experience=readOwnExperience();
 if(experience?.personId!==personId||experience.worldVersion!==worldVersion||experience.at!==simMinute)
  throw TypeError('INVALID_SOCIAL_PREFERENCE_SCOPE');
 const reflection=reflectSocialExperience(experience);
 if(!reflection.modules.contacts||reflection.saturatedQueries||reflection.conflictingSources)return {choice:baseline,changed:false};
 const repeated=partnerId=>{
  const h=reflection.hypotheses.find(r=>r.domain==='CONTACT'&&r.role==='INITIATOR'&&r.partnerId===partnerId);
  // Completed meetings at distinct minutes: descriptive experience only.
  // Declines, interruptions, claims and promises never count negatively.
  return new Set((h?.observations??[]).filter(r=>r.outcome==='COMPLETED').map(r=>r.minute)).size>=2;
 };
 const alternate=eligible[1];
 return !repeated(baseline.partnerId)&&repeated(alternate.partnerId)?{choice:alternate,changed:true}:{choice:baseline,changed:false};
}
