import type { WorldState, Change, DomainEvent, AgentRuntime, EngineTask } from './types.js';
/** Version 1 is frozen. Descriptive Person.goals are deliberately never read. */
export declare const GOALS_FOCUS: readonly ["mara", "jonas", "sophie"];
export declare const JOB_TEMPLATES: {
    readonly mara: {
        readonly id: "cafe-check-v1";
        readonly placeId: "cafe";
        readonly label: "Café-Arbeitsplatz prüfen";
    };
    readonly jonas: {
        readonly id: "workshop-check-v1";
        readonly placeId: "workshop";
        readonly label: "Werkstatt-Arbeitsplatz prüfen";
    };
    readonly sophie: {
        readonly id: "bookstore-check-v1";
        readonly placeId: "bookstore";
        readonly label: "Buchladen-Arbeitsplatz prüfen";
    };
};
export type GoalPerson = keyof typeof JOB_TEMPLATES;
export type JobReason = 'SHIFT_PRIORITY' | 'REST_PRIORITY' | 'CALENDAR_PRIORITY' | 'FREE_WINDOW';
export interface OperationalGoal {
    id: string;
    personId: GoalPerson;
    templateId: string;
    locationId: string;
    obligationId: string;
    day: number;
    openedAt: number;
    expiresAt: number;
    status: 'OPEN' | 'COMPLETED' | 'EXPIRED';
    job: {
        id: string;
        status: 'READY' | 'TRAVELLING' | 'RUNNING' | 'COMPLETED';
        durationMinutes: 20;
        completedMinutes: number;
        startedAt: number | null;
        finishAt: number | null;
        attempts: number;
        lastReason: JobReason | null;
    };
}
export interface GoalsJobsState {
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    byNpc: Record<GoalPerson, {
        active: OperationalGoal | null;
        recent: OperationalGoal[];
    }>;
}
export declare const GOAL_EVENT_TYPES: Set<string>;
export declare function prepareGoalsEnable(state: WorldState): Change;
export declare function initialGoalsState(eventId: string): GoalsJobsState;
export declare function openGoalAfterShift(state: WorldState, task: EngineTask, at: number, attended: boolean): Change[];
export declare function interruptJob(state: WorldState, personId: string, at: number, reason: JobReason): Change[];
export interface JobDirective {
    handled: boolean;
    choice: string;
    destination?: string;
    activity?: AgentRuntime['activity'];
    finishAt?: number;
    jobId?: string;
    changes: Change[];
    debug: Record<string, unknown>;
}
/** Bounded integer utility, one job per person. No interests, memory, learning or LLM inputs. */
export declare function decideJob(state: WorldState, agent: AgentRuntime, at: number, travelTime: (from: string, to: string) => number): JobDirective | null;
export declare function finishJob(state: WorldState, agent: AgentRuntime, task: EngineTask): Change[];
export declare function applyGoalEvent(state: WorldState, e: DomainEvent): void;
export declare function validateGoalEvent(state: WorldState, e: DomainEvent): void;
export declare function validateGoalsState(state: WorldState): void;
