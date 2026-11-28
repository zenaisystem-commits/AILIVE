import type { Change } from './types.js';
import type { DomainEventV2, DomainStateV2 } from './domain-v2.js';
import type { ReceivedClaim } from './domain-social-claims.js';
export interface ClaimReviewTask {
    id: number;
    at: number;
    priority: 3;
    personId: string;
    kind: 'SOCIAL_CLAIM_REVIEW';
}
export type ClaimReactionChoice = 'ASK_FOR_EVIDENCE' | 'VERIFY_LATER' | 'KEEP_PRIVATE';
export interface ClaimReactionReceipt {
    eventId: string;
    claimEventId: string;
    at: number;
    speakerId: string;
    subjectId: string;
    topic: string;
    choice: ClaimReactionChoice;
    /** A QUESTION was asked only when the people were actually able to speak. */
    questionAsked: boolean;
    reason: 'UNCERTAIN_AND_COPRESENT' | 'UNCERTAIN_BUT_SEPARATED' | 'CAUTIOUS_VERIFICATION' | 'LOW_CONFIDENCE' | 'POSITIVE_REPORT' | 'BUSY_OR_UNREACHABLE';
    sourceScore: number;
    sourceStance: string;
}
export interface ClaimQuestionReceipt {
    eventId: string;
    at: number;
    askedBy: string;
    claimEventId: string;
    subjectId: string;
    topic: string;
}
export interface OwnClaimReactions {
    reviewed: ClaimReactionReceipt[];
    questionsReceived: ClaimQuestionReceipt[];
}
export declare function pendingClaimReview(s: DomainStateV2, personId: string): ReceivedClaim | null;
export declare function scheduleClaimReview(s: DomainStateV2, personId: string): void;
export declare function nextClaimReview(s: DomainStateV2): Change;
export declare function applyClaimReview(s: DomainStateV2, e: DomainEventV2): void;
export declare function ownClaimReactions(s: DomainStateV2, personId: string): OwnClaimReactions | null;
export declare function validateClaimReactions(s: DomainStateV2): void;
