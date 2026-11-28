export { COTTAGE_START_CENTS, cottageMember, cottageHouse, cottageEscrow } from './domain-cottage-state.js';
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import type { BuiltStructureV1 } from './domain-construction.js';
import type { FoodAmounts, FoodKind } from './domain-life.js';
interface CottageOrder {
    food: FoodKind;
    orderedAt: number;
}
interface CottageRequest {
    id: string;
    residentId: string;
    food: FoodKind;
    costCents: number;
    expiresAt: number;
}
export interface CottageHousehold {
    buildingId: string;
    residentId: string | null;
    foundedAt: number | null;
    balanceCents: number;
    earnedCents: number;
    stock: FoodAmounts;
    delivered: FoodAmounts;
    pending: CottageOrder | null;
    request?: CottageRequest;
    water: number;
    rainDay: number;
    collected: number;
    used: number;
}
export type CottageAction = {
    type: 'COTTAGE_ORDER';
    actorId: string;
    food: FoodKind;
} | {
    type: 'COTTAGE_REQUEST';
    actorId: string;
    food: FoodKind;
} | {
    type: 'COTTAGE_REQUEST_CANCEL' | 'COTTAGE_REQUEST_APPROVE';
    actorId: string;
    requestId: string;
} | {
    type: 'COTTAGE_DELIVER' | 'COTTAGE_RAIN';
    actorId: 'world';
};
export declare function cottageCapital(s: DomainStateV2): number;
export declare function publishCottage(s: DomainStateV2, building: BuiltStructureV1): void;
export declare function foundCottage(s: DomainStateV2, residentId: string): void;
export declare function prepareCottageAction(s: DomainStateV2, a: CottageAction): Change;
export declare function applyCottageAction(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateCottage(s: DomainStateV2): void;
