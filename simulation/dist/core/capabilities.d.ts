export { previewRegisteredEffects } from './domain-action-rules.js';
export { recentActionExecutions } from './domain-action-history.js';
export { activeExecutions, runningAction } from './domain-action-state.js';
import type { Change } from './types.js';
import type { DomainStateV2, WorldContext, DomainPerson } from './domain-v2.js';
export type ActionScope = 'ACTOR' | 'TARGET' | 'NEED';
export interface AttributeV1 {
    id: string;
    min: number;
    max: number;
}
export interface NumericConditionV1 {
    scope: ActionScope;
    key: string;
    op: 'gte' | 'lte' | 'eq';
    value: number;
}
export interface NumericEffectV1 {
    scope: ActionScope;
    key: string;
    op: 'add' | 'set';
    value: number;
}
export interface ResourceV1 {
    id: string;
    contextId: string;
    values: Record<string, number>;
}
export interface ActionDefinitionV1 {
    id: string;
    version: 1;
    capabilityId: string;
    durationMinutes: number;
    requiresTarget: boolean;
    contextIds?: string[];
    visibility?: 'PRIVATE' | 'PUBLIC';
    preconditions: NumericConditionV1[];
    effects: NumericEffectV1[];
}
export interface ActionPackV1 {
    schemaVersion: 1;
    capabilities: {
        id: string;
        version: 1;
    }[];
    attributes: AttributeV1[];
    resources: ResourceV1[];
    actorValues: Record<string, Record<string, number>>;
    grants: {
        personId: string;
        capabilityId: string;
        contextId?: string;
    }[];
    actions: ActionDefinitionV1[];
}
export interface ExecuteActionV1 {
    type: 'EXECUTE_ACTION';
    actorId: string;
    actionId: string;
    executionId: string;
    targetId?: string;
}
export interface ActionFinishTask {
    id: number;
    at: number;
    priority: 1;
    personId: string;
    kind: 'ACTION_FINISH';
    executionId: string;
}
export interface ActionExecutionV1 {
    id: string;
    actionId: string;
    actorId: string;
    contextId: string;
    targetId: string | null;
    startedAt: number;
    finishesAt: number;
    status: 'RUNNING' | 'COMPLETED' | 'FAILED';
    reason: string | null;
}
export interface ActionRuntimeV1 {
    schemaVersion: 1;
    pack: ActionPackV1;
    actorValues: Record<string, Record<string, number>>;
    resources: Record<string, ResourceV1>;
    executions: Record<string, ActionExecutionV1>;
}
/** Explicit opt-in. Immutable event log is the complete execution archive.
 * Only reservations and a bounded private read cache remain in the projection.
 * usedIds is a compact uniqueness index, not an execution/receipt archive. */
export interface ActionRuntimeV2 {
    schemaVersion: 2;
    pack: ActionPackV1;
    actorValues: Record<string, Record<string, number>>;
    resources: Record<string, ResourceV1>;
    active: Record<string, ActionExecutionV1>;
    recent: ActionExecutionV1[];
    usedIds: Record<string, true>;
    completedCount: number;
}
/** V3 keeps no unbounded uniqueness set inside the projection.  The authoritative
 * execution-ID lookup is the trusted SQLite event index, under the commit lock.
 * Full replay/restore independently checks uniqueness across journal prefixes. */
export interface ActionRuntimeV3 {
    schemaVersion: 3;
    pack: ActionPackV1;
    actorValues: Record<string, Record<string, number>>;
    resources: Record<string, ResourceV1>;
    active: Record<string, ActionExecutionV1>;
    recent: ActionExecutionV1[];
    completedCount: number;
}
export type ActionRuntime = ActionRuntimeV1 | ActionRuntimeV2 | ActionRuntimeV3;
export declare const RECENT_ACTION_LIMIT = 64;
export declare function actionExecutionById(s: DomainStateV2, executionId: string): ActionExecutionV1 | undefined;
export declare function actionExecutionExists(s: DomainStateV2, executionId: string): boolean;
export declare function upgradeActionRuntime(s: DomainStateV2): Change;
export declare function applyActionRuntimeUpgrade(s: DomainStateV2): void;
/** Separate host-only, explicit V2 -> V3 migration. Old history is never rewritten. */
export declare function upgradeActionRuntimeV3(s: DomainStateV2): Change;
export declare function applyActionRuntimeUpgradeV3(s: DomainStateV2): void;
export interface AppliedEffectV1 {
    scope: ActionScope;
    key: string;
    before: number;
    after: number;
}
export declare function validateActionPack(pack: unknown, people: DomainPerson[], contexts: WorldContext[]): asserts pack is ActionPackV1;
export declare function initialActionRuntime(pack: ActionPackV1): ActionRuntimeV1;
export declare function prepareRegisteredAction(s: DomainStateV2, a: ExecuteActionV1, scheduled?: boolean): Change;
export declare function prepareRegisteredFinish(s: DomainStateV2): Change;
export declare function applyRegisteredChange(s: DomainStateV2, p: Record<string, any>, started: boolean): void;
export declare function availableRegisteredActions(s: DomainStateV2, actorId: string, { targetId }?: {
    targetId?: string;
}): {
    actionId: string;
    version: 1;
    durationMinutes: number;
    requiresTarget: boolean;
    allowed: boolean;
    reason: string | null;
}[];
export declare function actionStateFor(s: DomainStateV2, actorId: string, { targetId }?: {
    targetId?: string;
}): {
    schemaVersion: 1;
    personId: string;
    values: Record<string, number>;
    resource: ResourceV1 | null;
    executions: ActionExecutionV1[];
};
export declare function validateActionRuntime(s: DomainStateV2, configurationAlreadyChecked?: boolean): void;
