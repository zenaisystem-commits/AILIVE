/** Canonical domain action rules; extracted without changing rules. */
import type { DomainStateV2, DomainAgent } from './domain-v2.js';
import type { ActionDefinitionV1, ActionScope, AppliedEffectV1 } from './capabilities.js';
export declare const integer: (n: unknown, min?: number, max?: number) => n is number;
export declare function valid(ok: unknown, message: string, code?: string): asserts ok;
export declare function grant(s: DomainStateV2, actorId: string, definition: ActionDefinitionV1): boolean;
export declare function projectedAgent(s: DomainStateV2, actorId: string, at: number): DomainAgent | undefined;
export declare function view(s: DomainStateV2, actorId: string, targetId: string | null, agent: DomainAgent | undefined): Record<ActionScope, Record<string, number>>;
export declare function effects(s: DomainStateV2, actorId: string, targetId: string | null, d: ActionDefinitionV1, agent: DomainAgent | undefined): AppliedEffectV1[];
export declare function definitionFor(s: DomainStateV2, actionId: string): ActionDefinitionV1;
export declare function checkAccess(s: DomainStateV2, actorId: string, targetId: string | null, d: ActionDefinitionV1, exceptId?: string): void;
/** Read-only, bounded projection through the *same* access/precondition/effect rules.
 * Used solely for optimistic planning; the real action is always prepared again. */
export declare function previewRegisteredEffects(s: DomainStateV2, actorId: string, actionId: string, targetId: string | null): AppliedEffectV1[];
