import type { FounderAuthorityState, FounderMandateAction } from '../core/domain-founder-authority.js';
import type { LocalAction, ownLocalPerception, ownLocalMood, ownPlaceHints } from '../core/domain-local-space.js';
import type { SocialClaimAction, ownSocialClaims } from '../core/domain-social-claims.js';
import type { LocationReportAction, ownLocationReports } from '../core/domain-location-reports.js';
import type { ownClaimReactions } from '../core/domain-claim-reactions.js';
import type { ContextAction, DomainSeedV3 } from '../core/domain-v2.js';
import type { PortablePersonalityProfile } from '../core/portable-personality.js';
import type { domainSnapshot, domainEventFeed, domainCharacter } from '../read-models/domain-public.js';
import type { AdvanceRequestV1, PublicReadOptionsV1 } from './contracts.js';
import type { ExecuteActionV1, availableRegisteredActions, actionStateFor } from '../core/capabilities.js';
import type { MemoryAction, DomainRecallOptions, recallDomainMemory, domainBeliefsFor, ownDomainClaimsFor, ownDomainDevelopment } from '../core/domain-memory.js';
import type { evaluateDomainDecision, whyNotDomainDecision } from '../core/domain-decision.js';
import type { planDomainGoals } from '../core/domain-planning.js';
import type { SocialCommitmentAction, ownSocialCommitments, ownSocialExpectations, evaluateSocialResponse, ownSocialDecision } from '../core/domain-commitments.js';
import type { evaluateSocialVisit, ownSocialVisitDecision, evaluateWorkChoice } from '../core/domain-visits.js';
import type { evaluateWorldInteractions, ownWorldInteraction } from '../core/domain-world-interactions.js';
import type { MeetingAction, ownMeetingPlans, evaluateMeeting } from '../core/domain-meetings.js';
import type { DomainContactAction, ownContactHistory, ownContactRelations, ownRelationship, ownRelationships, evaluateContact, ownContactBoundary, evaluateContactBoundary, ownCommitmentReliability, evaluateContactAttention, ownKnownPartnerInterests } from '../core/domain-contacts.js';
export interface CreateDomainWorldOptionsV2 {
    enableScheduler?: boolean;
    schedulerSeed?: number;
}
export interface DomainActorPortV2 {
    submit(command: {
        idempotencyKey: string;
        action: FounderMandateAction | LocationReportAction | SocialClaimAction | LocalAction | ContextAction | ExecuteActionV1 | MemoryAction | SocialCommitmentAction | DomainContactAction | MeetingAction;
        expectedVersion?: number;
    }): unknown;
    availableActions(options?: {
        targetId?: string;
    }): ReturnType<typeof availableRegisteredActions>;
    actionState(options?: {
        targetId?: string;
    }): ReturnType<typeof actionStateFor>;
    personality(): PortablePersonalityProfile;
    recall(filter?: DomainRecallOptions): ReturnType<typeof recallDomainMemory>;
    beliefs(): ReturnType<typeof domainBeliefsFor>;
    /** Opt-in, actor-only evidence checked hypotheses; no world mutations. */
    claims(): ReturnType<typeof ownDomainClaimsFor>;
    consolidate(request: {
        idempotencyKey: string;
        expectedVersion?: number;
    }): unknown;
    /** Private, read-only, deterministic recommendation for valid registered actions. */
    decide(options?: {
        targetId?: string;
    }): ReturnType<typeof evaluateDomainDecision>;
    traceDecision(options?: {
        targetId?: string;
    }): ReturnType<typeof evaluateDomainDecision>;
    whyNot(actionId: string, options?: {
        targetId?: string;
    }): ReturnType<typeof whyNotDomainDecision>;
    /** Private, read-only goal plan; execution requires an explicitly enabled scheduler. */
    planGoals(options?: {
        targetId?: string;
    }): ReturnType<typeof planDomainGoals>;
    /** Only the bound NPC's own bilateral agreements; never a public read. */
    commitments(): ReturnType<typeof ownSocialCommitments>;
    socialExpectations(): ReturnType<typeof ownSocialExpectations>;
    /** Rule V2: first-hand private evidence supporting an explicit NPC reply. */
    evaluateCommitmentResponse(commitmentId: string): ReturnType<typeof evaluateSocialResponse>;
    socialDecisionTrace(commitmentId: string): ReturnType<typeof ownSocialDecision>;
    contactHistory(): ReturnType<typeof ownContactHistory>;
    /** M3b: only this NPC's direct-sight observations, never an omniscient world lookup. */
    localPerception(): ReturnType<typeof ownLocalPerception>;
    /** M3c: own dynamic mood, derived only from journal-backed inputs. */
    localMood(): ReturnType<typeof ownLocalMood>;
    /** M3d: private, relationship-weighted claims and evidence chain. */
    socialClaims(): ReturnType<typeof ownSocialClaims>;
    /** M3d-03A: actual private reactions to personally received claims. */
    claimReactions(): ReturnType<typeof ownClaimReactions>;
    /** M3d-02: actor-only time-scoped claims and independent evidence checks. */
    locationReports(): ReturnType<typeof ownLocationReports>;
    /** M3c: stale, uncertain clues; not actual target locations. */
    placeHints(): ReturnType<typeof ownPlaceHints>;
    /** Private, bounded journal receipts for this observer; no public feed. */
    perceptionHistory(options?: {
        limit?: number;
    }): {
        eventId: string;
        at: number;
        choice: string;
        visiblePersonIds: string[];
        approachPersonId: string | null;
        source: string;
    }[];
    /** V7 private, owner-scoped scheduled encounter intentions (not actual contacts). */
    meetingPlans(): ReturnType<typeof ownMeetingPlans>;
    evaluateMeeting(partnerId: string, venueContextId: string, startsAt: number): ReturnType<typeof evaluateMeeting>;
    /** Only this NPC's own venue options and private remembered sources. */
    visitPlan(): ReturnType<typeof evaluateSocialVisit>;
    lastVisitDecision(): ReturnType<typeof ownSocialVisitDecision>;
    /** V4: actor-scoped pure work choice; canonical events enforce the actual action. */
    workPlan(): ReturnType<typeof evaluateWorkChoice>;
    /** Private, actor-scoped environmental offers, backed by registered actions. */
    worldObjectOptions(): ReturnType<typeof evaluateWorldInteractions>;
    lastWorldInteraction(): ReturnType<typeof ownWorldInteraction>;
    contactRelations(): ReturnType<typeof ownContactRelations>;
    /** V5: private, read-only and replay-identical attention allocation trace. */
    contactAttention(): ReturnType<typeof evaluateContactAttention>;
    /** Owner-scoped durable directed relationship (contact rule V2 only). */
    relationshipTo(partnerId: string): ReturnType<typeof ownRelationship>;
    relationships(): ReturnType<typeof ownRelationships>;
    evaluateContact(partnerId: string): ReturnType<typeof evaluateContact>;
    /** Rule V3: private deliberate withdrawal vs passive drift. */
    contactBoundary(partnerId: string): ReturnType<typeof ownContactBoundary>;
    evaluateContactBoundary(partnerId: string): ReturnType<typeof evaluateContactBoundary>;
    /** Rule V4: owner-only observed reliability; unaffected by reconnection. */
    commitmentReliability(partnerId: string): ReturnType<typeof ownCommitmentReliability>;
    /** Rule V6: owner-scoped partner interests disclosed in completed meetings. */
    knownInterests(partnerId?: string): ReturnType<typeof ownKnownPartnerInterests>;
    development(): ReturnType<typeof ownDomainDevelopment>;
}
export interface DomainWorldPortV2 {
    founderAuthorityState(): FounderAuthorityState | null;
    snapshot(options?: PublicReadOptionsV1): ReturnType<typeof domainSnapshot>;
    events(options?: PublicReadOptionsV1): ReturnType<typeof domainEventFeed>;
    character(id: string): ReturnType<typeof domainCharacter>;
    npc(personId: string): DomainActorPortV2;
    advance(request: AdvanceRequestV1): {
        receipt: unknown;
        snapshot: ReturnType<typeof domainSnapshot>;
    };
    /** There is no fictional PLAYER or automatic real-principal write access. */
    player(credential: unknown): never;
    verify(): unknown;
}
export type { DomainSeedV3 };
