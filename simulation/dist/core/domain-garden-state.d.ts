/** Canonical domain garden state; extracted without changing rules. */
import type { GardenState, GardenJob } from './domain-garden.js';
export declare const GARDEN_EXPORT_UNIT_CENTS_V1 = 150;
export declare function gardenExportedUnits(g?: GardenState | null): number;
export declare function gardenExportIncome(g?: GardenState | null): number;
/** Legacy journals retain their single job; advanced worlds use per-plot leases. */
export declare const gardenJobs: (g: GardenState | null | undefined) => GardenJob[];
export declare const gardenActorJob: (g: GardenState | null | undefined, id: string) => GardenJob | undefined;
export declare const gardenPlotJob: (g: GardenState | null | undefined, id: string) => GardenJob | undefined;
