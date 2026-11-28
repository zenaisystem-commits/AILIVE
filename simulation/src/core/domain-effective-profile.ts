/** Canonical domain effective profile; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import {clone} from './canonical.js';
import {PORTABLE_TRAITS} from './portable-personality.js';
import type {PortablePersonalityProfile} from './portable-personality.js';
/** The seed remains immutable. Only opt-in V2 policy readers use this effective projection. */
export function effectiveDomainProfile(s:DomainStateV2,personId:string):PortablePersonalityProfile|undefined {
  const base=s.personalities.profiles.find(p=>p.personId===personId);
  if(!base)return undefined;
  const result=clone(base);
  const all=(s.memory?.config.ruleVersion??0)>=2?s.memory?.development:undefined;
  const d=all&&Object.hasOwn(all,personId)?all[personId]:undefined;
  if(d)for(const trait of PORTABLE_TRAITS)
    result.traits[trait]=Math.max(0,Math.min(10,result.traits[trait]+d.traitDeltas[trait]));
  return result;
}
