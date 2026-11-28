import type { AgentRuntime, Change, WorldState } from './types.js';
import type { PendingMessage } from './intelligence-types.js';
export declare function quiet(state: WorldState, id: string, at: number): boolean;
export declare function responseDue(state: WorldState, id: string, from: number, textLength: number): number;
export declare function localMessage(state: WorldState, p: PendingMessage): string;
/** At most one initiation or delivery per NPC scheduler step; no language provider in this path. */
export declare function planCommunication(state: WorldState, agent: AgentRuntime, at: number): Change[];
export declare function applyCommunication(state: WorldState, type: string, p: Record<string, unknown>): void;
export declare function same(a: unknown, b: unknown): boolean;
