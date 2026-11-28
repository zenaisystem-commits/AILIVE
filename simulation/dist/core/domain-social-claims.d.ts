import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2 } from './domain-v2.js';
export declare const CLAIM_TOPICS: readonly ["BROKEN_PROMISE", "HIDDEN_RELATIONSHIP", "KIND_ACT", "UNFAIR_TREATMENT"];
export type ClaimTopic = typeof CLAIM_TOPICS[number];
export type SocialClaimAction = {
    type: 'TELL_CLAIM';
    actorId: string;
    recipientId: string;
    subjectId: string;
    topic: ClaimTopic;
    commitmentRef?: string;
} | {
    type: 'RELAY_CLAIM';
    actorId: string;
    recipientId: string;
    claimId: string;
};
export type ClaimStance = 'LEAN_BELIEVE' | 'UNDECIDED' | 'LEAN_DOUBT';
export interface ClaimAssessment {
    score: number;
    stance: ClaimStance;
    status: 'UNVERIFIED';
    terms: {
        sourceRelationship: number;
        subjectRelationship: number;
        sourceExperience: number;
        evidence: number;
        uncertainty: number;
        mood: number;
    };
    consideredResponse: 'ASK_FOR_EVIDENCE' | 'VERIFY_LATER' | 'KEEP_PRIVATE';
}
export interface ReceivedClaim {
    eventId: string;
    originEventId: string;
    sourceEventId: string | null;
    at: number;
    speakerId: string;
    subjectId: string;
    topic: ClaimTopic;
    /** Immediate sender + original source are not interchangeable. */
    chain: string[];
    assessment: ClaimAssessment;
    commitmentRef?: string;
}
export interface SpokenClaim {
    eventId: string;
    at: number;
    recipientId: string;
    subjectId: string;
    topic: ClaimTopic;
    originEventId: string;
    sourceEventId: string | null;
    commitmentRef?: string;
}
export interface OwnSocialClaims {
    received: ReceivedClaim[];
    spoken: SpokenClaim[];
}
/** Explicit scoring trace. Scores are *subjective likelihood*, never veracity. */
export declare function appraiseClaim(s: DomainStateV2, receiverId: string, speakerId: string, subjectId: string, topic: ClaimTopic, chainLength: number): ClaimAssessment;
export declare function prepareSocialClaimAction(s: DomainStateV2, a: SocialClaimAction): Change;
export declare function applySocialClaimChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function ownSocialClaims(s: DomainStateV2, ownerId: string): OwnSocialClaims | null;
/** Bounded validation of private receipts. Replay authorization recomputes the
 * full appraisal and the spatial condition for every new event. */
export declare function validateSocialClaims(s: DomainStateV2): void;
