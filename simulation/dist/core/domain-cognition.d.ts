/** Journaled AI cognition trail.
 *
 * The external mind service (LLM layer in the Python backend) only *proposes*:
 * plans, reflections, dialogue, intentions and storyteller incidents. None of
 * these records changes a tile, a resource or a need. Each record proves which
 * provider/model produced which proposal (prompt/response hashes, token usage)
 * and whether the canonical world accepted the resulting action. The trail is
 * replay-safe: ids and minutes derive from the world state, never from the caller.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const COGNITION_KINDS: readonly ["PLAN", "REFLECTION", "CONVERSATION", "INTENTION", "INCIDENT", "FALLBACK", "MOOD"];
export type CognitionKind = typeof COGNITION_KINDS[number];
export declare const COGNITION_OUTCOMES: readonly ["ACCEPTED", "REJECTED", "INFORMATIONAL"];
export type CognitionOutcome = typeof COGNITION_OUTCOMES[number];
export declare const COGNITION_PROVIDERS: readonly ["gemini", "radium", "emergent", "groq", "mistral", "openrouter", "ollama_local", "rules"];
export declare const COGNITION_RING = 60;
export declare const COGNITION_SUMMARY_MAX = 240;
/** Real, physically validated speech. This is not a verified claim about the world. */
export declare const CONVERSATION_RING = 64;
export interface ConversationTurnInput {
    sessionTraceId: string;
    traceId: string;
    speakerId: string;
    listenerId: string;
    text: string;
    provider: string;
    model: string;
    promptHash: string;
    responseHash: string;
    inputTokens: number;
    outputTokens: number;
}
export interface ConversationTurn extends ConversationTurnInput {
    id: string;
    simMinute: number;
}
export interface CognitionRecordInput {
    traceId: string;
    personId: string | null;
    kind: CognitionKind;
    provider: string;
    model: string | null;
    promptHash: string | null;
    responseHash: string | null;
    inputTokens: number;
    outputTokens: number;
    summary: string;
    outcome: CognitionOutcome;
}
export interface CognitionRecord extends CognitionRecordInput {
    id: string;
    simMinute: number;
}
export type MindIntentStage = 'REGISTERED' | 'ACTIVE' | 'CONFIRMED' | 'FAILED' | 'EXPIRED' | 'CANCELLED' | 'INVALIDATED';
export interface MindIntentChange {
    traceId: string;
    personId: string;
    kind: 'GARDEN' | 'WORK' | 'ROAM' | 'REST' | 'SOCIAL' | 'PANTRY' | 'EAT' | 'STUDY';
    stage: MindIntentStage;
    target: {
        x: number;
        y: number;
    } | null;
    partnerId: string | null;
    food: 'bread' | 'apple' | null;
    reason: string | null;
    evidenceVersion: number | null;
    /** Explicit identity for structured study; absent in historical journals. */
    studyObjectId?: string;
}
export interface MindIntentEntry extends MindIntentChange {
    simMinute: number;
    updatedAt: number;
    createdVersion: number;
    lifeSeenAt: number;
    gardenSeenAt: number;
    workSeenAt: number;
}
export interface MindIntentLedger {
    pending: Record<string, MindIntentEntry>;
    recent: MindIntentEntry[];
    counters: {
        registered: number;
        confirmed: number;
        failed: number;
        expired: number;
        cancelled: number;
        invalidated: number;
    };
}
export interface CognitionState {
    schemaVersion: 1;
    recorded: number;
    inputTokens: number;
    outputTokens: number;
    byKind: Record<CognitionKind, number>;
    byProvider: Record<string, number>;
    recent: CognitionRecord[];
    /** Optional for backwards compatible replay of pre-dialogue journals. */
    utterances?: ConversationTurn[];
    /** Optional to preserve replay compatibility with existing SQLite journals. */
    intentLedger?: MindIntentLedger;
}
export type CognitionAction = {
    type: 'COGNITION_OPEN';
    actorId: 'world';
} | {
    type: 'COGNITION_RECORD';
    actorId: 'world';
    record: CognitionRecordInput;
} | {
    type: 'COGNITION_INTENT';
    actorId: 'world';
    change: MindIntentChange;
} | {
    type: 'COGNITION_SPEAK';
    actorId: 'world';
    turn: ConversationTurnInput;
};
/** V2 waits at most one standard P07 perception interval for the canonical
 * 30-minute need accrual. V1 journal entries retain their original semantics. */
export declare const LEISURE_REST_V2_MAX_MINUTES = 42;
export declare function prepareCognitionAction(s: DomainStateV2, a: CognitionAction): Change;
export declare function applyCognitionEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateCognition(s: DomainStateV2): void;
