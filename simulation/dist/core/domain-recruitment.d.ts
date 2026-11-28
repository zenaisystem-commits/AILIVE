import type { Change } from './types.js';
import type { DomainStateV2 } from './domain-v2.js';
export interface OfficeRecruit {
    id: string;
    name: string;
    role: string;
    contextId: string;
    color: string;
}
export interface RecruitAction {
    type: 'HIRE_OFFICE_NPC';
    actorId: 'world';
    candidate: OfficeRecruit;
    spawn: {
        personId: string;
        contextId: string;
        x: number;
        y: number;
    };
    bed: {
        id: string;
        contextId: string;
        x: number;
        y: number;
        purpose: 'REST';
    };
}
export declare function prepareOfficeRecruit(s: DomainStateV2, a: RecruitAction): Change;
/** This is invoked ONLY after the envelope and deterministic expected change
 * have been compared by the canonical domain reducer. */
export declare function applyOfficeRecruit(s: DomainStateV2, a: RecruitAction): void;
