import { Action, Origin, Prepared, WorldState } from './types.js';
export declare function scopeKey(action: Action): string;
export declare function prepare(state: WorldState, action: Action): Prepared;
export declare function authorize(state: WorldState, action: Action, prepared: Prepared, origin: Origin, mandateId?: string): boolean;
