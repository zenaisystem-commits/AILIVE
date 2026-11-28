export { FOOD_RELIEF } from './domain-food-relief.js';
export { HUNGER_POINT_MINUTES, lifeHunger } from './domain-life-needs.js';
/** Life First L0/L1: one canonical, opt-in food and hunger slice.
 * All world mutations are journaled via Domain V2; thoughts and EAT labels are
 * deliberately not evidence of consumption. No additional inventory database.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export type FoodKind = 'bread' | 'apple';
export type FoodAmounts = Record<FoodKind, number>;
export interface LifeResident {
    hungerBase: number;
    atMinute: number;
    inventory: FoodAmounts;
}
export interface FoodOffer {
    id: string;
    from: string;
    to: string;
    kind: FoodKind;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'WITHDRAWN';
    createdAt: number;
    resolvedAt: number | null;
    expiresAt?: number;
}
export interface FoodRecord {
    id: string;
    kind: 'TAKE' | 'EAT' | 'OFFER' | 'ACCEPT' | 'DECLINE' | 'AID_REQUEST' | 'AID_REFUSED' | 'EXPIRE' | 'WITHDRAW';
    actorId: string;
    otherId: string | null;
    food: FoodKind;
    minute: number;
    hungerAfter: number | null;
}
/** Active receipts are bounded; original events remain in SQLite.
 * Receipt IDs are retained exactly to prevent reusing an old caller-supplied ID.
 * Social evidence retains the last three outcomes per directed pair and recent offers. */
export interface FoodArchive {
    count: number;
    lastMinute: number;
    receiptIds: string[];
    socialEvidence: FoodRecord[];
}
export interface SupplyArchive {
    count: number;
    lastMinute: number;
    picked: FoodAmounts;
    delivered: FoodAmounts;
}
export declare const FOOD_OFFER_TTL_MINUTES = 15;
export declare const LIFE_ARCHIVE_AT = 384;
export declare const LIFE_ARCHIVE_BATCH = 256;
export declare const lifeReceiptCount: (l: LifeState) => number;
export interface LifeStateV1 {
    schemaVersion: 1;
    profileId: 'architecture-office-pantry-v1' | 'house-at-courtyard-pantry-v1';
    fridge: {
        id: string;
        contextId: string;
        x: number;
        y: number;
        stock: FoodAmounts;
    };
    openingStock: FoodAmounts;
    consumed: FoodAmounts;
    residents: Record<string, LifeResident>;
    offers: Record<string, FoodOffer>;
    history: FoodRecord[];
    archived?: FoodArchive;
}
export interface FoodSupplyTask {
    actorId: string;
    food: FoodKind;
    phase: 'COLLECT' | 'DELIVER';
    quantity: number;
    startedAt: number;
    pickedAt: number | null;
    marketId?: string;
    basketId?: string;
}
export interface FoodSupplyReceipt {
    id: string;
    kind: 'ASSIGNED' | 'PICKED_UP' | 'DELIVERED' | 'RELEASED';
    actorId: string;
    food: FoodKind;
    quantity: number;
    minute: number;
    marketId?: string;
    basketId?: string;
}
export interface FoodSupplyState {
    schemaVersion: 1;
    depot: {
        x: number;
        y: number;
        contextId: 'park';
        id: 'hof-vorrat';
    };
    opening: FoodAmounts;
    remaining: FoodAmounts;
    delivered: FoodAmounts;
    task: FoodSupplyTask | null;
    history: FoodSupplyReceipt[];
    archived?: SupplyArchive;
}
export interface LifeStateV2 extends Omit<LifeStateV1, 'schemaVersion'> {
    schemaVersion: 2;
    supply: FoodSupplyState;
}
export type LifeState = LifeStateV1 | LifeStateV2;
export type LifeAction = {
    type: 'LIFE_OPEN' | 'LIFE_ARCHIVE';
    actorId: 'world';
} | {
    type: 'LIFE_TAKE';
    actorId: string;
    food: FoodKind;
    receiptId: string;
} | {
    type: 'LIFE_EAT';
    actorId: string;
    food: FoodKind;
    receiptId: string;
} | {
    type: 'LIFE_OFFER' | 'LIFE_OFFER_TIMED';
    actorId: string;
    recipientId: string;
    food: FoodKind;
    offerId: string;
} | {
    type: 'LIFE_EXPIRE_OFFER' | 'LIFE_WITHDRAW_OFFER';
    actorId: string;
    offerId: string;
} | {
    type: 'LIFE_RESPOND';
    actorId: string;
    offerId: string;
    response: 'ACCEPT' | 'DECLINE';
} | {
    type: 'LIFE_AID_REQUEST';
    actorId: string;
    helperId: string;
    food: FoodKind;
} | {
    type: 'LIFE_AID_REQUEST_LOCAL';
    actorId: string;
    helperId: string;
    food: FoodKind;
} | {
    type: 'LIFE_AID_ANSWER';
    actorId: string;
    requestId: string;
    response: 'OFFER' | 'DECLINE';
} | {
    type: 'LIFE_AID_ANSWER_LOCAL';
    actorId: string;
    requestId: string;
    response: 'OFFER' | 'DECLINE';
} | {
    type: 'LIFE_AID_RECEIVE';
    actorId: string;
    requestId: string;
    response: 'ACCEPT' | 'DECLINE';
} | {
    type: 'LIFE_SUPPLY_ASSIGN';
    actorId: string;
    food: FoodKind;
    marketId?: string;
} | {
    type: 'LIFE_SUPPLY_DEPOSIT';
    actorId: string;
    toFridge?: true;
} | {
    type: 'LIFE_SUPPLY_PICKUP';
    actorId: string;
    basketId?: string;
} | {
    type: 'LIFE_SUPPLY_RELEASE';
    actorId: string;
};
export declare function newLifeResident(id: string, minute: number): LifeResident;
export declare function householdFridge(s: DomainStateV2, id: string): {
    id: string;
    contextId: string;
    x: number;
    y: number;
    stock: FoodAmounts;
};
export declare const foodAidOfferId: (requestId: string) => string;
export declare const foodAidRefusalId: (requestId: string) => string;
export declare const foodAidMealId: (requestId: string) => string;
export declare function prepareLifeAction(s: DomainStateV2, a: LifeAction): Change;
export declare function applyLifeEvent(s: DomainStateV2, type: 'LifeOpenedV1' | 'LifeFoodChangedV1' | 'LifeFoodAidChangedV1' | 'LifeFoodOfferChangedV2' | 'LifeSupplyChangedV1' | 'LifeHistoryArchivedV1', p: Record<string, any>): void;
export declare function validateLife(s: DomainStateV2): void;
