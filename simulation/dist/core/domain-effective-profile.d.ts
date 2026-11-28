/** Canonical domain effective profile; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { PortablePersonalityProfile } from './portable-personality.js';
/** The seed remains immutable. Only opt-in V2 policy readers use this effective projection. */
export declare function effectiveDomainProfile(s: DomainStateV2, personId: string): PortablePersonalityProfile | undefined;
