/** Canonical domain construction worker policy; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { ConstructionProjectV1, ConstructionPauseReason } from './domain-construction.js';
export declare function constructionOnDuty(project: ConstructionProjectV1 | null | undefined, id: string): boolean;
export declare function constructionBlock(s: DomainStateV2, id: string): ConstructionPauseReason | null;
