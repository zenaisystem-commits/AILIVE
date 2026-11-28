export interface PlotTile {
    x: number;
    y: number;
}
export interface BuildSite {
    areaId: 'courtyard-commons';
    x: number;
    y: number;
    w: number;
    h: number;
    wallTiles: PlotTile[];
    doorTile: PlotTile;
    storageTile: PlotTile;
    workTile: PlotTile;
}
export interface ConstructionBlueprint {
    id: string;
    code: string;
    label: string;
    buildingLabel: string;
    kind: 'STORAGE' | 'WORKSHOP' | 'MARKET' | 'RESIDENCE' | 'PUBLIC_SPACE';
    services: readonly BuildingService[];
    civicStyle?: 'GATHERING' | 'SHELTER';
    production?: Readonly<{
        recipeIds: readonly string[];
        offset: PlotTile;
    }>;
    w: number;
    h: number;
    materials: Readonly<{
        planks: number;
    }>;
    unitPriceCents: number;
    costCents: number;
    deliveryMinutes: number;
    workMinutes: number;
}
export type BuildingService = {
    kind: 'SHARED_STORAGE';
} | {
    kind: 'PAID_WORK';
    dailyOffers: number;
    offset: PlotTile;
} | {
    kind: 'DWELLING';
} | {
    kind: 'FOOD_RETAIL';
    stockCapacity: number;
    seller: PlotTile;
    counter: PlotTile;
    delivery: PlotTile;
};
export declare const CONSTRUCTION_PARCELS: readonly Readonly<{
    id: string;
    label: string;
    x: number;
    y: number;
}>[];
export declare const CONSTRUCTION_BLUEPRINTS: readonly Readonly<ConstructionBlueprint>[];
export declare const blueprintById: (id: string) => Readonly<ConstructionBlueprint> | undefined;
export declare const parcelById: (id: string) => Readonly<{
    id: string;
    label: string;
    x: number;
    y: number;
}> | undefined;
export declare function constructionSite(recipe: Readonly<ConstructionBlueprint>, parcel: PlotTile): BuildSite;
export declare const YARD_SHED_BLUEPRINT_V1: Readonly<{
    x: number;
    y: number;
    w: number;
    h: number;
    wallTiles: PlotTile[];
    doorTile: PlotTile;
    storageTile: PlotTile;
    workTile: PlotTile;
    id: string;
    code: string;
    label: string;
    buildingLabel: string;
    kind: "STORAGE" | "WORKSHOP" | "MARKET" | "RESIDENCE" | "PUBLIC_SPACE";
    services: readonly BuildingService[];
    civicStyle?: "GATHERING" | "SHELTER";
    production?: Readonly<{
        recipeIds: readonly string[];
        offset: PlotTile;
    }>;
    materials: Readonly<{
        planks: number;
    }>;
    unitPriceCents: number;
    costCents: number;
    deliveryMinutes: number;
    workMinutes: number;
}>;
export declare const WORKSHOP_BLUEPRINT_ID: string;
export declare const MARKET_BLUEPRINT_ID: string;
export declare const COMMUNITY_SEATING_BLUEPRINT_ID: string;
export declare const COMMUNITY_PERGOLA_BLUEPRINT_ID: string;
export declare const PUBLIC_SPACE_BLUEPRINT_IDS: readonly string[];
export declare const COTTAGE_BLUEPRINT_ID: string;
export declare const GROCERY_BLUEPRINT_ID: string;
export declare const FIRST_PARCEL_ID = "hofmitte";
export declare const yardShedProposalSummary: (supplierProposalId: string) => string;
export declare const yardShedProposalId: (supplierProposalId: string) => string;
export declare function parseYardShedProposal(p: any): {
    proposalId: any;
    supplierProposalId: string;
    blueprintId: string;
} | null;
export declare function constructionProposal(recipe: Readonly<ConstructionBlueprint>, parcelId: string, supplierProposalId: string): {
    proposalId: string;
    summary: string;
};
export declare function parseConstructionProposal(p: any): {
    proposalId: string;
    blueprintId: string;
    districtId: string;
    parcelId: string;
    supplierProposalId: string;
    legacy: boolean;
    city: boolean;
} | {
    parcelId: string;
    legacy: boolean;
    proposalId: any;
    supplierProposalId: string;
    blueprintId: string;
} | null;
export declare function cottageFixtures(building: {
    id: string;
    footprint: PlotTile;
    doorId?: string;
}): {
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
};
export declare function buildingWorkstations(structures: readonly {
    id: string;
    blueprintId: string;
    footprint: PlotTile;
}[]): {
    structureId: string;
    contextId: string;
    dailyOffers: number;
    x: number;
    y: number;
}[];
/** Craft stations are discovered by capability, not structure names. */
export declare function buildingProductionStations(structures: readonly {
    id: string;
    blueprintId: string;
    footprint: PlotTile;
    storage?: {
        id: string;
    };
}[]): {
    structureId: string;
    storageId: string;
    contextId: string;
    x: number;
    y: number;
    recipeIds: string[];
}[];
export declare function buildingMarketSite(building: {
    blueprintId: string;
    footprint: PlotTile;
}): {
    contextId: "park";
    stockCapacity: number;
    seller: {
        x: number;
        y: number;
    };
    counter: {
        x: number;
        y: number;
    };
    delivery: {
        x: number;
        y: number;
    };
} | null;
export declare function siteContains(site: Pick<BuildSite, 'x' | 'y' | 'w' | 'h'>, tile: PlotTile): boolean;
export declare function sitesOverlap(a: Pick<BuildSite, 'x' | 'y' | 'w' | 'h'>, b: Pick<BuildSite, 'x' | 'y' | 'w' | 'h'>): boolean;
