/** Canonical domain water rules; extracted without changing rules. */
import type { WaterState } from './domain-water.js';
export declare const WATER_CATCHMENT_SUMMARY = "Regenwasserzulauf am Gemeinschaftsbrunnen";
export declare function waterFlow(w: WaterState, installed?: boolean): {
    rechargePerDay: number;
    maxExtractionPerDay: number;
};
