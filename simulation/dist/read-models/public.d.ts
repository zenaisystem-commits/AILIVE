import type { WorldState, DomainEvent } from '../core/types.js';
import { OperationalGoal } from '../core/goals.js';
type PublicActivityV1 = 'HOME' | 'REST' | 'WORK' | 'LEISURE' | 'WAIT' | 'TRAVEL';
/** Public contracts are explicit allowlists. Never spread a domain object here. */
export interface CharacterPublicStatusV1 {
    model: 'CharacterPublicStatus';
    schemaVersion: 1;
    id: string;
    name: string;
    kind: 'NPC' | 'PLAYER';
    occupation: string;
    activity: PublicActivityV1 | null;
    placeId: string | null;
    transit: null | {
        fromPlaceId: string;
        toPlaceId: string;
        departAt: number;
        arriveAt: number;
        routePlaceIds: string[];
    };
    operationalGoal: PublicGoalV1 | null;
    recentGoals: PublicGoalV1[];
}
export interface PublicGoalV1 {
    id: string;
    jobId: string;
    label: string;
    status: OperationalGoal['status'];
    jobStatus: OperationalGoal['job']['status'];
    placeId: string;
    openedAt: number;
    expiresAt: number;
    completedMinutes: number;
    requiredMinutes: number;
    startedAt: number | null;
    finishAt: number | null;
    lastReason: string | null;
}
export interface PublicEventV1 {
    id: string;
    sequence: number;
    at: number;
    type: string;
    personId: string;
    placeId: string;
    goalId?: string;
    jobId?: string;
    label?: string;
    reason?: string;
}
export interface EventFeedV1 {
    model: 'EventFeed';
    schemaVersion: 1;
    worldId: string;
    throughVersion: number;
    nextCursor: number;
    hasMore: boolean;
    items: PublicEventV1[];
}
export interface WorldSnapshotV1 {
    model: 'WorldSnapshot';
    schemaVersion: 1;
    worldId: string;
    worldVersion: number;
    simMinute: number;
    initialMinute: number;
    elapsedMinutes: number;
    capabilities: {
        goalsJobs: boolean;
    };
    residents: CharacterPublicStatusV1[];
    places: {
        id: string;
        name: string;
        connectedPlaceIds: string[];
    }[];
    feed: EventFeedV1;
    stats: {
        processedTasks: number;
        publicEvents: number;
    };
}
export declare function characterPublicStatusV1(state: WorldState, id: string): CharacterPublicStatusV1;
export declare function eventFeedV1(state: WorldState, events: DomainEvent[], { after, limit }?: {
    after?: number;
    limit?: number;
}): EventFeedV1;
export declare function worldSnapshotV1(state: WorldState, events: DomainEvent[], initialMinute: number): WorldSnapshotV1;
export {};
