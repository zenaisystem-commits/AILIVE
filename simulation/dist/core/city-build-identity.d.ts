/** Canonical city build identity; extracted without changing rules. */
import type { ConstructionBlueprint } from './construction-catalog.js';
export declare const valid: (s: string) => boolean;
export declare function fingerprint(value: string): string;
export declare function cityBuildProposal(recipe: Readonly<ConstructionBlueprint>, districtId: string, parcelId: string, supplierProposalId: string): {
    proposalId: string;
    summary: string;
};
export declare function parseCityBuildProposal(p: {
    id: string;
    areaId: string;
    summary: string;
} | undefined | null): {
    proposalId: string;
    blueprintId: string;
    districtId: string;
    parcelId: string;
    supplierProposalId: string;
    legacy: boolean;
    city: boolean;
} | null;
