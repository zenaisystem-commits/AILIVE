import type { SocialEpisode } from './social-experience.js';
import type { SocialVenuePreference } from './social-venue.js';
import type { SocialNetworkState } from './social-network.js';
import type { AgentActivity } from './types.js';
export type NeedKey = 'energy' | 'social' | 'hunger' | 'rest' | 'entertainment' | 'comfort' | 'autonomy';
export type Provenance = 'experienced' | 'reported' | 'inferred' | 'generated' | 'confirmed';
export interface LifeIdentity {
    personId: string;
    nickname?: string;
    age: number;
    biography: string;
    past: string[];
    values: string[];
    interests: string[];
    dislikes: string[];
    boundaries: string[];
    communication: {
        brevity: number;
        delayMinutes: number;
    };
    timezone: string;
    sleepAt: number;
    wakeAt: number;
    habits: string[];
}
export interface IntelligenceConfig {
    epochMs: number;
    identities: LifeIdentity[];
    initiativeLimit: number;
    initiativeGap: number;
    quietStart: number;
    quietEnd: number;
    responseScale: number;
    maxPending: number;
    moodDecayMinutes: number;
    weights: {
        needs: number;
        goals: number;
        personality: number;
        social: number;
        context: number;
        switchCost: number;
    };
}
export interface Memory {
    /** Explicit personal perspective on a verified host social act (not a general personality judgment). */
    socialAction?: {
        schemaVersion: 1;
        kind: 'HELP_GIVEN';
        role: 'PERFORMER' | 'RECIPIENT';
        counterpartId: string;
    };
    /** A received account, never first-hand observation or a globally verified belief. */
    socialReport?: {
        schemaVersion: 1;
        kind: 'HELP_REPORT_V1';
        claimId: string;
        sourceKnowledgeId: string;
        rootEventId: string;
        speakerId: string;
    };
    episodeKey?: string;
    socialEpisode?: SocialEpisode;
    id: string;
    ownerId: string;
    kind: 'semantic' | 'episodic' | 'autobiographical';
    summary: string;
    entities: string[];
    timestamp: number;
    source: Provenance;
    sourceEventId: string;
    importance: number;
    emotionalImpact: number;
    confidence: number;
    topic: string;
    contradictionIds: string[];
    consolidatedFrom: string[];
    status: 'active' | 'unconfirmed' | 'conflicting';
    validUntil: number | null;
}
export interface Mood {
    pleasure: number;
    arousal: number;
    dominance: number;
    updatedAt: number;
}
export interface SocialDimensions {
    respect: number;
    attraction: number;
    tension: number;
    reciprocity: number;
}
export interface UtilityEvaluation {
    socialVenue?: SocialVenuePreference;
    at: number;
    choice: AgentActivity;
    reason: string;
    memoryIds: string[];
    alternatives: {
        activity: AgentActivity;
        score: number;
        terms: Record<string, number>;
    }[];
}
export interface Conversation {
    id: string;
    participants: string[];
    status: 'OPEN' | 'WAITING' | 'CLOSED';
    lastActivity: number;
    reason: 'EVENT_FOLLOWUP' | 'LONELINESS' | 'REPAIR';
    memoryIds: string[];
    messages: {
        id: string;
        senderId: string;
        text: string;
        at: number;
        memoryIds: string[];
        generation: 'LOCAL' | 'PROVIDER';
    }[];
}
export interface PendingMessage {
    id: string;
    conversationId: string;
    senderId: string;
    recipientId: string;
    dueAt: number;
    createdAt: number;
    expiresAt: number;
    reply: boolean;
    reason: Conversation['reason'];
    memoryIds: string[];
}
export interface IntelligenceState {
    socialNetwork?: SocialNetworkState;
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    config: IntelligenceConfig;
    mood: Record<string, Mood>;
    memories: Record<string, Memory>;
    dimensions: Record<string, SocialDimensions>;
    decisions: Record<string, UtilityEvaluation[]>;
    goals: Record<string, {
        id: string;
        label: string;
        minutes: number;
        targetMinutes: number;
    }[]>;
    lastActivity: Record<string, {
        activity: AgentActivity;
        since: number;
    }>;
    initiative: Record<string, {
        day: string;
        count: number;
        lastAt: number;
        usedMemoryIds: string[];
    }>;
    conversations: Conversation[];
    pending: PendingMessage[];
    lastConsolidatedDay: Record<string, string>;
    generations: Record<string, {
        text: string;
        memoryIds: string[];
        generation: 'LOCAL' | 'PROVIDER';
    }>;
    ai: {
        attempts: number;
        successes: number;
        fallbacks: number;
        errors: number;
        reservedTokens: number;
        reservations: Record<string, 'OPEN' | 'COMPLETE'>;
    };
}
