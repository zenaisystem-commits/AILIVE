export { WATER_CATCHMENT_SUMMARY, waterFlow } from './domain-water-rules.js';
export { workingOnWaterCatchment, waterStationPresent } from './domain-water-state.js';
/** H3-A: one Brauchwasser ledger, verified attendance, canonical portable canister.
 * No wall-clock time, direct stock writes, or implicit drinking-water claims. */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export interface WaterConfig {
    well: {
        x: number;
        y: number;
    };
    tank: {
        x: number;
        y: number;
    };
    capacity: number;
    openingWater: number;
    rechargePerDay: number;
    maxExtractionPerDay: number;
    canisterCapacity: number;
    pumpMinutes: number;
    pourMinutes: number;
    refillBelow: number;
    energyCost: number;
    quality: 'UTILITY_ONLY';
}
export type WaterPhase = 'COLLECT' | 'SOURCE' | 'PUMP' | 'TANK' | 'POUR' | 'STORE';
export interface WaterTask {
    id: string;
    actorId: string;
    phase: WaterPhase;
    startedAt: number;
    observedAt: number;
    minutes: number;
}
export interface WaterRecord {
    id: string;
    kind: string;
    actorId: string | null;
    minute: number;
    quantity: number;
    reason: string | null;
    phase: WaterPhase | null;
    facts?: Record<string, number>;
    alternatives?: {
        option: string;
        available: boolean;
        reason: string;
    }[];
}
export interface WaterState {
    schemaVersion: 1;
    config: WaterConfig;
    openedAt: number;
    rechargeAt: number;
    waterAvailable: number;
    recharged: number;
    extracted: number;
    deposited: number;
    canisterWater: number;
    extractionDay: number;
    extractedToday: number;
    task: WaterTask | null;
    history: WaterRecord[];
    catchment?: WaterCatchment;
}
export declare const WATER_CATCHMENT_PRICE_CENTS = 9000;
export declare const WATER_CATCHMENT_RESERVE_CENTS = 9000;
export declare const WATER_CATCHMENT_DELIVERY_MINUTES = 90;
export declare const WATER_CATCHMENT_WORK_MINUTES = 12;
interface WaterCatchment {
    proposalId: string;
    costCents: number;
    orderedAt: number;
    deliveredAt: number | null;
    workedMinutes: number;
    lastWorkedAt: number | null;
    lastWorkerId: string | null;
    installedAt: number | null;
}
type WaterCatchmentAction = {
    type: 'WATER_CATCHMENT_ORDER';
    actorId: string;
    proposalId: string;
} | {
    type: 'WATER_CATCHMENT_DELIVER';
    actorId: 'world';
} | {
    type: 'WATER_CATCHMENT_WORK';
    actorId: string;
};
export type WaterAction = {
    type: 'WATER_OPEN';
    actorId: 'world';
    config: WaterConfig;
} | {
    type: 'WATER_PLAN' | 'WATER_STEP';
    actorId: string;
} | {
    type: 'WATER_CANCEL';
    actorId: string;
    reason?: 'WELL_EMPTY' | 'DAILY_LIMIT' | 'PUMP_UNAVAILABLE';
} | {
    type: 'WATER_OBSERVE' | 'WATER_RECHARGE' | 'WATER_WAIT';
    actorId: 'world';
} | WaterCatchmentAction;
export declare const canister: (s: DomainStateV2) => import("./domain-property.js").PropertyItem | undefined;
export declare function waterUrgency(s: DomainStateV2, id: string): string | null;
export declare function waterBlock(s: DomainStateV2): string | null;
export declare function waterCandidate(s: DomainStateV2, id: string): boolean;
export declare function waterRelayCandidates(s: DomainStateV2, { allowEmpty }?: {
    allowEmpty?: boolean;
}): string[];
export declare function prepareWaterAction(s: DomainStateV2, a: WaterAction): Change;
export declare function applyWaterEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateWater(s: DomainStateV2): void;
