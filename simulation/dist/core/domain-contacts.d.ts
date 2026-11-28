export { contactBusy } from './domain-contact-activity.js';
import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2, DomainPerson } from './domain-v2.js';
import type { MeetingPolicy, SocialMeetingV1, DirectedMeetingExperienceV1 } from './domain-meetings.js';
export interface DomainContactConfigV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    enabled: true;
    autoRespond: boolean;
    intervalMinutes: number;
    durationMinutes: number;
    responseWindowMinutes: number;
    cooldownMinutes: number;
    needThreshold: number;
    minInviteScore: number;
    minAcceptScore: number;
    maxRecords: number;
}
/** Opt-in relationship V2. These are bounded, owner-specific interpretations of
 * direct contact outcomes, NOT facts about the other character's inner state. */
export interface DomainContactConfigV2 extends Omit<DomainContactConfigV1, 'ruleVersion'> {
    ruleVersion: 2;
    relationship: {
        schemaVersion: 1;
        familiarityDecayDays: number;
        inclinationDecayDays: number;
        expectationDecayDays: number;
    };
}
/** Rule V3 separates fading contact opportunity from deliberate withdrawal. */
export interface DomainContactConfigV3 extends Omit<DomainContactConfigV2, 'ruleVersion'> {
    ruleVersion: 3;
}
/** Rule V4 is opt-in: a broken, directly witnessed promise can inform social
 * boundaries. Meeting again never resets the separate reliability history. */
