import type { Change } from './types.js';
import type { DomainStateV2 } from './domain-v2.js';
export interface HousingUnit {
    buildingId: string;
    roomId: string;
    bedId: string;
    doorId: string;
}
export type RoomAnswerReason = 'FAMILIAR_CONTACT_AND_PRIVATE_ROOM' | 'NEEDS_MORE_CONTACT';
export interface RoomAnswer {
    at: number;
    reason: RoomAnswerReason;
}
export interface HousingOffer {
    id: string;
    prospectId: string;
    contactId: string;
    unit: HousingUnit;
    offeredBy: string;
    offeredAt: number;
    expiresAt: number;
    status: 'HELD' | 'RELEASED' | 'DECLINED' | 'OCCUPIED';
    releasedAt: null | number;
    answer?: RoomAnswer;
}
export interface ResidentialHousingLedger {
    schemaVersion: 1;
    offers: HousingOffer[];
}
export type ResidentialHousingAction = {
    type: 'RESIDENCE_ROOM_OFFER';
    actorId: string;
    prospectId: string;
    buildingId: string;
    roomId: string;
} | {
    type: 'RESIDENCE_ROOM_RELEASE';
    actorId: string;
    offerId: string;
};
export declare const P07_ROOM_SITE: Readonly<{
    unit: Readonly<HousingUnit>;
    room: Readonly<{
        x: 25;
        y: 3;
        w: 10;
        h: 10;
    }>;
    door: Readonly<{
        x: 34;
        y: 9;
    }>;
    bed: Readonly<{
        x: 28;
        y: 6;
    }>;
    wardrobe: Readonly<{
        x: 31;
        y: 4;
    }>;
}>;
export declare const ROOM_REPLY_DELAY = 30;
export declare function eligibleHousingUnits(s: DomainStateV2): HousingUnit[];
export declare function housingSite(s: DomainStateV2, unit: HousingUnit): {
    contextId: string;
    unit: Readonly<HousingUnit>;
    room: Readonly<{
        x: 25;
        y: 3;
        w: 10;
        h: 10;
    }>;
    door: Readonly<{
        x: 34;
        y: 9;
    }>;
    bed: Readonly<{
        x: 28;
        y: 6;
    }>;
    wardrobe: Readonly<{
        x: 31;
        y: 4;
    }>;
} | {
    room: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    door: {
        x: number;
        y: number;
    };
    contextId: string;
    unit: {
        buildingId: string;
        roomId: string;
        bedId: string;
        doorId: string;
    };
    bed: {
        x: number;
        y: number;
    };
    wardrobe: {
        x: number;
        y: number;
    };
    pantry: {
        x: number;
        y: number;
    };
    care: {
        w: number;
        h: number;
        doorId: string;
        fixtures: {
            TOILET: {
                x: number;
                y: number;
            };
            SHOWER: {
                x: number;
                y: number;
            };
        };
        x: number;
        y: number;
        id: string;
    };
} | null;
export declare const liveHousingOffers: (s: DomainStateV2) => HousingOffer[];
export declare const occupiedHousing: (s: DomainStateV2) => HousingOffer[];
export declare function supportedHousingProspects(s: DomainStateV2, { renewAfterDecline }?: {
    renewAfterDecline?: boolean | undefined;
}): import("./domain-residency-prospects.js").ResidentProspect[];
export declare function needsCottage(s: DomainStateV2, prospectId?: string): boolean;
export declare function housingBuildFinance(s: DomainStateV2): {
    costCents: number;
    reserveCents: number;
    balanceCents: number;
};
export declare function canFundHousingBuild(s: DomainStateV2): boolean;
export declare function prepareResidentialHousing(s: DomainStateV2, a: ResidentialHousingAction): Change;
export declare function applyResidentialHousing(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateResidentialHousing(s: DomainStateV2): void;
