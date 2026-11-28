import type { Change } from './types.js';
import type { DomainStateV2 } from './domain-v2.js';
import type { RoomAnswer } from './domain-residential-housing.js';
export type RoomDecisionAction = {
    type: 'RESIDENCE_ROOM_REVIEW';
    actorId: 'world';
    offerId: string;
};
export interface RoomDecision {
    offerId: string;
    contactId: string;
    answer: RoomAnswer;
}
export declare function roomDecisionDue(s: DomainStateV2): RoomDecision | null;
export declare function prepareRoomDecision(s: DomainStateV2, a: RoomDecisionAction): Change;
/** One reducer invocation installs the person and their dependent registries.
 * The caller adds their normal scheduler tasks before validation and commit. */
export declare function applyRoomDecision(s: DomainStateV2, type: string, p: RoomDecision): void;