export interface DomainContactConfigV4 extends Omit<DomainContactConfigV3, 'ruleVersion'> {
    ruleVersion: 4;
}
/** V5: optional attention allocation across multiple eligible partners. No fixed friendship quotas. */
export interface DomainContactConfigV5 extends Omit<DomainContactConfigV4, 'ruleVersion'> {
    ruleVersion: 5;
    attention: {
        schemaVersion: 1;
        windowMinutes: number;
        balanceWeight: number;
    };
}
export interface DomainContactConfigV6 extends Omit<DomainContactConfigV5, 'ruleVersion'> {
    ruleVersion: 6;
}
export interface DomainContactConfigV7 extends Omit<DomainContactConfigV6, 'ruleVersion'> {
    ruleVersion: 7;
    meetingPolicy: MeetingPolicy;
}
export type DomainContactConfig = DomainContactConfigV1 | DomainContactConfigV2 | DomainContactConfigV3 | DomainContactConfigV4 | DomainContactConfigV5 | DomainContactConfigV6 | DomainContactConfigV7;
export interface DirectedReliabilityV1 {
    ownerId: string;
    partnerId: string;
    confidence: number;
    fulfilled: number;
    broken: number;
    lastOutcome: 'FULFILLED' | 'MISSED' | 'CANCELLED';
    at: number;
    sourceEventId: string;
    lastBrokenEventId: string | null;
    lastBrokenOutcome: 'MISSED' | 'CANCELLED' | null;
}
export interface ContactBoundaryV1 {
    ownerId: string;
    partnerId: string;
    stance: 'WITHDRAWN' | 'OPEN';
    at: number;
    sourceEventId: string;
    decisionEventId: string;
    reason: 'REJECTION' | 'RECONNECTION' | 'BROKEN_PROMISE' | 'UNFULFILLED_MEETINGS';
}
export interface ContactBoundaryDecisionV1 {
    actorId: string;
    partnerId: string;
    at: number;
    choice: 'WITHDRAW' | 'REACH_OUT' | 'WAIT';
    options: {
        withdraw: number;
        reachOut: number;
        wait: number;
    };
    sourceEventId: string | null;
    lastOutcome: ContactStatus | 'MISSED' | 'CANCELLED' | null;
    stance: 'OPEN' | 'WITHDRAWN';
}
export interface DirectedRelationshipV1 {
    ownerId: string;
    partnerId: string;
    familiarity: number;
    inclination: number;
    expectation: number;
    encounters: number;
    lastContactAt: number;
    lastPositiveAt: number | null;
    updatedAt: number;
    sourceEventId: string;
}
export type ContactStatus = 'INVITED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'COMPLETED' | 'INTERRUPTED';
export interface DomainContactRecordV1 {
    id: string;
    initiatorId: string;
    recipientId: string;
    contextId: string;
    status: ContactStatus;
    invitedAt: number;
    repliedAt: number | null;
    endedAt: number | null;
    invitationEventId: string;
    responseEventId: string | null;
    terminalEventId: string | null;
    /** Rule V3 only; explicit cautious reconnection, not ordinary contact. */
    purpose?: 'RECONNECT';
}
export interface DomainContactStateV1 {
    schemaVersion: 1;
    config: DomainContactConfigV1;
    records: Record<string, DomainContactRecordV1>;
}
export interface DomainContactStateV2 {
    schemaVersion: 2;
    config: DomainContactConfigV2;
    records: Record<string, DomainContactRecordV1>;
    relationships: Record<string, Record<string, DirectedRelationshipV1>>;
}
export interface DomainContactStateV3 {
    schemaVersion: 3;
    config: DomainContactConfigV3;
    records: Record<string, DomainContactRecordV1>;
    relationships: Record<string, Record<string, DirectedRelationshipV1>>;
    boundaries: Record<string, Record<string, ContactBoundaryV1>>;
    archived?: {
        count: number;
        ids: string[];
    };
}
export interface DomainContactStateV4 {
    schemaVersion: 4;
    config: DomainContactConfigV4;
    records: Record<string, DomainContactRecordV1>;
    relationships: Record<string, Record<string, DirectedRelationshipV1>>;
    boundaries: Record<string, Record<string, ContactBoundaryV1>>;
    reliability: Record<string, Record<string, DirectedReliabilityV1>>;
}
export interface DomainContactStateV5 extends Omit<DomainContactStateV4, 'schemaVersion' | 'config'> {
    schemaVersion: 5;
    config: DomainContactConfigV5;
}
export interface DomainContactStateV6 extends Omit<DomainContactStateV5, 'schemaVersion' | 'config'> {
    schemaVersion: 6;
    config: DomainContactConfigV6;
    /** Bilateral, owner-only interests learned from actual completed contacts. */
    knownPartnerInterests: Record<string, Record<string, string[]>>;
}
export interface DomainContactStateV7 extends Omit<DomainContactStateV6, 'schemaVersion' | 'config'> {
    schemaVersion: 7;
    config: DomainContactConfigV7;
    meetings: Record<string, SocialMeetingV1>;
    relationshipEvidence: Record<string, Record<string, DirectedMeetingExperienceV1>>;
}
export type DomainContactState = DomainContactStateV1 | DomainContactStateV2 | DomainContactStateV3 | DomainContactStateV4 | DomainContactStateV5 | DomainContactStateV6 | DomainContactStateV7;
export interface ContactAttentionOptionV1 {
    partnerId: string;
    purpose: 'ORDINARY' | 'RECONNECT';
    eligible: boolean;
    exclusion: 'BUSY' | 'COOLDOWN' | 'WITHDRAWN' | 'BELOW_THRESHOLD' | null;
    baseScore: number | null;
    recentMinutes: number;
    attentionCost: number;
    finalScore: number | null;
    supportingEventIds: string[];
}
export interface ContactAttentionTraceV1 {
    actorId: string;
    at: number;
    chosenPartnerId: string | null;
    chosenPurpose: 'ORDINARY' | 'RECONNECT' | null;
    windowMinutes: number;
    balanceWeight: number;
    totalRecentMinutes: number;
    options: ContactAttentionOptionV1[];
}
export type DomainContactAction = {
    type: 'INVITE_CONTACT';
    actorId: string;
    contactId: string;
    recipientId: string;
} | {
    type: 'RESPOND_CONTACT';
    actorId: string;
    contactId: string;
    response: 'ACCEPTED' | 'DECLINED';
} | {
    type: 'DECIDE_CONTACT';
    actorId: string;
    contactId: string;
} | {
    type: 'RECONNECT_CONTACT';
    actorId: string;
    contactId: string;
    recipientId: string;
} | {
    type: 'ASSESS_CONTACT_BOUNDARY';
    actorId: string;
    partnerId: string;
} | {
    type: 'ARCHIVE_CONTACTS';
    actorId: 'world';
};
export interface ContactEvaluationV1 {
    actorId: string;
    partnerId: string;
    at: number;
    score: number;
    threshold: number;
    components: {
        base: number;
        interest: number;
        personality: number;
        need: number;
        history: number;
        relationship?: number;
        reliability?: number;
        meetingExperience?: number;
    };
    evidence: {
        contactId: string;
        eventId: string;
        memoryEventId: string;
        status: 'COMPLETED' | 'DECLINED' | 'INTERRUPTED';
        contribution: number;
    }[];
    /** Present only in relationship V2. Private, derived from first-hand events. */
    relationship?: DirectedRelationshipV1 | null;
    choice: 'ACCEPTED' | 'DECLINED';
}
export declare function validateContactConfig(c: unknown, people: DomainPerson[]): asserts c is DomainContactConfig;
export declare function initialContacts(c: DomainContactConfig): DomainContactState;
/** Must be called only through a bound NPC port, never a public world projection. */
export declare function ownRelationship(s: DomainStateV2, ownerId: string, partnerId: string): DirectedRelationshipV1 | null;
export declare function ownRelationships(s: DomainStateV2, ownerId: string): DirectedRelationshipV1[];
/** Deliberate boundaries belong to the owner; silence is NOT an event or a break. */
export declare function ownContactBoundary(s: DomainStateV2, ownerId: string, partnerId: string): ContactBoundaryV1 | null;
/** Directly affected requester only. This is a bounded subjective summary
 * of verified fulfilled/missed promises, not public reputation or forgiveness. */
