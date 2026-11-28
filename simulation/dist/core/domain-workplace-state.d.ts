/** Canonical domain workplace state; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
export declare const COMMISSION_COUNT = 6;
export declare const WORKSTATIONS: Readonly<{
    ALW_MAIN_LAYOUT: Readonly<{
        x: 57;
        y: 11;
        w: 1;
        h: 2;
    }>;
    ALW_OPEN_COMMONSPACE_PROPOSAL_P07: Readonly<{
        x: 72;
        y: 7;
        w: 1;
        h: 2;
    }>;
}>;
export declare function workDeskForRevision(revision: string): {
    x: number;
    y: number;
    w: number;
    h: number;
} | null;
export declare function atSharedComputer(s: DomainStateV2, id: string): boolean;
export declare const atPhysicalDesk: (s: DomainStateV2, id: string) => boolean;
