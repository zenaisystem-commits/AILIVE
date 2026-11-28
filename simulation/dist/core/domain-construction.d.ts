export { constructionOnDuty, constructionBlock } from './domain-construction-worker-policy.js';
/** Community permits, supplier orders, credited work and published geometry. */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import type { BuildSite } from './construction-catalog.js';
export { YARD_SHED_BLUEPRINT_V1, FIRST_PARCEL_ID, constructionProposal, parseConstructionProposal, parseYardShedProposal, yardShedProposalId, yardShedProposalSummary } from './construction-catalog.js';
export declare const CONSTRUCTION_PROFILE_V1 = "p06-courtyard-tool-shed-v1";
export declare const BUILD_PROPOSAL_ID: RegExp;
export declare const BUILD_PROJECT_ID: RegExp;
export type ConstructionStatus = 'APPROVED' | 'ORDERED' | 'MATERIALS_READY' | 'ASSIGNED' | 'WORKING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
export interface ConstructionProjectV1 {
    id: string;
    proposalId: string;
    supplierProposalId: string;
    status: ConstructionStatus;
    blueprintId: string;
    parcelId?: string;
    districtId?: string;
    site: BuildSite;
    materials: {
        planks: number;
    };
    supplierQuote: {
        item: 'planks';
        unitPriceCents: number;
        maximumUnits: number;
        expiresAt: number;
    };
    costCents: number;
    orderedAt: number | null;
    deliverAt: number | null;
    deliveredAt: number | null;
    workerId: string | null;
    workMinutes: number;
    lastWorkAt: number | null;
    startedAt: number | null;
    completedAt: number | null;
    cancelledAt: number | null;
    crew?: Record<string, number>;
    pauseReason?: ConstructionPauseReason | null;
}
export interface BuiltStructureV1 {
    id: string;
    blueprintId: string;
    label: string;
    builtAt: number;
    footprint: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    wallTiles: {
        x: number;
        y: number;
    }[];
    doorTile: {
        x: number;
        y: number;
    };
    storageTile: {
        x: number;
        y: number;
    };
    workTile: {
        x: number;
        y: number;
    };
    doorId?: string;
    parcelId?: string;
    storage: {
        id: string;
        title: string;
        contextId: 'park';
        x: number;
        y: number;
        kind: 'SHED';
        ownerKind: 'COMMUNITY';
        ownerId: null;
    };
}
export interface ConstructionStateV1 {
    schemaVersion: 1;
    profileId: typeof CONSTRUCTION_PROFILE_V1;
    materialStock: {
        planks: number;
    };
    project: ConstructionProjectV1 | null;
    structures: Record<string, BuiltStructureV1>;
    previousProjects?: Record<string, ConstructionProjectV1>;
}
export type ConstructionAction = {
    type: 'CONSTRUCTION_REGISTER';
    actorId: 'world';
    proposalId: string;
} | {
    type: 'CONSTRUCTION_ORDER';
    actorId: 'world';
    projectId: string;
} | {
    type: 'CONSTRUCTION_DELIVER';
    actorId: 'world';
    projectId: string;
} | {
    type: 'CONSTRUCTION_VOLUNTEER';
    actorId: string;
    projectId: string;
} | {
    type: 'CONSTRUCTION_START';
    actorId: 'world';
    projectId: string;
} | {
    type: 'CONSTRUCTION_WORK_MINUTE';
    actorId: 'world';
    projectId: string;
} | {
    type: 'CONSTRUCTION_PAUSE';
    actorId: 'world';
    projectId: string;
} | {
    type: 'CONSTRUCTION_COMPLETE';
    actorId: 'world';
    projectId: string;
} | {
    type: 'CONSTRUCTION_CANCEL';
    actorId: 'world';
    projectId: string;
};
export type ConstructionPauseReason = 'FOOD' | 'CARE' | 'REST' | 'BUSY' | 'WORK_GAP';
export declare const projectIsOpen: (p: ConstructionProjectV1 | null | undefined) => boolean;
export declare function constructionProjects(state?: ConstructionStateV1 | null): ConstructionProjectV1[];
export declare function quoteUnitsUsed(state: ConstructionStateV1 | null | undefined, supplierProposalId: string): number;
export declare function prepareConstructionAction(s: DomainStateV2, a: ConstructionAction, legacy?: boolean): Change;
export declare function applyConstructionEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateConstruction(s: DomainStateV2): void;
