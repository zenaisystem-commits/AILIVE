/** Canonical domain workshop state; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
/** A live work lease suppresses competing optional actions, not urgent care. */
export declare function workshopOnDuty(s: DomainStateV2, actorId: string): boolean;
