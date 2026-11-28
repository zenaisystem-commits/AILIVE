export { route, travelMinutes } from './travel-routing.js';
import { Change, WorldState } from './types.js';
/** Starts a schedule from the current legal world time; no canonical seed changes. */
export declare function prepareScheduler(state: WorldState, seed?: number, needsVersion?: 1 | 2): Change;
/** Explicitly prepared headless research scenario: two or more NPCs want one scarce venue. */
export declare function prepareVenueScenario(state: WorldState, request: {
    at: number;
    startsAt: number;
    endsAt: number;
    venueId: string;
    npcIds: string[];
}): Change;
/** Exactly one persistent task. State mutation occurs only in the reducer after the host commits all changes. */
export declare function nextSchedulerChanges(state: WorldState): Change[];
