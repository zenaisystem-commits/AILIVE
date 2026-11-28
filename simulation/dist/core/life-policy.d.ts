/** Portable and deterministic L1 hunger policy. Pure advisory decisions only.
 * The WorldStore still validates location, ownership, availability and effects.
 * Does NOT assert that all NPCs know all food sources: the active fixture declares a shared kitchen known to the residents.
 */
import type { FoodAmounts } from './domain-life.js';
export interface FoodDecisionObservation {
    actorId: string;
    hunger: number;
    contextId: string;
    tile: {
        x: number;
        y: number;
    } | null;
    goal: {
        x: number;
        y: number;
    } | null;
    inTransit: boolean;
    inventory: FoodAmounts;
    fridge: {
        x: number;
        y: number;
        contextId: string;
        stock: FoodAmounts;
    };
}
export type FoodIntent = {
    type: 'LIFE_EAT' | 'LIFE_TAKE';
    food: 'bread' | 'apple';
    reason: 'OWNED_FOOD' | 'SHARED_PANTRY';
} | {
    type: 'MOVE_LOCAL';
    x: number;
    y: number;
    reason: 'KNOWN_SHARED_PANTRY';
};
export declare const FOOD_POLICY_THRESHOLD_V1 = 78;
export declare function decideFoodIntent(o: FoodDecisionObservation): FoodIntent | null;
