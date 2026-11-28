import { Action, Change, WorldState } from './types.js';
type SocialAction = Extract<Action, {
    type: 'SHARE_SHIFT' | 'INTERPRET' | 'RELAY_CLAIM' | 'REQUEST_HELP' | 'RESPOND_HELP';
}>;
/** P0.3 seed work shifts repeat daily even though only the first instance lives in obligations. */
/** Seed shifts are recurring commitments from initialization, not from scheduler activation. */
export declare function hasCalendarConflict(state: WorldState, ownerId: string, startsAt: number, endsAt: number, exceptId?: string, exceptInvitationId?: string): boolean;
export declare function isSocialAction(a: Action): a is SocialAction;
export declare function prepareSocial(state: WorldState, a: SocialAction): Change[];
export declare function socialExpirations(state: WorldState, toMinute: number): Change[];
/** Read-only and holder-filtered: never retrieve someone else's private memory for this agent. */
export declare function recall(state: WorldState, holderId: string, { subjectId, limit }?: {
    subjectId?: string;
    limit?: number;
}): {
    knowledge: {
        chain: string[];
        id: string;
        holderId: import("./types.js").PersonId;
        claimId: string;
        sourcePersonId: import("./types.js").PersonId;
        sourceKnowledgeId: string | null;
        rootEvidenceId: string;
        receivedAt: number;
        confidence: number;
        mode: "SELF_REPORT" | "INTERPRETATION" | "HEARD";
    };
    claim: {
        id: string;
        kind: import("./types.js").SocialClaimKind;
        subjectId: import("./types.js").PersonId;
        obligationId?: string;
        tag?: import("./types.js").InterpretTag;
        authoredBy: import("./types.js").PersonId;
        evidenceId: string;
        createdAt: number;
    };
}[];
/** Transparent local choice. This is NOT a language model or a psychological realism claim. */
export declare function suggestHelpResponse(state: WorldState, actorId: string, requestId: string): 'ACCEPTED' | 'DECLINED' | 'COUNTER';
/** Same evaluation as the planner, with an owner-bound causal trace. Reading it
 * never records an experience or grants access to another person's memories. */
export declare function explainHelpResponse(state: WorldState, actorId: string, requestId: string): {
    model: "HelpDecision";
    schemaVersion: 1;
    ruleVersion: 1;
    personId: string;
    requestId: string;
    at: number;
    response: "ACCEPTED" | "DECLINED" | "COUNTER";
    calendarConflict: boolean;
    thresholds: {
        accept: number;
        counter: number;
    };
    baselineUtility: number;
    utility: number;
    terms: {
        trust: number;
        sympathy: number;
        social: number;
        stress: number;
        expectation: number;
        development: number;
    };
    memory: {
        score: number;
        evidenceIds: string[];
    };
    developmentEvidenceIds: string[];
    explanation: string;
};
export {};
