import type { WorldState } from './types.js';
export interface ResponseContext {
    schemaVersion: 1;
    characterId: string;
    recipientId: string;
    identity: unknown;
    personality: unknown;
    emotionalState: unknown;
    activity: string;
    needs: unknown;
    relationship: unknown;
    memories: {
        id: string;
        summary: string;
        source: string;
        status: string;
    }[];
    recentConversation: {
        speakerId: string;
        text: string;
    }[];
    intent: string;
    knownWorldFacts: unknown[];
    constraints: string[];
}
export declare function buildResponseContext(state: WorldState, messageId: string): ResponseContext;
export interface GeneratedResponse {
    text: string;
    tone?: string;
    referencedMemoryIds: string[];
    proposedMemoryUpdates?: {
        text: string;
    }[];
}
export declare function validateGeneratedResponse(raw: unknown, context: ResponseContext): GeneratedResponse;
