import { Change, WorldState } from './types.js';
/** Consequences of crossing a time boundary. These are not new autonomous player decisions. */
export declare function timeEffects(state: WorldState, toMinute: number): Change[];
