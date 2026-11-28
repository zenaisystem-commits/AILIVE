export { GARDEN_EXPORT_UNIT_CENTS_V1, gardenExportedUnits, gardenExportIncome, gardenJobs, gardenActorJob, gardenPlotJob } from './domain-garden-state.js';
/** Event-sourced kitchen garden. A resident may preserve one harvested
 * vegetable portion as one planting seed; irrigation remains outside scope.
 * Historical V1 events remain unchanged and replay with their original effects.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const GARDEN_START_SEEDS = 6;
export declare const GARDEN_GROWTH_MINUTES = 2880;
export declare const GARDEN_TEND_DELAY_MINUTES = 30;
export declare const GARDEN_YIELD = 4;
export declare const GARDEN_FOOD_RELIEF = 28;
export declare const GARDEN_WORK_MINUTES: {
    readonly PLANT: 10;
    readonly TEND: 5;
    readonly HARVEST: 12;
};
/** Versioned, deterministic crop profiles; game balance, not real horticulture. */
export declare const GARDEN_CROPS: {
    readonly lettuce: {
        readonly name: "Pflücksalat";
        readonly growth: 1440;
        readonly tendDelay: 20;
        readonly yield: 3;
        readonly work: {
            readonly PLANT: 6;
            readonly TEND: 4;
            readonly HARVEST: 6;
        };
    };
    readonly radish: {
        readonly name: "Radieschen";
        readonly growth: 1800;
        readonly tendDelay: 30;
        readonly yield: 4;
        readonly work: {
            readonly PLANT: 8;
            readonly TEND: 4;
            readonly HARVEST: 8;
        };
    };
    readonly carrot: {
        readonly name: "Karotten";
        readonly growth: 2880;
        readonly tendDelay: 60;
        readonly yield: 5;
        readonly work: {
            readonly PLANT: 10;
            readonly TEND: 6;
            readonly HARVEST: 12;
        };
    };
    readonly tomato: {
        readonly name: "Tomaten";
        readonly growth: 4320;
        readonly tendDelay: 90;
        readonly yield: 7;
        readonly work: {
            readonly PLANT: 12;
            readonly TEND: 10;
            readonly HARVEST: 15;
        };
    };
    readonly potato: {
        readonly name: "Kartoffeln";
        readonly growth: 5760;
        readonly tendDelay: 120;
        readonly yield: 8;
        readonly work: {
            readonly PLANT: 14;
            readonly TEND: 8;
            readonly HARVEST: 18;
        };
    };
    readonly pepper: {
        readonly name: "Paprika";
        readonly growth: 5040;
        readonly tendDelay: 90;
        readonly yield: 6;
        readonly work: {
            readonly PLANT: 12;
            readonly TEND: 9;
            readonly HARVEST: 14;
        };
    };
    readonly spinach: {
        readonly name: "Spinat";
        readonly growth: 2160;
        readonly tendDelay: 30;
        readonly yield: 5;
        readonly work: {
            readonly PLANT: 7;
            readonly TEND: 5;
            readonly HARVEST: 8;
        };
    };
    readonly cucumber: {
        readonly name: "Gurken";
        readonly growth: 3960;
        readonly tendDelay: 90;
        readonly yield: 8;
        readonly work: {
            readonly PLANT: 12;
            readonly TEND: 11;
            readonly HARVEST: 14;
        };
    };
    readonly onion: {
        readonly name: "Zwiebeln";
        readonly growth: 3600;
        readonly tendDelay: 60;
        readonly yield: 6;
        readonly work: {
            readonly PLANT: 9;
            readonly TEND: 5;
            readonly HARVEST: 12;
        };
    };
    readonly zucchini: {
        readonly name: "Zucchini";
        readonly growth: 4680;
        readonly tendDelay: 120;
        readonly yield: 9;
        readonly work: {
            readonly PLANT: 13;
            readonly TEND: 12;
            readonly HARVEST: 17;
        };
    };
    readonly peas: {
        readonly name: "Erbsen";
        readonly growth: 3240;
        readonly tendDelay: 60;
        readonly yield: 6;
        readonly work: {
            readonly PLANT: 9;
            readonly TEND: 8;
            readonly HARVEST: 11;
        };
    };
    readonly strawberry: {
        readonly name: "Erdbeeren";
        readonly growth: 5400;
        readonly tendDelay: 90;
        readonly yield: 7;
        readonly work: {
            readonly PLANT: 12;
            readonly TEND: 10;
            readonly HARVEST: 16;
        };
    };
};
export type CropId = keyof typeof GARDEN_CROPS;
/** Abstract hunger relief per portion, not nutritional/medical data. V1 is replay-stable. */
export declare const PRODUCE_RELIEF_V1: Readonly<Record<CropId, number>>;
export type ProduceStock = Partial<Record<CropId, number>>;
/** V1 recipes are immutable replay contracts. One batch is one meal. */
export declare const GARDEN_RECIPES_V1: Readonly<{
    salad: Readonly<{
        name: "Gemischter Salat";
        ingredients: readonly ["lettuce", "tomato", "cucumber"];
    }>;
    vegetablePan: Readonly<{
        name: "Gemüsepfanne";
        ingredients: readonly ["pepper", "zucchini", "onion"];
    }>;
    potatoSoup: Readonly<{
        name: "Kartoffelsuppe";
        ingredients: readonly ["potato", "carrot", "onion"];
    }>;
    peaStew: Readonly<{
        name: "Erbseneintopf";
        ingredients: readonly ["peas", "carrot"];
    }>;
    spinachPotato: Readonly<{
        name: "Spinat mit Kartoffeln";
        ingredients: readonly ["spinach", "potato"];
    }>;
    radishSalad: Readonly<{
        name: "Radieschensalat";
        ingredients: readonly ["radish", "lettuce"];
    }>;
}>;
/** Additive catalogue: original recipe definitions and historical receipts stay immutable. */
export declare const GARDEN_RECIPES: Readonly<{
    tomatoOnion: Readonly<{
        name: "Tomaten-Zwiebel-Salat";
        ingredients: readonly ["tomato", "onion"];
    }>;
    cucumberRadish: Readonly<{
        name: "Gurken-Radieschen-Salat";
        ingredients: readonly ["cucumber", "radish"];
    }>;
    strawberrySalad: Readonly<{
        name: "Erdbeer-Blattsalat";
        ingredients: readonly ["strawberry", "lettuce"];
    }>;
    zucchiniTomato: Readonly<{
        name: "Zucchini-Tomaten-Pfanne";
        ingredients: readonly ["zucchini", "tomato"];
    }>;
    peaSpinach: Readonly<{
        name: "Erbsen-Spinat-Bowl";
        ingredients: readonly ["peas", "spinach"];
    }>;
    pepperOnion: Readonly<{
        name: "Paprika-Zwiebel-Pfanne";
        ingredients: readonly ["pepper", "onion"];
    }>;
    salad: Readonly<{
        name: "Gemischter Salat";
        ingredients: readonly ["lettuce", "tomato", "cucumber"];
    }>;
    vegetablePan: Readonly<{
        name: "Gemüsepfanne";
        ingredients: readonly ["pepper", "zucchini", "onion"];
    }>;
    potatoSoup: Readonly<{
        name: "Kartoffelsuppe";
        ingredients: readonly ["potato", "carrot", "onion"];
    }>;
    peaStew: Readonly<{
        name: "Erbseneintopf";
        ingredients: readonly ["peas", "carrot"];
    }>;
    spinachPotato: Readonly<{
        name: "Spinat mit Kartoffeln";
        ingredients: readonly ["spinach", "potato"];
    }>;
    radishSalad: Readonly<{
        name: "Radieschensalat";
        ingredients: readonly ["radish", "lettuce"];
    }>;
}>;
export type GardenRecipeId = keyof typeof GARDEN_RECIPES;
export declare const GARDEN_COOK_TIMES: Readonly<Record<GardenRecipeId, readonly [number, number]>>;
export interface CookingSession {
    actorId: string;
    recipeId: GardenRecipeId;
    tile: {
        x: number;
        y: number;
    };
    startedAt: number;
    lastAt: number;
    workedMinutes: number;
}
export declare const cookingPhase: (u: CookingSession) => "PREPARE" | "COOK";
export declare function unreservedProduce(g: Pick<GardenState, 'produce' | 'stored' | 'cooking'>): {
    produce: {
        lettuce?: number | undefined;
        radish?: number | undefined;
        carrot?: number | undefined;
        tomato?: number | undefined;
        potato?: number | undefined;
        pepper?: number | undefined;
        spinach?: number | undefined;
        cucumber?: number | undefined;
        onion?: number | undefined;
        zucchini?: number | undefined;
        peas?: number | undefined;
        strawberry?: number | undefined;
    } | undefined;
    stored: number;
};
export declare const gardenRecipeRelief: (id: GardenRecipeId) => number;
export declare function availableGardenRecipes(g: Pick<GardenState, 'produce' | 'stored'>, hunger: number): GardenRecipeId[];
/** A bounded, per-resident variety preference. Availability and reserve remain hard gates. */
export declare function chooseGardenRecipe(g: Pick<GardenState, 'produce' | 'stored' | 'records'>, hunger: number, actorId: string, canUse?: (id: GardenRecipeId) => boolean): GardenRecipeId | undefined;
export declare const gardenCropId: (p: GardenPlot, previous?: boolean) => CropId | undefined;
export declare const gardenCrop: (p: GardenPlot, previous?: boolean) => {
    readonly name: "Pflücksalat";
    readonly growth: 1440;
    readonly tendDelay: 20;
    readonly yield: 3;
    readonly work: {
        readonly PLANT: 6;
        readonly TEND: 4;
        readonly HARVEST: 6;
    };
} | {
    readonly name: "Radieschen";
    readonly growth: 1800;
    readonly tendDelay: 30;
    readonly yield: 4;
    readonly work: {
        readonly PLANT: 8;
        readonly TEND: 4;
        readonly HARVEST: 8;
    };
} | {
    readonly name: "Karotten";
    readonly growth: 2880;
    readonly tendDelay: 60;
    readonly yield: 5;
    readonly work: {
        readonly PLANT: 10;
        readonly TEND: 6;
        readonly HARVEST: 12;
    };
} | {
    readonly name: "Tomaten";
    readonly growth: 4320;
    readonly tendDelay: 90;
    readonly yield: 7;
    readonly work: {
        readonly PLANT: 12;
        readonly TEND: 10;
        readonly HARVEST: 15;
    };
} | {
    readonly name: "Kartoffeln";
    readonly growth: 5760;
    readonly tendDelay: 120;
    readonly yield: 8;
    readonly work: {
        readonly PLANT: 14;
        readonly TEND: 8;
        readonly HARVEST: 18;
    };
} | {
    readonly name: "Paprika";
    readonly growth: 5040;
    readonly tendDelay: 90;
    readonly yield: 6;
    readonly work: {
        readonly PLANT: 12;
        readonly TEND: 9;
        readonly HARVEST: 14;
    };
} | {
    readonly name: "Spinat";
    readonly growth: 2160;
    readonly tendDelay: 30;
    readonly yield: 5;
    readonly work: {
        readonly PLANT: 7;
        readonly TEND: 5;
        readonly HARVEST: 8;
    };
} | {
    readonly name: "Gurken";
    readonly growth: 3960;
    readonly tendDelay: 90;
    readonly yield: 8;
    readonly work: {
        readonly PLANT: 12;
        readonly TEND: 11;
        readonly HARVEST: 14;
    };
} | {
    readonly name: "Zwiebeln";
    readonly growth: 3600;
    readonly tendDelay: 60;
    readonly yield: 6;
    readonly work: {
        readonly PLANT: 9;
        readonly TEND: 5;
        readonly HARVEST: 12;
    };
} | {
    readonly name: "Zucchini";
    readonly growth: 4680;
    readonly tendDelay: 120;
    readonly yield: 9;
    readonly work: {
        readonly PLANT: 13;
        readonly TEND: 12;
        readonly HARVEST: 17;
    };
} | {
    readonly name: "Erbsen";
    readonly growth: 3240;
    readonly tendDelay: 60;
    readonly yield: 6;
    readonly work: {
        readonly PLANT: 9;
        readonly TEND: 8;
        readonly HARVEST: 11;
    };
} | {
    readonly name: "Erdbeeren";
    readonly growth: 5400;
    readonly tendDelay: 90;
    readonly yield: 7;
    readonly work: {
        readonly PLANT: 12;
        readonly TEND: 10;
        readonly HARVEST: 16;
    };
} | {
    name: string;
    growth: number;
    tendDelay: number;
    yield: number;
    work: {
        readonly PLANT: 10;
        readonly TEND: 5;
        readonly HARVEST: 12;
    };
};
export declare function selectGardenCrop(p: GardenPlot, plots: GardenPlot[], foodUnits: number, recent?: readonly GardenRecord[], allowed?: readonly CropId[], stock?: ProduceStock): CropId;
export interface GardenPlot {
    cropCycle?: 'A' | 'B' | 'adaptive';
    selectedCrop?: CropId;
    id: string;
    x: number;
    y: number;
    contextId: 'park';
    plantedAt: number | null;
    tendedAt: number | null;
    harvested: number;
}
export interface GardenJob {
    seedKind?: 'typed' | 'generic';
    selectedCrop?: CropId;
    actorId: string | null;
    plotId: string;
    phase: 'PLANT' | 'TEND' | 'HARVEST' | 'DELIVER';
    assignedAt: number;
    carried: number;
    workedMinutes: number;
    observedAt: number | null;
}
export interface GardenRecord {
    id: string;
    type: 'WORKED' | 'PLANTED' | 'TENDED' | 'PICKED' | 'STORED' | 'ATE' | 'SEED_SAVED' | 'RELEASED' | 'HANDOVER' | 'EXPORTED';
    actorId: string;
    plotId: string | null;
    minute: number;
    quantity: number;
    cropId?: CropId;
    recipeId?: GardenRecipeId;
}
export interface GardenArchive {
    /** Total number of archived records. These records remain in the SQLite journal. */
    count: number;
    lastMinute: number;
    planted: number;
    picked: number;
    stored: number;
    ate: number;
    saved: number;
    harvestedUnits?: number;
    produce?: ProduceStock;
    cookedExtra?: number;
    exported?: number;
}
export declare const GARDEN_ARCHIVE_AT = 384;
export declare const GARDEN_ARCHIVE_BATCH = 256;
export declare const GARDEN_EXPORT_MAX_UNITS_V1 = 4;
export declare const gardenRecordCount: (g: GardenState) => number;
export interface GardenState {
    schemaVersion: 1;
    openedAt: number;
    initialSeeds: number;
    seeds: number;
    plots: GardenPlot[];
    job: GardenJob | null;
    harvested: number;
    stored: number;
    consumed: number;
    records: GardenRecord[];
    archived?: GardenArchive;
    produce?: ProduceStock;
    cooking?: {
        session: CookingSession | null;
    };
    advanced?: {
        jobs: GardenJob[];
        seedStock: ProduceStock;
    };
}
export type GardenAction = {
    type: 'GARDEN_ARCHIVE';
    actorId: 'world';
} | {
    type: 'GARDEN_OPEN';
    actorId: 'world';
    trackProduce?: true;
    plots: {
        id: string;
        x: number;
        y: number;
        contextId: 'park';
        cropCycle?: 'A' | 'B' | 'adaptive';
    }[];
} | {
    type: 'GARDEN_COOK_ENABLE';
    actorId: 'world';
} | {
    type: 'GARDEN_ADVANCED_ENABLE';
    actorId: 'world';
} | {
    type: 'GARDEN_COOK_EAT' | 'GARDEN_COOK_START';
    actorId: string;
    recipeId: GardenRecipeId;
} | {
    type: 'GARDEN_COOK_STEP' | 'GARDEN_COOK_CANCEL';
    actorId: string;
} | {
    type: 'GARDEN_EXPORT';
    actorId: string;
    cropId: CropId;
    quantity: number;
} | {
    type: 'GARDEN_ASSIGN';
    actorId: string;
    plotId: string;
} | {
    type: 'GARDEN_HANDOVER';
    actorId: string;
    recipientId: string;
} | {
    type: 'GARDEN_STEP' | 'GARDEN_RELEASE' | 'GARDEN_EAT' | 'GARDEN_SAVE_SEED';
    actorId: string;
};
export declare const gardenFreeSeeds: (g: GardenState) => number;
export declare function gardenGenericFree(g: GardenState): number;
export declare function gardenTypedFree(g: GardenState, id: CropId): number;
export declare function gardenPlotPhase(p: GardenPlot, minute: number, seeds: number): 'PLANT' | 'TEND' | 'HARVEST' | null;
export declare function prepareGardenAction(s: DomainStateV2, a: GardenAction): Change;
export declare function applyGardenEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateGarden(s: DomainStateV2): void;
