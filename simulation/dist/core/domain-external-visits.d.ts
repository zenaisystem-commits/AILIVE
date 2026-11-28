import type { TilePoint } from './local-navigation.js';
import type { Change } from './types.js';
import type { DomainStateV2 } from './domain-v2.js';
export declare const EXTERNAL_CONTACTS: readonly {
    id: string;
    name: string;
    knownBy: string;
    availableFrom: number;
    availableUntil: number;
}[];
export type ExternalVisitStatus = 'INVITED' | 'ACCEPTED' | 'DECLINED' | 'WALKING_IN' | 'WAITING' | 'MET' | 'WALKING_OUT' | 'LEFT';
export type GuestAnswer = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export interface ExternalVisit {
    id: string;
    contactId: string;
    name: string;
    inviterId: string;
    status: ExternalVisitStatus;
    invitedAt: number;
    arrivesAt: number;
    tile: TilePoint | null;
    metAt: number | null;
    leftAt: number | null;
    /** Absent in legacy V1 journal events, whose automatic travel is preserved. */
    answer?: GuestAnswer;
    answeredAt?: number | null;
    answerReason?: string | null;
    /** First-hand encounters by other residents, written ONLY after spatial proof. */
    peerMeetings?: Record<string, number>;
}
export interface ExternalVisitLedger {
    schemaVersion: 1;
    visits: ExternalVisit[];
}
export type ExternalVisitAction = {
    type: 'EXTERNAL_VISIT_INVITE';
    actorId: string;
    contactId: string;
} | {
    type: 'EXTERNAL_VISIT_PROGRESS';
    actorId: 'world';
} | {
    type: 'EXTERNAL_VISIT_MEET';
    actorId: string;
    visitId: string;
};
export declare const VISITOR_ENTRY_TILE: Readonly<{
    x: number;
    y: number;
}>;
export declare const VISITOR_MEETING_TILE: Readonly<{
    x: number;
    y: number;
}>;
export declare const EXTERNAL_VISIT_WAIT_MINUTES = 90;
export declare const LEGACY_VISIT_STAY_MINUTES = 15;
export declare const EXTERNAL_VISIT_STAY_MINUTES = 60;
export declare const visitorIsActive: (v: ExternalVisit) => boolean;
/** `legacyInvite` is used ONLY when replaying historic InvitedV1 receipts. */
export declare function prepareExternalVisit(s: DomainStateV2, a: ExternalVisitAction, legacyInvite?: boolean): Change;
export declare function visitStayDue(s: DomainStateV2, v: ExternalVisit): boolean;
export declare function externalVisitDue(s: DomainStateV2): boolean;
export declare function applyExternalVisit(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateExternalVisits(s: DomainStateV2): void;
