export { localPath } from './local-space-path.js';
export { directSight } from './local-space-geometry.js';
import type { Change } from './types.js';
import type { DomainStateV2, DomainSeedV3 } from './domain-v2.js';
import type { TilePoint } from './local-navigation.js';
export interface LocalAutonomyV1 {
    schemaVersion: 1 | 2 | 3;
    intervalMinutes: number;
    /** DEV68f3b2: explicit seed-bound task protection; absent in historical worlds. */
    taskContinuity?: 1;
    /** Explicit research-only cargo pilot; historical seeds omit this. */
    basketSupply?: 1;
    landmarks: {
        id: string;
        contextId: string;
        x: number;
        y: number;
        purpose: 'SOCIAL' | 'REST' | 'EXPLORE';
    }[];
}
export interface LocalSpaceConfigV1 {
    schemaVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    width: number;
    height: number;
    autonomy?: LocalAutonomyV1;
    perception?: {
        schemaVersion: 1;
        intervalMinutes: number;
        radiusTiles: number;
    };
    /** H2 additive, versioned resident-room permissions; absent in every historical seed. */
    privateRooms?: {
        personId: string;
        x: number;
        y: number;
        w: number;
        h: number;
        doorId: string;
    }[];
    /** H2b shared bathroom coordinates derived from the canonical house layout. */
    careBathroom?: {
        x: number;
        y: number;
        w: number;
        h: number;
        toilet: TilePoint;
        shower: TilePoint;
    };
    exits?: {
        contextId: string;
        x: number;
        y: number;
        doorId: string;
    }[];
    /** H4 Layout 2: versioned house profile (sanitary rooms, storages, navigation policy). Absent in all historic seeds. */
    houseProfile?: any;
    blocked: TilePoint[];
    zones: {
        contextId: string;
        x: number;
        y: number;
        w: number;
        h: number;
    }[];
    doors: {
        id: string;
        x: number;
        y: number;
        initiallyOpen: boolean;
    }[];
    spawns: {
        personId: string;
        contextId: string;
        x: number;
        y: number;
    }[];
}
export interface LocalGoal {
    x: number;
    y: number;
    blockedSteps: number;
}
export interface LocalPlace {
    contextId: string;
    tile: TilePoint | null;
    goal: LocalGoal | null;
}
/** Navigation V4: bounded, actor-owned evidence of failed destinations. A failed
 * target is temporarily avoided by autonomous planning; no action is faked. */
