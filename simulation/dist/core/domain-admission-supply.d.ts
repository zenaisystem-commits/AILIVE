import type { DomainStateV2 } from './domain-v2.js';
import type { LifeStateV2 } from './domain-life.js';
export declare function minimumDailyBasket(residents: number, prices: Record<'bread' | 'apple', number>): {
    bread: number;
    apple: number;
    cents: number;
} | null;
type SupplyEvidenceInput = Pick<DomainStateV2, 'household' | 'livelihood' | 'water' | 'garden' | 'simMinute'> & {
    care: DomainStateV2['houseCare'];
    life: (LifeStateV2 & {
        hunger: Record<string, number>;
    }) | undefined;
    residentCount: number;
};
/** Journal-derived supply check shared by admission and the public projection. */
export declare function projectAdmissionSupply({ household, livelihood, water, care, life, garden, simMinute, residentCount }: SupplyEvidenceInput): {
    phase: "MEASURING";
    waterCycles: number;
    blockers: string[];
    from?: undefined;
    to?: undefined;
    marketArrivals?: undefined;
    foodLoads?: undefined;
    waterLoads?: undefined;
    residents?: undefined;
    recurringIncomeCents?: undefined;
    mealsReplacementCents?: undefined;
    extraCents?: undefined;
} | {
    phase: "MEASURED";
    from: number;
    to: number;
    waterCycles: number;
    marketArrivals: number;
    foodLoads: number[];
    waterLoads: number[];
    residents: {
        [k: string]: {
            meals: number[];
            toilet: number[];
            showers: number;
        };
    };
    recurringIncomeCents: number;
    mealsReplacementCents: number;
    extraCents: number | null;
    blockers: string[];
} | null;
export declare function admissionSupply(s: DomainStateV2): {
    phase: "MEASURING";
    waterCycles: number;
    blockers: string[];
    from?: undefined;
    to?: undefined;
    marketArrivals?: undefined;
    foodLoads?: undefined;
    waterLoads?: undefined;
    residents?: undefined;
    recurringIncomeCents?: undefined;
    mealsReplacementCents?: undefined;
    extraCents?: undefined;
} | {
    phase: "MEASURED";
    from: number;
    to: number;
    waterCycles: number;
    marketArrivals: number;
    foodLoads: number[];
    waterLoads: number[];
    residents: {
        [k: string]: {
            meals: number[];
            toilet: number[];
            showers: number;
        };
    };
    recurringIncomeCents: number;
    mealsReplacementCents: number;
    extraCents: number | null;
    blockers: string[];
} | null;
export {};