/** V6 only: owner-scoped interests learned from completed bilateral meetings. */
export declare function ownKnownPartnerInterests(s: DomainStateV2, ownerId: string, partnerId?: string): string[] | Record<string, string[]> | null;
export declare function ownCommitmentReliability(s: DomainStateV2, ownerId: string, partnerId: string): DirectedReliabilityV1 | null;
/** Called only following a verified social event in the same SQLite transaction.
 * The requester has firsthand standing; unrelated NPCs receive no signal. */
export declare function applyContactCommitmentEvidence(s: DomainStateV2, e: DomainEventV2): void;
/** Private, deterministic competing options. Never uses a global reputation,
 * the partner's private traits, or an arbitrary affinity cutoff. */
export declare function evaluateContactBoundary(s: DomainStateV2, actorId: string, partnerId: string): ContactBoundaryDecisionV1;
/** At the actor's contact decision tick: either record a meaningful withdrawal
 * or attempt a consent-based reconnection; no hidden relationship reset. */
export declare function nextContactBoundaryChoice(s: DomainStateV2, actorId: string, contactId: string): Change | null;
/** Private first-hand evidence only, drawn from canonical bilateral events. */
export declare function evaluateContact(s: DomainStateV2, actorId: string, partnerId: string, mode?: 'INVITE' | 'REPLY'): ContactEvaluationV1;
export declare function ownContactHistory(s: DomainStateV2, actorId: string): DomainContactRecordV1[];
export declare function ownContactRelations(s: DomainStateV2, actorId: string): ContactEvaluationV1[];
/** V5 audit of competing contact opportunities. Attention is a soft opportunity
 * cost from the actor's own completed bilateral meetings, not a quota, reputation,
 * or a new invisible state mutation. The scheduler uses this exact ranking. */
export declare function evaluateContactAttention(s: DomainStateV2, actorId: string): ContactAttentionTraceV1;
export declare function nextContactInvitation(s: DomainStateV2, actorId: string, contactId: string): Change | null;
export declare function prepareContactAction(s: DomainStateV2, a: DomainContactAction): Change;
export declare function nextContactClosing(s: DomainStateV2, contactId: string, kind: 'CONTACT_FINISH' | 'CONTACT_EXPIRE'): Change | null;
export declare function applyContactChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function validateContactState(s: DomainStateV2, configurationAlreadyChecked?: boolean): void;
