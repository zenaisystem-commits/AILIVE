/** Read-only, actor-scoped social food evidence reconstructed from canonical
 * FoodRecord receipts. No invented thoughts or retrospective reasons.
 */
import type { LifeStateV1 } from './domain-life.js';
export interface FoodSocialEvidence {
    actorId: string;
    offers: Array<{
        offerId: string;
        counterpartId: string;
        direction: 'GIVEN' | 'RECEIVED';
        food: 'bread' | 'apple';
        offeredAt: number;
        resolvedAt: number | null;
        expiresAt?: number;
        outcome: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'WITHDRAWN';
        receiptIds: string[];
        transferred: boolean;
    }>;
    witnessedFoodActions: Array<{
        receiptId: string;
        kind: 'TAKE' | 'EAT';
        minute: number;
        food: 'bread' | 'apple';
    }>;
    shortage: {
        fridgeEmpty: boolean;
        breadRemaining: number;
        applesRemaining: number;
    };
}
export declare function projectFoodSocialEvidence(life: LifeStateV1 | null, actorId: string): FoodSocialEvidence | null;
