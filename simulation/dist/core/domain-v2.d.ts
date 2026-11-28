import type { FounderAuthorityState, FounderMandateAction, FounderApprovalAction } from './domain-founder-authority.js';
import type { MaintenanceAction } from './domain-maintenance.js';
import type { CivicGreenAction, CivicGreenState } from './domain-civic-green.js';
import type { CitySurveyAction, CitySurveyLedger } from './domain-city-survey.js';
import type { MapExpansionAction } from './domain-map-expansion.js';
import type { FurnishingAction, FurnishingState } from './domain-furnishings.js';
import type { WaterAction, WaterState } from './domain-water.js';
import type { PropertyAction, PropertyStateV1 } from './domain-property.js';
import type { WorkshopAction } from './domain-workshop.js';
import type { CareAction, HouseCareStateV1 } from './domain-house-care.js';
import type { CommunityAction, CommunityConsentStateV1 } from './domain-community-consent.js';
import type { LifeAction, LifeState } from './domain-life.js';
import type { EconomyAction, EconomyStateV1 } from './domain-economy.js';
import type { GovernanceAction, GovernanceState } from './domain-governance.js';
import type { CottageHousehold, CottageAction } from './domain-cottage.js';
import type { CognitionAction, CognitionState } from './domain-cognition.js';
import type { GardenAction, GardenState } from './domain-garden.js';
import type { LivelihoodAction, LivelihoodState } from './domain-livelihood.js';
import type { HouseholdAction, HouseholdState } from './domain-household.js';
import type { ConstructionAction, ConstructionStateV1 } from './domain-construction.js';
import type { MarketAction } from './domain-local-market.js';
import type { LocalMarketState } from './local-market-state.js';
import type { WorldGeometryMove, WorldGeometryStateV1 } from './domain-world-geometry.js';
import type { OfficeWorkAction, OfficeWorkStateV1 } from './domain-office-work.js';
import type { RecruitAction } from './domain-recruitment.js';
import type { ExternalVisitAction, ExternalVisitLedger } from './domain-external-visits.js';
import type { ResidencyProspectAction, ResidencyProspectLedger } from './domain-residency-prospects.js';
import type { ResidentialHousingAction, ResidentialHousingLedger } from './domain-residential-housing.js';
import type { RoomDecisionAction } from './domain-resident-admission.js';
import type { ClaimReviewTask } from './domain-claim-reactions.js';
import type { SocialClaimAction } from './domain-social-claims.js';
import type { LocationReportAction } from './domain-location-reports.js';
import type { LocalSpaceConfigV1, LocalSpaceStateV1, LocalAction, LocalStepTask, LocalPlanTask, LocalSenseTask, LocalExitTask } from './domain-local-space.js';
import type { Change, DomainEvent, EngineTask, Origin } from './types.js';
import type { PortablePersonalityProfile } from './portable-personality.js';
import type { HomeRecoveryConfigV1 } from './domain-home-recovery.js';
import type { ActionPackV1, ActionRuntime, ExecuteActionV1, ActionFinishTask } from './capabilities.js';
import type { DomainMemoryConfig, DomainMemoryState, MemoryAction } from './domain-memory.js';
import type { DomainDecisionPolicyV1 } from './domain-decision.js';
import type { DomainPlanningPolicy, DomainIntentionV2 } from './domain-planning.js';
import type { SocialCommitmentConfig, SocialCommitmentStateV1, SocialCommitmentAction } from './domain-commitments.js';
import type { MeetingAction } from './domain-meetings.js';
import type { DomainContactConfig, DomainContactState, DomainContactAction } from './domain-contacts.js';
import type { SocialVisitConfig, SocialVisitStateV1 } from './domain-visits.js';
import type { WorldInteractionConfig, WorldInteractionStateV1 } from './domain-world-interactions.js';
export interface WorldContext {
    id: string;
    kind: 'LOGICAL' | 'SPATIAL';
    name?: string;
    /** Explicit physical links only. Logical context changes have no journey. */
    connections?: {
        contextId: string;
        minutes: number;
    }[];
}
export interface DomainPerson {
    id: string;
    name: string;
    kind: 'NPC';
    contextId: string;
}
export interface DomainSeedV3 {
    schemaVersion: 3;
    domainContractVersion: 2;
    rulesetVersion: 2;
    confirmedByUser: true;
    worldId: string;
    simMinute: number;
    contexts: WorldContext[];
    people: DomainPerson[];
    authority: {
        mode: 'HOST_BOUND_PRINCIPALS';
    };
    founderAuthorityVersion?: 1 | 2;
    personalities: {
        schemaVersion: 1;
        generatorVersion: 2;
        generationSeed: number;
        profiles: PortablePersonalityProfile[];
    };
    actionPack?: ActionPackV1;
    memory?: DomainMemoryConfig;
    decision?: DomainDecisionPolicyV1;
    planning?: DomainPlanningPolicy;
    socialCommitments?: SocialCommitmentConfig;
    socialContacts?: DomainContactConfig;
    socialVisits?: SocialVisitConfig;
    homeRecovery?: HomeRecoveryConfigV1;
    worldInteractions?: WorldInteractionConfig;
    localSpace?: LocalSpaceConfigV1;
}
export interface DomainAgent {
    personId: string;
    contextId: string;
    activity: 'WAIT' | 'TRAVEL' | 'ACTION';
    updatedAt: number;
    decisions: number;
    needs: {
        energy: number;
        social: number;
        stress: number;
    };
    transit: null | {
        fromContextId: string;
        toContextId: string;
        departAt: number;
        arriveAt: number;
    };
    intention?: DomainIntentionV2 | null;
}
export interface DomainStateV2 {
    schemaVersion: 2;
    domainContractVersion: 2;
    rulesetVersion: 2;
    worldId: string;
    version: number;
    simMinute: number;
    people: Record<string, DomainPerson>;
    contexts: Record<string, WorldContext>;
    authority: DomainSeedV3['authority'];
    personalities: DomainSeedV3['personalities'];
    actions?: ActionRuntime;
    memory?: DomainMemoryState;
    decision?: DomainDecisionPolicyV1;
    planning?: DomainPlanningPolicy;
    socialCommitments?: SocialCommitmentStateV1;
    socialContacts?: DomainContactState;
    socialVisits?: SocialVisitStateV1;
    homeRecovery?: HomeRecoveryConfigV1;
    worldInteractions?: WorldInteractionStateV1;
    localSpace?: LocalSpaceStateV1;
    citySurveys?: CitySurveyLedger;
    civicGreen?: CivicGreenState;
    officeWork?: OfficeWorkStateV1;
    worldGeometry?: WorldGeometryStateV1;
    economy?: EconomyStateV1;
    household?: HouseholdState;
    cottage?: CottageHousehold;
    governance?: GovernanceState;
    founderAuthority?: FounderAuthorityState;
    livelihood?: LivelihoodState;
    cognition?: CognitionState;
    garden?: GardenState;
    life?: LifeState;
    water?: WaterState;
    property?: PropertyStateV1;
    houseCare?: HouseCareStateV1;
    communityConsent?: CommunityConsentStateV1;
    furnishings?: FurnishingState;
    construction?: ConstructionStateV1;
    localMarket?: LocalMarketState;
    externalVisits?: ExternalVisitLedger;
    residencyProspects?: ResidencyProspectLedger;
    residentialHousing?: ResidentialHousingLedger;
    rng: {
        social: number;
        generation: number;
    };
    queue: DomainTask[];
    scheduler: {
        enabled: boolean;
        nextTaskId: number;
        agents: Record<string, DomainAgent>;
        processedTasks: number;
    };
}
export interface AutoActionTask {
    id: number;
    at: number;
    priority: 6;
    personId: string;
    kind: 'AUTO_ACTION';
}
export interface CommitmentDueTask {
    id: number;
    at: number;
    priority: 2;
    personId: string;
    kind: 'COMMITMENT_DUE';
    commitmentId: string;
}
export interface CommitmentReplyTask {
    id: number;
    at: number;
    priority: 3;
    personId: string;
    kind: 'COMMITMENT_REPLY';
    commitmentId: string;
}
export interface SocialInitiativeTask {
    id: number;
    at: number;
    priority: 4;
    personId: string;
    kind: 'SOCIAL_INITIATIVE';
}
export interface SocialOfferTask {
    id: number;
    at: number;
    priority: 4;
    personId: string;
    kind: 'SOCIAL_OFFER';
}
export interface ContactTask {
    id: number;
    at: number;
    priority: 1 | 2 | 3 | 4;
    personId: string;
    kind: 'CONTACT_SEEK' | 'CONTACT_REPLY' | 'CONTACT_EXPIRE' | 'CONTACT_FINISH';
    contactId?: string;
}
export interface MeetingExpiryTask {
    id: number;
    at: number;
    priority: 2;
    personId: string;
    kind: 'MEETING_EXPIRE';
    meetingId: string;
}
export interface MeetingCheckTask {
    id: number;
    at: number;
    priority: 2;
    personId: string;
    kind: 'MEETING_CHECK';
    meetingId: string;
}
export interface MeetingWakeTask {
    id: number;
    at: number;
    priority: 3;
    personId: string;
    kind: 'MEETING_WAKE';
    meetingId: string;
}
export interface SocialVisitTask {
    id: number;
    at: number;
    priority: 4;
    personId: string;
    kind: 'VISIT_PLAN';
}
export interface WorkActionTask {
    id: number;
    at: number;
    priority: 5;
    personId: string;
    kind: 'WORK_ACTION';
}
export interface WorldObjectPlanTask {
    id: number;
    at: number;
    priority: 4;
    personId: string;
    kind: 'OBJECT_PLAN';
}
export interface WorldObjectActionTask {
    id: number;
    at: number;
    priority: 5;
    personId: string;
    kind: 'OBJECT_ACTION';
    objectId: string;
}
export type DomainTask = ClaimReviewTask | LocalStepTask | LocalPlanTask | LocalSenseTask | LocalExitTask | EngineTask | ActionFinishTask | AutoActionTask | CommitmentDueTask | CommitmentReplyTask | SocialInitiativeTask | SocialOfferTask | ContactTask | SocialVisitTask | WorkActionTask | WorldObjectPlanTask | WorldObjectActionTask | MeetingExpiryTask | MeetingCheckTask | MeetingWakeTask;
export type DomainEventV2 = Omit<DomainEvent, 'schemaVersion' | 'rulesetVersion'> & {
    schemaVersion: 2;
    rulesetVersion: 2;
};
export type ContextAction = {
    type: 'ENTER_CONTEXT';
    actorId: string;
    contextId: string;
};
export type DomainAction = FounderMandateAction | FounderApprovalAction | MaintenanceAction | CivicGreenAction | CitySurveyAction | MapExpansionAction | WorkshopAction | FurnishingAction | GovernanceAction | CottageAction | CognitionAction | GardenAction | LivelihoodAction | HouseholdAction | WaterAction | CareAction | CommunityAction | LifeAction | PropertyAction | EconomyAction | WorldGeometryMove | OfficeWorkAction | RecruitAction | ExternalVisitAction | LocationReportAction | SocialClaimAction | LocalAction | ContextAction | ExecuteActionV1 | MemoryAction | SocialCommitmentAction | DomainContactAction | MeetingAction | ConstructionAction | MarketAction | ResidencyProspectAction | ResidentialHousingAction | RoomDecisionAction | {
    type: 'ADVANCE_TIME';
    actorId: 'world';
    toMinute: number;
};
export declare function isDomainState(s: unknown): s is DomainStateV2;
export declare function validateDomainSeed(input: unknown): asserts input is DomainSeedV3;
export declare function initialDomainState(seed: DomainSeedV3): DomainStateV2;
export declare function prepareDomainScheduler(s: DomainStateV2, seed?: number): Change;
export declare function prepareDomainAction(s: DomainStateV2, a: DomainAction): Change;
export declare function nextDomainSchedulerChanges(s: DomainStateV2): Change[];
/** Internal trusted-stream token. Do not expose from package exports. */
export declare const TRUSTED_REPLAY_VALIDATION: unique symbol;
export declare function applyDomainEvent(before: DomainStateV2 | null, e: DomainEventV2, trustedValidation?: typeof TRUSTED_REPLAY_VALIDATION, genesis?: DomainSeedV3): DomainStateV2;
export declare function authorizeDomain(s: DomainStateV2, a: DomainAction, origin: Origin, mandateId?: string): false;
/** Public validation always checks the entire untrusted projection. A trusted
 * replay may omit static seed checks only between full validated boundaries.
 * Domain-specific dynamic checks (including relational constraints) never stop.
 */
export declare function validateDomainState(s: DomainStateV2, staticSeedAlreadyVerified?: boolean): void;
/** Additional command provenance checks at the same archive boundaries as V1. */
export declare function validateDomainBundle(before: DomainStateV2, events: DomainEventV2[], afterAlreadyReplayed?: DomainStateV2): void;
