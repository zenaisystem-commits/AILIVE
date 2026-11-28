/** ACAS-4a groundwork: generic, READ-ONLY shift-backed work-role proposals.
 * This does not authorize actions, create a job ledger, or imply occupational skills.
 * A committed V2 WorkOrder and its executor must be introduced in a later release.
 */
import type { WorldState } from './types.js';
export declare const WORK_ROLE_CATALOG_VERSION: 2;
export type WorkRoleV2 = Readonly<{
    contractVersion: 2;
    roleId: 'workplace_staff.v2';
    personId: string;
    workplaceId: string;
    sourceShiftId: string;
    authorization: 'SEEDED_SHIFT_ASSIGNMENT';
}>;
export type WorkOrderProposalV2 = Readonly<{
    contractVersion: 2;
    templateId: 'workplace_closing_check.v2';
    proposalId: string;
    personId: string;
    workplaceId: string;
    sourceShiftId: string;
    shiftDay: number;
    earliestAt: number;
    expiresAt: number;
    requiredWorkMinutes: 40;
    status: 'PROPOSED_ONLY';
}>;
/** Authorized roles come only from trusted, seeded, recurring SHIFT obligations.
 * The Person.job display string is deliberately not an authorization token.
 */
export declare function inspectWorkRoles(s: Readonly<WorldState>, personId: string): readonly WorkRoleV2[];
/** Build bounded, deterministic future opportunities for an arbitrary authorized
 * NPC. The caller decides when and whether to create a canonical work order.
 */
export declare function proposeWorkOrdersV2(s: Readonly<WorldState>, personId: string, shiftDay: number): readonly WorkOrderProposalV2[];
/** ACAS-4b: versioned workplace templates. Bindings describe places, NEVER named people.
 * They can later be read from a trusted, versioned world-definition catalog.
 * Existing V2 proposals remain frozen to preserve historical replays.
 */
export type WorkProfileV3 = Readonly<{
    id: string;
    description: string;
    requiredWorkMinutes: 60 | 90 | 120 | 150 | 180;
    deadlineMinutes: 180 | 300 | 360 | 420 | 480;
    maxChunkMinutes: 30;
}>;
export declare const WORK_PROFILES_V3: Readonly<Record<string, WorkProfileV3>>;
/** World-definition fixtures: mapping is workplace-scoped, never NPC-scoped. */
export declare const WORKPLACE_PROFILE_V3: Readonly<Record<string, keyof typeof WORK_PROFILES_V3>>;
export type WorkOrderProposalV3 = Readonly<{
    contractVersion: 3;
    templateId: string;
    proposalId: string;
    personId: string;
    workplaceId: string;
    sourceShiftId: string;
    shiftDay: number;
    earliestAt: number;
    expiresAt: number;
    requiredWorkMinutes: number;
    maxChunkMinutes: 30;
    status: 'PROPOSED_ONLY';
}>;
/** No artificial 365-day cap. Overflow or absent authorization rejects proposals. */
export declare function proposeWorkOrdersV3(s: Readonly<WorldState>, personId: string, shiftDay: number): readonly WorkOrderProposalV3[];
