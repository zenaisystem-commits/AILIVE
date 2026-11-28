import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
export declare const CONTACT_HELP_POLICY_VERSION: 1;
export interface VerifiedHelpChoice {
    counterpartId: string;
    points: number;
    rootEventId: string | null;
}
export interface ContactHelpChoice {
    model: 'DirectHelpContactChoiceV1' | 'SocialHelpConsequenceChoiceV1';
    policyEventId: string;
    at: number;
    senderId: string;
    baselineRecipientId: string;
    recipientId: string;
    candidateCount: number;
    appliedPoints: number;
    rootEventId: string;
}
/** No retroactive effect: only help fulfilled AFTER both opt-ins. Uses exactly
 * one latest proven root per directed pair, thus not a cumulative reward loop.
 * Receiving help is not equivalent to having performed it, nor to hearsay.
 */
export declare function verifiedHelpChoice(s: WorldState, ownerId: string, counterpartId: string, at: number): VerifiedHelpChoice;
/** Only ranks the candidates already accepted by communication's original rules.
 * Policy is inert for zero or one candidate. Ties stay deterministic by ID.
 */
export declare function chooseDirectHelpContact(s: WorldState, agent: AgentRuntime, at: number): ContactHelpChoice | null;
export declare function prepareContactHelpPolicyEnable(s: WorldState): Change;
export declare function validateContactHelpPolicyEvent(s: WorldState, e: DomainEvent): void;
export declare function validateContactHelpPolicyState(s: WorldState): void;
