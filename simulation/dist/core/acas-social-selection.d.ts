import { evaluateActionChoices } from './acas-choice.js';
import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
export declare const ACAS_SOCIAL_SELECTION_EVENTS: Set<string>;
export declare const ACAS_SOCIAL_MODEL: "ACAS_SOCIAL_SELECTION_V1";
export type AcasSocialSelectionProof = {
    contractVersion: 1;
    model: typeof ACAS_SOCIAL_MODEL;
    actorId: string;
    at: number;
    decision: NonNullable<ReturnType<typeof evaluateActionChoices>>;
    permitsLonelinessInitiation: boolean;
    availability: 'FREE' | 'BUSY';
};
export declare function prepareAcasSocialSelectionEnable(state: WorldState): Change;
/** Compute against the post-scheduler-step actor preview, not a stale pre-step agent.
 * This is never stored as a second authoritative world state.
 */
export declare function planAcasSocialSelection(state: WorldState, agent: AgentRuntime, at: number): AcasSocialSelectionProof | null;
/** Only suppress a *new loneliness initiation*. Replies, deliveries, repair and
 * event follow-ups are not ACAS-3 actions and must remain unchanged.
 * Contact authorization still belongs to planCommunication and its validators.
 */
export declare function applyAcasSocialSelection(changes: readonly Change[], proof: AcasSocialSelectionProof | null, policyEnabled?: boolean): Change[];
export declare function validateAcasSocialSelectionEvent(state: WorldState, event: DomainEvent): void;
export declare function validateAcasSocialSelectionState(state: WorldState): void;
