/** Canonical domain visit versions; extracted without changing rules. */
import type {SocialVisitConfig,SocialVisitConfigV3Plus,SocialVisitConfigV4Plus,SocialVisitConfigV5,SocialVisitConfigV6,SocialVisitConfigV7,SocialVisitConfigV8,SocialVisitConfigV9,SocialVisitConfigV10} from './domain-visits.js';
export function hasWorkTasks(c?:SocialVisitConfig):c is SocialVisitConfigV3Plus{return !!c&&c.ruleVersion>=3;}

export function hasWorkChoice(c?:SocialVisitConfig):c is SocialVisitConfigV4Plus{return !!c&&c.ruleVersion>=4;}

export function hasMeasuredRest(c?:SocialVisitConfig):c is SocialVisitConfigV5|SocialVisitConfigV6|SocialVisitConfigV7|SocialVisitConfigV8|SocialVisitConfigV9|SocialVisitConfigV10{return !!c&&c.ruleVersion>=5;}

export function hasWorkFairness(c?:SocialVisitConfig):c is SocialVisitConfigV6|SocialVisitConfigV7|SocialVisitConfigV8|SocialVisitConfigV9|SocialVisitConfigV10{return !!c&&c.ruleVersion>=6;}

export function hasSingleFairRelease(c?:SocialVisitConfig):c is SocialVisitConfigV7|SocialVisitConfigV8|SocialVisitConfigV9|SocialVisitConfigV10{return !!c&&c.ruleVersion>=7;}

export function hasTemporalConsistencyV8(c?:SocialVisitConfig):c is SocialVisitConfigV8|SocialVisitConfigV9|SocialVisitConfigV10{return !!c&&c.ruleVersion>=8;}

export function hasIndividualBehaviorV9(c?:SocialVisitConfig):c is SocialVisitConfigV9|SocialVisitConfigV10{return !!c&&c.ruleVersion>=9;}
