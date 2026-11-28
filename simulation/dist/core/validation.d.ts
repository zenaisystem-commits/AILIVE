import { DomainEvent, WorldState } from './types.js';
/** Structural runtime checks; deterministic transition/bundle checks also run at archive boundaries. */
export declare function validateScheduler(state: WorldState): void;
/** Event payload validation is independent of transport checksums. No commands are executed here. */
export declare function validateEvent(state: WorldState | null, e: DomainEvent): void;