export interface NavigationFailure {
    target: TilePoint;
    reason: 'AGENT' | 'DOOR' | 'PRIVATE' | 'RESERVED' | 'GEOMETRY';
    at: number;
    expiresAt: number;
}
export interface PendingLocalExit {
    toContextId: string;
    requestedAt: number;
    waited: number;
    source: 'MANUAL' | 'SOCIAL';
    destinationId: string | null;
}
export type SeenPerson = {
    at: number;
    tile: TilePoint;
    contextId: string;
    evidenceEventId?: string;
};
/** Short-lived, fictional mood: not a diagnosis or a statement about actual people. */
export interface OwnMood {
    at: number | null;
    valence: number;
    activation: number;
    terms: {
        energy: number;
        stress: number;
        social: number;
        day: number;
        contact: number;
        momentum: number;
    };
    sourceEventIds: string[];
}
export type PlaceHint = {
    personId: string;
    lastSeenAt: number;
    contextId: string;
    tile: TilePoint;
    ageMinutes: number;
    confidence: number;
    status: 'CURRENTLY_VISIBLE' | 'RECENT_CLUE' | 'STALE_CLUE';
    source: 'DIRECT_SIGHT';
};
export type OwnSearch = {
    subjectId: string;
    clueAt: number;
    startedAt: number;
    destination: TilePoint;
    status: 'EN_ROUTE' | 'REACHED_CLUE' | 'BLOCKED' | 'CANCELLED';
};
export type OwnPerception = {
    lastAt: number | null;
    visibleIds: string[];
    lastSeen: Record<string, SeenPerson>;
    lastChoice: 'APPROACH' | 'IGNORE' | 'BUSY' | 'NONE' | 'NO_ROUTE' | null;
    lastTargetId: string | null;
    search?: OwnSearch | null;
};
export interface LocalSpaceStateV1 {
    schemaVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
    config: LocalSpaceConfigV1;
    doors: Record<string, boolean>;
    positions: Record<string, LocalPlace>;
    navigationFailures?: Record<string, NavigationFailure[]>;
    pending?: Record<string, PendingLocalExit | null>;
    perceptions?: Record<string, OwnPerception>;
    moods?: Record<string, OwnMood>;
    socialClaims?: Record<string, import('./domain-social-claims.js').OwnSocialClaims>;
    locationReports?: Record<string, import('./domain-location-reports.js').OwnLocationReports>;
    claimReactions?: Record<string, import('./domain-claim-reactions.js').OwnClaimReactions>;
}
export interface LocalExitTask {
    id: number;
    at: number;
    priority: 2;
    personId: string;
    kind: 'LOCAL_EXIT';
}
export type LocalAction = {
    type: 'MOVE_LOCAL';
    actorId: string;
    x: number;
    y: number;
} | {
    type: 'INTERRUPT_LOCAL';
    actorId: string;
    reason: 'FOOD' | 'CARE' | 'REST' | 'SOCIAL';
} | {
    type: 'USE_LOCAL_DOOR';
    actorId: string;
    doorId: string;
    open: boolean;
} | {
    type: 'SEEK_LAST_SEEN';
    actorId: string;
    subjectId: string;
};
export interface LocalStepTask {
    id: number;
    at: number;
    priority: 1;
    personId: string;
    kind: 'LOCAL_STEP';
}
export interface LocalPlanTask {
    id: number;
    at: number;
    priority: 4;
    personId: string;
    kind: 'LOCAL_PLAN';
}
export interface LocalSenseTask {
    id: number;
    at: number;
    priority: 3;
    personId: string;
    kind: 'LOCAL_SENSE';
}
export declare function validateLocalSpaceConfig(c: LocalSpaceConfigV1, seed: Pick<DomainSeedV3, 'people' | 'contexts'>): void;
export declare function initialLocalSpace(c: LocalSpaceConfigV1): LocalSpaceStateV1;
export declare function validateLocalSpace(s: DomainStateV2, configAlreadyValidated?: boolean): void;
export declare function prepareLocalAction(s: DomainStateV2, a: LocalAction): Change;
/** H4 navigation policy V1: every blocked step carries an explainable reason code. */
export interface BlockDiagnosis {
    reason: 'AGENT' | 'DOOR' | 'PRIVATE' | 'RESERVED' | 'GEOMETRY';
    blockedBy: string | null;
    at: TilePoint | null;
    resolution?: string;
}
export declare function nextLocalStep(s: DomainStateV2): Change;
export declare function applyLocalChange(s: DomainStateV2, type: string, p: Record<string, any>): void;
/** The pre-existing inter-context transition remains authoritative. This hook
 * removes an obsolete local goal when that world movement starts and places an
 * arrival at a valid, unoccupied, declared zone spawn. */
export declare function reconcileLocalTravel(before: DomainStateV2, s: DomainStateV2): void;
export declare function nextLocalPlan(s: DomainStateV2): Change;
/** Opt-in V4: an inter-place request becomes an actual on-map walk.
 * No synthetic exit, teleport or long-distance transit is generated. The
 * semantic context changes only as a tile of that region is entered. */
export declare function prepareSeamlessContextWalk(s: DomainStateV2, personId: string, toContextId: string): Change;
/** M2b-02B: one canonical gate for both operator travel and autonomous visits.
 * Existing V1/V2 worlds are intentionally excluded from this contract. */
export declare function prepareLocalExitRequest(s: DomainStateV2, personId: string, toContextId: string): Change;
export declare function queuePendingLocalExit(s: DomainStateV2, personId: string, toContextId: string, source: 'SOCIAL' | 'MANUAL', destinationId: string | null): void;
export declare function nextLocalExit(s: DomainStateV2): Change;
export declare function applyLocalExitChange(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function ownLocalPerception(s: DomainStateV2, personId: string): OwnPerception | null;
/** Actor-bound, uncertainty-preserving last-sighting read model. Nothing is
 * inferred from the target's current world position or from other observers. */
export declare function ownPlaceHints(s: DomainStateV2, personId: string): PlaceHint[];
export declare function ownLocalMood(s: DomainStateV2, personId: string): OwnMood | null;
/** The same replayed inputs always produce identical mood. Affective response
 * uses already persisted needs, verified contact outcomes, personal inertia and
 * a small seeded day-to-day baseline. It cannot read other agents' minds. */
export declare function evaluateLocalMood(s: DomainStateV2, personId: string, at: number): OwnMood;
/** A perception checkpoint may choose ONE short approach towards a presently
 * visible person. It never fabricates a dialogue, meeting or a social fact. */
export declare function nextLocalSense(s: DomainStateV2): Change;
export declare function applyLocalSenseChange(s: DomainStateV2, p: Record<string, any>, eventId?: string): void;
