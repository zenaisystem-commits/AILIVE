/** Scheduler initial needs v2.
 *
 * No array index, enumeration order, global RNG or mutable person data may
 * affect another agent's starting state. The identity is deliberately the
 * *canonical person ID*, not a display name. An ID change can change that
 * one person's starting needs, but cannot affect anyone else.
 *
 * v1 snapshots remain valid: historical SchedulerInitialized events already
 * carry the complete scheduler (including each agent's actual needs).
 */
export declare const INITIAL_NEEDS_VERSION: 2;
/** Read-only pure function; used only for new scheduler initialization. */
export declare function initialNeedsV2(personId: string): {
    energy: number;
    social: number;
    stress: number;
};
