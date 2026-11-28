import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2 } from './domain-v2.js';
import type { TilePoint } from './local-navigation.js';
export type LocationReportAction = {
    type: 'TELL_LOCATION_REPORT';
    actorId: string;
    recipientId: string;
    subjectId: string;
    contextId: string;
    x: number;
    y: number;
    seenAt: number;
} | {
    type: 'RELAY_LOCATION_REPORT';
    actorId: string;
    recipientId: string;
    reportId: string;
} | {
    type: 'CHECK_LOCATION_REPORT';
    actorId: string;
    reportId: string;
};
export type LocationReportBasis = 'DIRECT_SIGHT' | 'UNSUPPORTED_ASSERTION';
export type LocationCheckResult = 'CORROBORATED' | 'CONTRADICTED' | 'UNRESOLVED';
export interface ReceivedLocationReport {
    eventId: string;
    originEventId: string;
    sourceEventId: string | null;
    at: number;
    speakerId: string;
    subjectId: string;
    contextId: string;
    tile: TilePoint;
    seenAt: number;
    /** Provenance is first-person to original speaker only, NOT proof for listener. */
    originBasis: LocationReportBasis;
    originSightEventId: string | null;
    chain: string[];
    status: 'UNVERIFIED';
}
export interface SentLocationReport {
    eventId: string;
    at: number;
    recipientId: string;
    originEventId: string;
    subjectId: string;
}
export interface LocationReportCheck {
    eventId: string;
    reportId: string;
    at: number;
    result: LocationCheckResult;
    /** Only an OWN first-hand perception event is admissible evidence. */
    ownSightEventId: string | null;
}
export interface OwnLocationReports {
    received: ReceivedLocationReport[];
    sent: SentLocationReport[];
    checks: LocationReportCheck[];
}
export declare function prepareLocationReportAction(s: DomainStateV2, a: LocationReportAction): Change;
export declare function applyLocationReportChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function ownLocationReports(s: DomainStateV2, ownerId: string): OwnLocationReports | null;
export declare function validateLocationReports(s: DomainStateV2): void;
