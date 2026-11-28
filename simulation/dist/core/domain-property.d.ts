import type { Maintenance } from './domain-maintenance.js';
/** H2c (V1.17 / P1): canonical ownership, location and access rights for
 * physical objects. Owner, place, permission and quantity are separate facts.
 * Food and water stay in their existing ledgers (life / houseCare); this module
 * never duplicates them. Rights refusals are journaled facts, not thrown errors.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import type { WorkshopLedger } from './domain-workshop.js';
export type OwnerKind = 'RESIDENT' | 'HOUSEHOLD' | 'COMMUNITY' | 'EXTERNAL';
export type AccessPolicy = 'OWNER_ONLY' | 'HOUSEHOLD' | 'COMMUNITY';
export type LocationKind = 'STORAGE' | 'CARRIED' | 'GATE' | 'TRANSIT';
export type PropertyVerb = 'TAKE' | 'STORE' | 'HANDOVER' | 'GIFT' | 'RELEASE';
export interface PropertyStorage {
    id: string;
    title: string;
    contextId: string;
    x: number;
    y: number;
    kind: 'CABINET' | 'WARDROBE' | 'SHED';
    ownerKind: OwnerKind;
    ownerId: string | null;
}
export interface PropertyItem {
    id: string;
    kind: string;
    title: string;
    quantity: number;
    unit: string;
    condition: 'GOOD' | 'WORN' | 'DAMAGED';
    owner: {
        kind: OwnerKind;
        id: string | null;
    };
    location: {
        kind: LocationKind;
        id: string | null;
    };
    access: AccessPolicy;
    parentId?: string;
    rootId?: string;
}
export interface PropertyRecord {
    id: string;
    kind: PropertyVerb | 'DENIED';
    attempted: PropertyVerb;
    actorId: string;
    otherId: string | null;
    itemId: string;
    storageId: string | null;
    reason: string | null;
    minute: number;
    quantity?: number;
    resultItemId?: string;
    before?: PropertyItem;
    after?: PropertyItem;
    requestedQuantity?: number;
}
export interface PropertyStateV1 {
    schemaVersion: 1;
    profileId: 'house-at-courtyard-property-v1';
    storages: Record<string, PropertyStorage>;
    items: Record<string, PropertyItem>;
    history: PropertyRecord[];
    workshop?: WorkshopLedger;
    maintenance?: Maintenance;
}
export type PropertyAction = {
    type: 'PROPERTY_OPEN';
    actorId: 'world';
} | {
    type: 'PROPERTY_RELOCATE_CABINET';
    actorId: 'world';
} | {
    type: 'PROPERTY_TAKE';
    actorId: string;
    itemId: string;
    receiptId: string;
    quantity?: number;
} | {
    type: 'PROPERTY_STORE';
    actorId: string;
    itemId: string;
    storageId: string;
    receiptId: string;
} | {
    type: 'PROPERTY_HANDOVER';
    actorId: string;
    recipientId: string;
    itemId: string;
    receiptId: string;
} | {
    type: 'PROPERTY_GIFT';
    actorId: string;
    recipientId: string;
    itemId: string;
    receiptId: string;
} | {
    type: 'PROPERTY_RELEASE';
    actorId: string;
    itemId: string;
    receiptId: string;
};
/** Storages and the opening inventory are derived from the canonical H2b layout
 * (private rooms + kitchen landmark). Scenario values, not product truth. */
export declare function propertyProfile(s: DomainStateV2): {
    profileId: "house-at-courtyard-property-v1";
    storages: Record<string, PropertyStorage>;
    items: Record<string, PropertyItem>;
} | null;
export declare function prepareOpenProperty(s: DomainStateV2, a: PropertyAction): Change;
export declare function preparePropertyAction(s: DomainStateV2, a: PropertyAction): Change;
export declare function applyPropertyEvent(s: DomainStateV2, type: 'PropertyOpenedV1' | 'PropertyChangedV1' | 'PropertyCabinetRelocatedV1', p: Record<string, any>): void;
export declare function actionFromPropertyRecord(r: PropertyRecord): PropertyAction;
export declare function validateProperty(s: DomainStateV2): void;
