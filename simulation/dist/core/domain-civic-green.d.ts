/** Public edible planting is part of the ONE canonical world, not a renderer
 * effect. Seeds are transferred from the existing finite garden ledger.
 * Time-based growth is a read-only projection; all labour is journalled.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export interface CivicGreenBed {
    structureId: string;
    x: number;
    y: number;
    plantedAt: number;
    tendedAt: number | null;
    plantingCount: number;
    tendingCount: number;
    lastWorkerId: string;
}
export interface CivicGreenJob {
    structureId: string;
    actorId: string;
    phase: 'PLANT' | 'TEND' | 'REPLANT';
    assignedAt: number;
    workedMinutes: number;
    observedAt: number | null;
}
export interface CivicGreenState {
    schemaVersion: 1;
    beds: Record<string, CivicGreenBed>;
    job: CivicGreenJob | null;
    plantedTotal: number;
    tendedTotal: number;
    replantedTotal: number;
}
export type CivicGreenAction = {
    type: 'CIVIC_GREEN_ASSIGN';
    actorId: string;
    structureId: string;
} | {
    type: 'CIVIC_GREEN_STEP';
    actorId: string;
} | {
    type: 'CIVIC_GREEN_RELEASE';
    actorId: string;
};
export declare const CIVIC_GREEN_WORK_MINUTES: Readonly<{
    PLANT: 8;
    TEND: 6;
    REPLANT: 8;
}>;
export declare function civicGreenSite(structure: {
    id: string;
    blueprintId: string;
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
}): {
    x: number;
    y: number;
} | null;
/** Every public bed must belong to a built, physically located civic structure. */
export declare function civicGreenCandidates(s: Pick<DomainStateV2, 'construction' | 'civicGreen' | 'simMinute' | 'garden'>): {
    structureId: string;
    x: number;
    y: number;
    phase: CivicGreenJob["phase"];
    status: string;
}[];
export declare function civicGreenStage(bed: CivicGreenBed | undefined, minute: number): "UNPLANTED" | "WITHERED" | "NEEDS_CARE" | "SEEDLING" | "GROWING" | "MATURE";
export declare function prepareCivicGreenAction(s: DomainStateV2, a: CivicGreenAction): Change;
export declare function applyCivicGreenEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateCivicGreen(s: DomainStateV2): void;
