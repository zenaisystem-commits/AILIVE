/** A2a: minimal, opt-in money ledger inside the canonical WorldStore.
 * This is deliberately NOT an invoice engine or a source of autonomous revenue.
 * Opening balances are a declared simulation fixture; after opening, every
 * movement is a zero-sum, host-authorized capital investment in integer cents.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const ECONOMY_PROFILE_V1 = "architecture-studio-founding-v1";
export declare const ECONOMY_OPENING_CENTS = 100000;
export interface EconomyTransferV1 {
    id: string;
    from: 'founder';
    to: 'studio';
    amountCents: number;
    purpose: 'FOUNDING_CAPITAL';
    simMinute: number;
}
export interface EconomyStateV1 {
    schemaVersion: 1;
    profileId: typeof ECONOMY_PROFILE_V1;
    currency: 'EUR';
    initialSupplyCents: number;
    balances: Record<'founder' | 'studio', number>;
    transfers: EconomyTransferV1[];
}
export type EconomyAction = {
    type: 'ECONOMY_OPEN';
    actorId: 'world';
} | {
    type: 'ECONOMY_INVEST_CAPITAL';
    actorId: 'world';
    investmentId: string;
    amountCents: number;
};
export declare function prepareEconomyAction(s: DomainStateV2, a: EconomyAction): Change;
export declare function applyEconomyEvent(s: DomainStateV2, type: 'EconomyOpenedV1' | 'EconomyCapitalInvestedV1', p: Record<string, any>): void;
export declare function validateEconomy(s: DomainStateV2): void;
