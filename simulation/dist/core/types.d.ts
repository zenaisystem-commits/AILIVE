import type { CharacterFoundation, CharacterState } from './personality.js';
import type { AppraisalState } from './appraisal.js';
import type { LearningState } from './learning.js';
import type { IntelligenceState } from './intelligence-types.js';
import type { GoalsJobsState } from './goals.js';
export type PersonId = string;
export type Origin = 'npc' | 'player' | 'delegated' | 'routine' | 'system';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED_UNANSWERED' | 'UNPLAYED';
export type RelationType = 'FRIENDSHIP' | 'PARTNERSHIP';
export type RoutineCategory = 'work_shift';
export interface Person {
    id: PersonId;
    name: string;
    kind: 'NPC' | 'PLAYER';
    job: string;
    homeId: string;
    workId: string;
    goals: string[];
    tension: string;
    detail: 'FOCUS' | 'PLAYER';
}
export interface Location {
    id: string;
    name: string;
    connections: string[];
}
export interface Group {
    id: string;
    name: string;
    members: PersonId[];
}
export interface Relationship {
    fromId: PersonId;
    toId: PersonId;
    familiarity: number;
    sympathy: number;
    trust: number;
}
export interface Claim {
    id: string;
    holderId: PersonId;
    text: string;
    sourceId: string;
    visibility: 'PRIVATE' | 'PUBLIC';
}
export interface Source {
    id: string;
    kind: 'INITIAL_CONFIRMED';
    description: string;
}
export interface Obligation {
    id: string;
    ownerId: PersonId;
    kind: 'SHIFT' | 'SOCIAL';
    locationId: string;
    startsAt: number;
    endsAt: number;
    status: 'CONFIRMED' | 'COMPLETED' | 'MISSED' | 'UNPLAYED';
    origin: 'SEED' | 'COMMITMENT';
}
export interface Invitation {
    id: string;
    senderId: PersonId;
    recipientId: PersonId;
    locationId: string;
    meetingAt: number;
    expiresAt: number;
    status: InvitationStatus;
    text: string;
}
export interface Mandate {
    id: string;
    actorId: PersonId;
    scopeKey: string;
    expiresAt: number;
    used: number;
    maxUses: 1;
    revoked: boolean;
}
export interface Seed {
    characters?: CharacterFoundation;
    portablePersonalities?: import('./portable-personality.js').PortablePersonalityFoundation;
    portableMemory?: import('./portable-memory.js').PortableMemoryConfig;
    portablePlaceTags?: Record<string, string[]>;
    portableVenues?: import('./venue-capabilities.js').VenueDefinitionV1[];
    schemaVersion: 1 | 2;
    rulesetVersion: 1;
    worldId: string;
    confirmedByUser: true;
    simMinute: number;
    protagonistId: PersonId;
    forbiddenPlayerHistory: string[];
    people: Person[];
    locations: Location[];
    groups: Group[];
    relationships: Relationship[];
    sources: Source[];
    claims: Claim[];
    obligations: Obligation[];
}
export type AgentActivity = 'HOME' | 'REST' | 'WORK' | 'LEISURE' | 'WAIT' | 'TRAVEL' | 'SLEEP' | 'EAT' | 'EXERCISE' | 'ENTERTAINMENT' | 'PROJECT';
export interface AgentRuntime {
    personId: PersonId;
    locationId: string;
    activity: AgentActivity;
    transit: null | {
        fromId: string;
        toId: string;
        departAt: number;
        arriveAt: number;
        route: string[];
    };
    duty: null | {
        obligationId: string;
        startsAt: number;
        endsAt: number;
    };
    needs: {
        energy: number;
        social: number;
        stress: number;
        hunger?: number;
        rest?: number;
        entertainment?: number;
        comfort?: number;
        autonomy?: number;
    };
    updatedAt: number;
    decisions: number;
    travels: number;
    shifts: number;
}
export interface EngineTask {
    id: number;
    at: number;
    priority: number;
    personId: string;
    kind: 'DECIDE' | 'ARRIVE' | 'SHIFT_PREP' | 'SHIFT_BEGIN' | 'SHIFT_END' | 'RETURN_HOME' | 'VENUE_REQUEST' | 'JOB_FINISH' | 'HELP_PREP' | 'HELP_EXECUTE' | 'HELP_REVIEW' | 'SUPPORT_FINISH' | 'JOB_HELP_FINISH' | 'WORK_V2_FINISH' | 'WORK_V3_FINISH' | 'WORK_V3_DEADLINE' | 'WORK_HELP_REPLY' | 'WORK_HELP_CONFIRM' | 'WORK_HELP_CLOSE' | 'VENUE_ACTION_FINISH';
    obligationId?: string;
    day?: number;
    venueId?: string;
    startsAt?: number;
    endsAt?: number;
    jobId?: string;
    runStartedAt?: number;
    requestId?: string;
}
export interface SchedulerState {
    /** Absent on historical v1 schedules; their event-embedded needs are never recalculated. */
    needsInitializationVersion?: 2;
    pendingWorkV2Proof?: {
        type: string;
        personId: string;
        payload: Record<string, unknown>;
    }[];
    pendingWorkV3Proof?: {
        type: string;
        personId: string;
        payload: Record<string, unknown>;
    }[];
    lastWorkHelpStepEventId?: string;
    pendingVenueAction?: import('./venue-actions.js').VenueActionProofV1;
    lastVenueActionStepEventId?: string;
    pendingWorkHelpProof?: {
        type: string;
        actorId: string | null;
        affectedIds: string[];
        visibility: 'PRIVATE' | 'INTERNAL';
        payload: Record<string, unknown>;
    }[];
    lastContactChoice?: {
        stepEventId: string;
        taskId: number;
        decision: import('./contact-help-policy.js').ContactHelpChoice;
    };
    enabled: boolean;
    nextTaskId: number;
    agents: Record<string, AgentRuntime>;
    processedTasks: number;
    decisionLog: {
        personId: string;
        at: number;
        choice: string;
    }[];
    reservations: {
        id: string;
        personId: string;
        locationId: string;
        startsAt: number;
        endsAt: number;
    }[];
    pendingAutonomousHelpRequest?: import('./autonomous-help-requests.js').HelpProposal;
    lastAutonomousHelpStepEventId?: string;
    pendingHelpMissedEvidence?: import('./social-help-consequences.js').HelpMissedEvidence;
    lastHelpReviewStepEventId?: string;
    lastHelpReviewTaskId?: number;
    pendingHelpEvidence?: {
        contractVersion: 1;
        requestId: string;
        scheduleEventId: string;
        performerId: string;
        recipientId: string;
        locationId: string;
        startsAt: number;
        endsAt: number;
        at: number;
        obligationId: string;
    };
    lastHelpStepEventId?: string;
    lastHelpTaskId?: number;
    lastNegotiationStepEventId?: string;
    lastNegotiationTaskId?: number;
    pendingHelpFollowUp?: import('./help-follow-ups.js').FollowUpProposal;
    pendingSupportFinish?: import('./help-impacts.js').SupportFinishProof;
    lastSupportFinishStepEventId?: string;
    pendingPracticalHelpStart?: import('./practical-job-help.js').PracticalHelpOffer;
    pendingPracticalHelpFinish?: import('./practical-job-help.js').PracticalFinishProof;
    lastPracticalHelpStepEventId?: string;
    lastHelpFollowUpStepEventId?: string;
}
export type SocialClaimKind = 'SHIFT_REPORT' | 'INTERPRETATION' | 'HELP_REPORT_V1';
export type InterpretTag = 'AVOIDING_MEETING' | 'BUSY' | 'UNCERTAIN';
export interface SocialClaim {
    id: string;
    kind: SocialClaimKind;
    subjectId: PersonId;
    obligationId?: string;
    tag?: InterpretTag;
    authoredBy: PersonId;
    evidenceId: string;
    createdAt: number;
}
export interface KnowledgeEntry {
    id: string;
    holderId: PersonId;
    claimId: string;
    sourcePersonId: PersonId;
    sourceKnowledgeId: string | null;
    rootEvidenceId: string;
    receivedAt: number;
    confidence: number;
    mode: 'SELF_REPORT' | 'INTERPRETATION' | 'HEARD';
    chain: PersonId[];
}
export interface HelpRequest {
    id: string;
    senderId: PersonId;
    recipientId: PersonId;
    locationId: string;
    startsAt: number;
    endsAt: number;
    expiresAt: number;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'COUNTER' | 'EXPIRED_UNANSWERED' | 'FULFILLED' | 'UNFULFILLED';
    scheduledEventId?: string;
    fulfilledEventId?: string;
    counterResponseEventId?: string;
    needEvidence?: {
        sourceEventId: string;
        model: 'StressOverloadHelpRequestV1';
        observedAt: number;
        observedStress: number;
    };
}
export interface SocialState {
    initiativeEnabled?: true;
    claims: Record<string, SocialClaim>;
    knowledge: Record<string, KnowledgeEntry>;
    helpRequests: Record<string, HelpRequest>;
}
export interface WorldState {
    practicalJobHelp?: {
        contractVersion: 1;
        enabledByEventId: string;
        sessions: Record<string, import('./practical-job-help.js').PracticalHelpSession>;
    };
    supportImpacts?: {
        contractVersion: 1;
        enabledByEventId: string;
        cases: Record<string, import('./help-impacts.js').HelpCase>;
        sessions: Record<string, import('./help-impacts.js').SupportSession>;
        outcomeEnabledByEventId?: string;
    };
    helpFollowUps?: {
        contractVersion: 1;
        enabledByEventId: string;
        attempts: Record<string, import('./help-follow-ups.js').HelpFollowUp>;
    };
    helpNegotiations?: {
        contractVersion: 1;
        enabledByEventId: string;
        offers: Record<string, import('./help-negotiations.js').CounterOffer>;
    };
    socialHelpConsequences?: {
        contractVersion: 1;
        enabledByEventId: string;
        outcomes: Record<string, import('./social-help-consequences.js').HelpConsequence>;
    };
    autonomousHelpRequests?: {
        contractVersion: 1;
        enabledByEventId: string;
        lastRequestedAtByNpc: Record<string, number>;
    };
    socialNeedsRouter?: {
        contractVersion: 1;
        model: 'SocialNeedRouterV1';
        enabledByEventId: string;
    };
    acasSocialSelection?: {
        contractVersion: 1;
        model: 'ACAS_SOCIAL_SELECTION_V1';
        enabledByEventId: string;
    };
    contactHelpPolicy?: {
        contractVersion: 1;
        enabledByEventId: string;
    };
    socialHelpFulfillment?: {
        contractVersion: 1;
        enabledByEventId: string;
        lastPerformedAtByNpc: Record<string, number>;
        experienceMemoryEnabledByEventId?: string;
        reportingEnabledByEventId?: string;
        relayEnabledByEventId?: string;
    };
    socialActionEvidence?: {
        contractVersion: 1;
        enabledByEventId: string;
        experienceMemoryEnabledByEventId?: string;
        reportingEnabledByEventId?: string;
        relayEnabledByEventId?: string;
    };
    intelligence?: IntelligenceState;
    characters?: CharacterState;
    portablePersonalities?: import('./portable-personality.js').PortablePersonalityFoundation;
    portableMemory?: import('./portable-memory.js').PortableMemoryState;
    portablePlaceTags?: Record<string, string[]>;
    appraisals?: AppraisalState;
    learning?: LearningState;
    goalsJobs?: GoalsJobsState;
    workOrdersV2?: import('./work-orders-v2.js').WorkOrdersV2State;
    workProfilesV3?: import('./work-orders-v3.js').WorkProfilesV3State;
    workHelpRequests?: import('./work-help-requests.js').WorkHelpRequestsV1State;
    workHelpCommitments?: import('./work-help-commitments.js').WorkHelpCommitmentsState;
    venueRegistry?: import('./venue-capabilities.js').VenueRegistryV1;
    venueActions?: import('./venue-actions.js').VenueActionsStateV1;
    worldId: string;
    schemaVersion: number;
    rulesetVersion: number;
    version: number;
    simMinute: number;
    protagonistId: PersonId;
    people: Record<string, Person>;
    locations: Record<string, Location>;
    groups: Record<string, Group>;
    relationships: Relationship[];
    claims: Claim[];
    obligations: Record<string, Obligation>;
    invitations: Record<string, Invitation>;
    mandates: Record<string, Mandate>;
    dialogue: {
        speakerId: string;
        text: string;
    }[];
    socialRelations: {
        kind: RelationType;
        a: string;
        b: string;
        since: number;
    }[];
    rng: {
        social: number;
        generation: number;
    };
    queue: EngineTask[];
    scheduler: SchedulerState;
    cooldowns: Record<string, number>;
    social: SocialState;
}
export type Action = {
    type: 'SHARE_SHIFT';
    actorId: string;
    recipientId: string;
    obligationId: string;
} | {
    type: 'INTERPRET';
    actorId: string;
    sourceKnowledgeId: string;
    tag: InterpretTag;
} | {
    type: 'RELAY_CLAIM';
    actorId: string;
    recipientId: string;
    knowledgeId: string;
} | {
    type: 'REQUEST_HELP';
    actorId: string;
    requestId: string;
    recipientId: string;
    locationId: string;
    startsAt: number;
    endsAt: number;
    expiresAt: number;
} | {
    type: 'RESPOND_HELP';
    actorId: string;
    requestId: string;
    response: 'ACCEPTED' | 'DECLINED' | 'COUNTER';
} | {
    type: 'SEND_INVITATION';
    actorId: string;
    invitationId: string;
    recipientId: string;
    locationId: string;
    meetingAt: number;
    expiresAt: number;
    text: string;
} | {
    type: 'RESPOND_INVITATION';
    actorId: string;
    invitationId: string;
    response: 'ACCEPTED' | 'DECLINED';
} | {
    type: 'COMPLETE_SHIFT';
    actorId: string;
    obligationId: string;
} | {
    type: 'MAKE_COMMITMENT';
    actorId: string;
    ownerId: string;
    obligationId: string;
    locationId: string;
    startsAt: number;
    endsAt: number;
} | {
    type: 'DECLARE_RELATIONSHIP';
    actorId: string;
    a: string;
    b: string;
    relation: RelationType;
} | {
    type: 'SPEAK_AS';
    actorId: string;
    speakerId: string;
    text: string;
} | {
    type: 'ADVANCE_TIME';
    actorId: 'world';
    toMinute: number;
} | {
    type: 'BATCH';
    actorId: string;
    actions: Exclude<Action, {
        type: 'BATCH';
    }>[];
};
export interface Command {
    idempotencyKey: string;
    action: Action;
    mandateId?: string;
    expectedVersion?: number;
    origin?: string;
}
export interface DomainEvent {
    worldId: string;
    seq: number;
    eventId: string;
    type: string;
    schemaVersion: 1;
    rulesetVersion: 1;
    simMinute: number;
    recordedAt: string;
    actorId: string | null;
    affectedIds: string[];
    causationId: string;
    payload: Record<string, unknown>;
    visibility: 'PUBLIC' | 'PRIVATE' | 'INTERNAL';
    authorizationRef: string | null;
}
export interface Change {
    type: string;
    actorId: string | null;
    affectedIds: string[];
    payload: Record<string, unknown>;
    visibility: DomainEvent['visibility'];
    protectedOwner?: string;
}
export interface Prepared {
    changes: Change[];
    protectedChanges: Change[];
}
export declare class WorldError extends Error {
    code: string;
    constructor(code: string, message: string);
}
