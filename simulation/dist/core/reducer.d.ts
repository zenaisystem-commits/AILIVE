import { DomainEvent, Seed, WorldState } from './types.js';
export declare function initialState(seed: Seed): WorldState;
export declare function applyEvent(current: WorldState | null, event: DomainEvent): WorldState;
export declare function replay(events: DomainEvent[], base?: WorldState | null): WorldState;
