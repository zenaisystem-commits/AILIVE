/** Life First L3: portable, deterministic *intent policy*, not a source of world facts.
 * The SDK verifies all inventory, proximity, availability and consent changes.
 * Subjective relationships are supplied by the actor-bound reader, never public state.
 */
import type { FoodAmounts, FoodRecord, FoodOffer } from './domain-life.js';
type Tile = {
    x: number;
    y: number;
};
export interface SocialFoodActor {
    id: string;
    tile: Tile | null;
    goal: Tile | null;
    inTransit: boolean;
    hunger: number;
    inventory: FoodAmounts;
    minute: number;
    relationship?: {
        inclination?: number;
        familiarity?: number;
        expectation?: number;
    } | null;
}
export interface SocialFoodIdea {
    recipientId: string;
    food: 'bread' | 'apple';
    score: number;
}
export interface FoodSharingObservation {
    giver: SocialFoodActor;
    recipients: SocialFoodActor[];
    history?: FoodRecord[];
    offers?: Record<string, FoodOffer>;
}
/** A small, bounded preference learnt exclusively from accepted/declined real offers.
 * It is not a forged relationship mutation. Relationship values remain actor-owned.
 */
export declare function foodExperienceModifier(giverId: string, recipientId: string, history?: FoodRecord[]): number;
/** Offer food the actor already owns; a recipient retains the right to decline. */
export declare function proposeFoodSharing(o: FoodSharingObservation): SocialFoodIdea | null;
/** A *third* option: fetch food for somebody else, provided both are already
 * next to the shared fridge. The host must still submit LIFE_TAKE, followed by
 * a separate LIFE_OFFER and the recipient's independent LIFE_RESPOND.
 * There is deliberately no remote inventory transfer or pantry restocking.
 */
export declare function proposePantryAid(o: FoodSharingObservation & {
    fridge: {
        x: number;
        y: number;
        stock: FoodAmounts;
    };
}): SocialFoodIdea | null;
export declare function respondToFoodOffer({ receiver, offer, giver, relationship, history }: {
    receiver: SocialFoodActor;
    offer: FoodOffer;
    giver: SocialFoodActor;
    relationship: SocialFoodActor['relationship'];
    history?: FoodRecord[];
}): 'ACCEPT' | 'DECLINE' | null;
export {};
