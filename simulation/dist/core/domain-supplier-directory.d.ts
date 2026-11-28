/** P15: Authored external counterparties in the existing simulation scenario.
 * The directory is NOT a physical merchant NPC, a stock ledger, an arrival,
 * or an inventory transfer. Offers are bounded, non-binding supplier claims.
 * This deterministic policy is pure and shared by command and replay validation.
 */
export type SupplierCategory = 'general' | 'building' | 'tools' | 'furnishings' | 'food';
export type SupplierOutcome = 'DECLINED' | 'UNAVAILABLE' | 'QUOTED';
export interface SupplierQuoteV1 {
    item: string;
    maximumUnits: number;
    unitPriceCents: number;
    expiresAt: number;
}
export interface SupplierResponseV1 {
    proposalId: string;
    supplierId: string;
    respondedAt: number;
    outcome: SupplierOutcome;
    quote: SupplierQuoteV1 | null;
}
interface SupplierProfile {
    id: string;
    category: SupplierCategory;
    item: string;
    maximumUnits: number;
    priceCents: number;
    acceptance: number;
}
export declare const SUPPLIER_DIRECTORY_V1: Readonly<Record<SupplierCategory, Readonly<SupplierProfile>>>;
export declare const SUPPLIER_RESPONSE_DELAY_MINUTES = 45;
export declare function supplierResponseFor(input: {
    worldId: string;
    proposalId: string;
    category: SupplierCategory;
    searchedAt: number;
    respondedAt: number;
}): SupplierResponseV1;
export {};
