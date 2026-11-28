import type { WorldState } from './types.js';
export interface SocialVenuePreference {
    locationId: string;
    evidenceMemoryIds: string[];
    reason: 'RECENT_PERSONAL_EXPERIENCE';
    expectedAttendance: 'UNKNOWN';
}
/** Rank public venues by personally experienced contacts, not global guest
 * whereabouts. A visit is a free-time preference, never a promised reunion.
 */
export declare function socialVenuePreference(state: WorldState, ownerId: string, at: number, fromId: string): SocialVenuePreference | undefined;
