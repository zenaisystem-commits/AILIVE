export { COMMISSION_COUNT, WORKSTATIONS, workDeskForRevision, atSharedComputer, atPhysicalDesk } from './domain-workplace-state.js';
/** Outside digital commissions, worked at the actual shared desk.
 * No external NPC, invented goods, teleport or unverified attendance.
 * Income and contracts are committed in the same canonical world journal.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const COMMISSION_PAY_CENTS = 2400;
export declare const COMMISSION_MINUTES = 25;
export interface CommissionAuthorization {
    id: string;
    founderId: string;
    authorizedAt: number;
    expiresAt: number;
}
export declare const WORK_DESK: Readonly<{
    x: 48;
    y: 11;
}>;
export interface Commission {
    id: string;
    actorId: string;
    acceptedAt: number;
    lastCreditedAt: number;
    creditedMinutes: number;
    authorization?: CommissionAuthorization;
}
export interface CommissionReceipt extends Commission {
    completedAt: number;
    payCents: number;
}
export interface LivelihoodState {
    schemaVersion: 1;
    initialOffers: number;
    availableOffers: number;
    payCents: number;
    requiredMinutes: number;
    earnedCents: number;
    active: Commission | null;
    completed: CommissionReceipt[];
    authorization?: CommissionAuthorization;
    recurring?: {
        day: number;
        archivedCompleted: number;
        dailyOffers?: number;
        additionalOffers?: number;
    };
}
export type LivelihoodAction = {
    type: 'LIVELIHOOD_OPEN' | 'LIVELIHOOD_RENEW';
    actorId: 'world';
} | {
    type: 'LIVELIHOOD_ACCEPT' | 'LIVELIHOOD_AUTHORIZE';
    actorId: string;
} | {
    type: 'LIVELIHOOD_CLAIM';
    actorId: string;
    authorizationId: string;
} | {
    type: 'LIVELIHOOD_OBSERVE' | 'LIVELIHOOD_OBSERVE_V2' | 'LIVELIHOOD_CANCEL' | 'LIVELIHOOD_AUTH_EXPIRE';
    actorId: 'world';
};
export declare const livelihoodCompletionCount: (l?: LivelihoodState | null) => number;
export declare function commissionRenewalDue(l: LivelihoodState, minute: number): boolean;
export declare function commissionCanBeTaken(l: LivelihoodState, actorId: string, minute: number, walkMinutes?: number): boolean;
export declare function prepareLivelihoodAction(s: DomainStateV2, a: LivelihoodAction): Change;
export declare function applyLivelihoodEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateLivelihood(s: DomainStateV2): void;
