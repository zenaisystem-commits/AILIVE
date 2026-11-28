/** Canonical domain visit versions; extracted without changing rules. */
import type { SocialVisitConfig, SocialVisitConfigV3Plus, SocialVisitConfigV4Plus, SocialVisitConfigV5, SocialVisitConfigV6, SocialVisitConfigV7, SocialVisitConfigV8, SocialVisitConfigV9, SocialVisitConfigV10 } from './domain-visits.js';
export declare function hasWorkTasks(c?: SocialVisitConfig): c is SocialVisitConfigV3Plus;
export declare function hasWorkChoice(c?: SocialVisitConfig): c is SocialVisitConfigV4Plus;
export declare function hasMeasuredRest(c?: SocialVisitConfig): c is SocialVisitConfigV5 | SocialVisitConfigV6 | SocialVisitConfigV7 | SocialVisitConfigV8 | SocialVisitConfigV9 | SocialVisitConfigV10;
export declare function hasWorkFairness(c?: SocialVisitConfig): c is SocialVisitConfigV6 | SocialVisitConfigV7 | SocialVisitConfigV8 | SocialVisitConfigV9 | SocialVisitConfigV10;
export declare function hasSingleFairRelease(c?: SocialVisitConfig): c is SocialVisitConfigV7 | SocialVisitConfigV8 | SocialVisitConfigV9 | SocialVisitConfigV10;
export declare function hasTemporalConsistencyV8(c?: SocialVisitConfig): c is SocialVisitConfigV8 | SocialVisitConfigV9 | SocialVisitConfigV10;
export declare function hasIndividualBehaviorV9(c?: SocialVisitConfig): c is SocialVisitConfigV9 | SocialVisitConfigV10;
