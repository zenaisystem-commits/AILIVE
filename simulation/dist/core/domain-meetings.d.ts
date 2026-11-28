import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2, MeetingExpiryTask } from './domain-v2.js';
import type { DomainContactStateV7 } from './domain-contacts.js';
import type { DomainContactAction } from './domain-contacts.js';
export interface MeetingPolicyV1 {
    schemaVersion: 1;
    minLeadMinutes: number;
    maxLeadMinutes: number;
    durationMinutes: number;
    responseWindowMinutes: number;
    maxRecords: number;
    maxOpenPerNpc: number;
    minPartnerScore: number;
}
export interface MeetingPolicyV2 extends Omit<MeetingPolicyV1, 'schemaVersion'> {
    schemaVersion: 2;
}
/** V3 preserves V2 travel and opts into evidence-backed directed appraisal. */
export interface MeetingPolicyV3 extends Omit<MeetingPolicyV1, 'schemaVersion'> {
    schemaVersion: 3;
}
/** Opt-in long-run policy: quotas count active plans; terminal history is retained. */
export interface MeetingPolicyV4 extends Omit<MeetingPolicyV1, 'schemaVersion'> {
    schemaVersion: 4;
}
export type MeetingPolicy = MeetingPolicyV1 | MeetingPolicyV2 | MeetingPolicyV3 | MeetingPolicyV4;
export type MeetingExperienceOutcome = 'COMPLETED' | 'MISSED' | 'CANCELLED' | 'DECLINED' | 'RECONNECTED';
export type MeetingEvidenceBasis = 'VERIFIED_CONTACT' | 'SELF_AT_VENUE_PARTNER_ABSENT_AT_DEADLINE' | 'SELF_AT_VENUE_NO_CONTACT' | 'DIRECT_CANCELLATION' | 'DIRECT_DECLINE' | 'VERIFIED_RECONNECTION';
/** Persistent owner-only appraisal; aggregate counters retain history even when memories expire. */
export interface DirectedMeetingExperienceV1 {
    ownerId: string;
    partnerId: string;
    trust: number;
    disposition: number;
    completed: number;
    unfulfilled: number;
    cancellations: number;
    declines: number;
    reconnections: number;
    lastOutcome: MeetingExperienceOutcome;
    lastBasis: MeetingEvidenceBasis;
    at: number;
    sourceEventId: string;
    sourceId: string;
}
export type MeetingStatusV1 = 'PROPOSED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED' | 'COMPLETED' | 'MISSED';
export interface SocialMeetingV1 {
    id: string;
    initiatorId: string;
    recipientId: string;
    venueContextId: string;
    proposedAt: number;
    startsAt: number;
    endsAt: number;
    status: MeetingStatusV1;
    responseAt: number | null;
    terminalAt: number | null;
    proposalEventId: string;
    responseEventId: string | null;
    terminalEventId: string | null;
    completedContactId: string | null;
    attendance: Record<string, {
        at: number;
        sourceEventId: string;
    }>;
    cancelledBy?: string;
}
export type MeetingAction = {
    type: 'PROPOSE_MEETING';
    actorId: string;
    meetingId: string;
    recipientId: string;
    venueContextId: string;
    startsAt: number;
} | {
    type: 'RESPOND_MEETING';
    actorId: string;
    meetingId: string;
    response: 'ACCEPTED' | 'DECLINED';
} | {
    type: 'CANCEL_MEETING';
    actorId: string;
    meetingId: string;
};
export interface MeetingEvaluationV1 {
    actorId: string;
    partnerId: string;
    venueContextId: string;
    startsAt: number;
    eligible: boolean;
    reason: string | null;
    score: number | null;
    knownSharedInterests: string[];
    sourceEventIds: string[];
    ownTravelMinutes: number | null;
}
export declare function validateMeetingPolicy(v: unknown): asserts v is MeetingPolicy;
/** Own-only decision trace: never consult a partner's private schedule, needs or interests. */
export declare function evaluateMeeting(s: DomainStateV2, actorId: string, partnerId: string, venueContextId: string, startsAt: number, ignoreOwnProposalId?: string | null): MeetingEvaluationV1;
/** This return value is private to the bound owner. Never put it in public snapshots. */
export declare function ownMeetingExperience(s: DomainStateV2, ownerId: string, partnerId: string): DirectedMeetingExperienceV1 | null;
/** Verified consent-based reconciliation, independent of meeting scheduling.
 * Only owners with prior meeting evidence gain an incremental repair. */
export declare function applyMeetingReconnection(s: DomainStateV2, e: DomainEventV2, contact: {
    id: string;
    initiatorId: string;
    recipientId: string;
    purpose?: string;
}): void;
export declare function ownMeetingPlans(s: DomainStateV2, actorId: string): SocialMeetingV1[];
export declare function prepareMeetingAction(s: DomainStateV2, a: MeetingAction): Change;
/** V7-only contact-seek branch. Candidates use own first-hand evidence, public venues,
 * bounded future time slots and stable lexical tie-breaks. Never reads a partner's
 * schedule or creates an unbounded periodic meeting timer. */
export declare function nextAutonomousMeeting(s: DomainStateV2, actorId: string, meetingId: string): Change | null;
export declare function nextMeetingExpiry(s: DomainStateV2, t: MeetingExpiryTask): Change;
/** A meeting succeeds only with an independently completed, consensual contact,
 * wholly inside the agreed window and the agreed physical venue. No inferred presence. */
export declare function nextMeetingCheck(s: DomainStateV2, t: {
    id: number;
    at: number;
    personId: string;
    meetingId: string;
}): Change;
/** Scheduled contacts get priority over random new acquaintances, but retain the
 * ordinary invitation, individual consent, availability and cooldown checks. */
export declare function nextScheduledMeetingInvitation(s: DomainStateV2, actorId: string, contactId: string, prepareContactAction: (s: DomainStateV2, a: DomainContactAction) => Change): Change | null;
export declare function applyMeetingChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function validateMeetingState(s: DomainStateV2, l: DomainContactStateV7): void;
