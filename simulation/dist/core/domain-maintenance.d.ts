import { TOOL_CATALOG } from './domain-tool-state.js';
export { TOOL_CATALOG, toolCapacity, EQUIPMENT_MAX, toolSpent, toolBusy, toolReserved, supplyBasketWear, toolTradeNet, activeToolContract, activeToolService, toolServiceNet, toolServiceEscrow, toolTradeLocked, equipmentState, registerMaintenanceDoor, doorCanClose, doorWear, equipmentAvailable, equipmentWear, applyToolWear, furnishingHammer } from './domain-tool-state.js';
/** DEV68a: canonical tools in PropertyState; only durability/orders/jobs are metadata. */
import type { DomainStateV2 } from './domain-v2.js';
import type { PropertyItem } from './domain-property.js';
import type { Change } from './types.js';
export type ToolKind = keyof typeof TOOL_CATALOG;
export declare const MANUFACTURING_RECIPES: {
    readonly handle: {
        readonly inputs: readonly ["woodblank"];
        readonly output: "handle";
        readonly minutes: 7;
    };
    readonly blade: {
        readonly inputs: readonly ["steelblank"];
        readonly output: "blade";
        readonly minutes: 10;
    };
    readonly prunerblade: {
        readonly inputs: readonly ["steelblank"];
        readonly output: "prunerblade";
        readonly minutes: 13;
    };
    readonly hammerhead: {
        readonly inputs: readonly ["steelblank"];
        readonly output: "hammerhead";
        readonly minutes: 11;
    };
    readonly drivershaft: {
        readonly inputs: readonly ["steelblank"];
        readonly output: "drivershaft";
        readonly minutes: 9;
    };
    readonly trowel: {
        readonly inputs: readonly ["handle", "blade"];
        readonly output: "trowel";
        readonly minutes: 12;
    };
    readonly hammer: {
        readonly inputs: readonly ["handle", "hammerhead"];
        readonly output: "hammer";
        readonly minutes: 14;
    };
    readonly pruners: {
        readonly inputs: readonly ["handle", "prunerblade"];
        readonly output: "pruners";
        readonly minutes: 16;
    };
    readonly screwdriver: {
        readonly inputs: readonly ["handle", "drivershaft"];
        readonly output: "screwdriver";
        readonly minutes: 10;
    };
    readonly basket: {
        readonly inputs: readonly ["fiber", "handle"];
        readonly output: "basket";
        readonly minutes: 15;
    };
};
export type RecipeId = keyof typeof MANUFACTURING_RECIPES;
export declare const SALVAGE_OUTPUTS: Partial<Record<ToolKind, ToolKind>>;
type Procedure = {
    code: string;
    material: ToolKind;
    minutes: number;
    structural: boolean;
};
interface Diagnosis {
    remaining: number;
    cap: number;
    minute: number;
    code: string;
}
interface Diagnostics {
    reports: Record<string, Diagnosis>;
    fatigue: Record<string, number>;
}
/** Abstract damage classes derived from actual wear. */
export declare function repairProcedure(kind: ToolKind, remaining: number, cap: number): Procedure | null;
export declare function toolJobDuration(j: Pick<Job, 'kind' | 'procedure' | 'recipe'>): number;
export type Fund = 'EARNED' | 'PERSONAL';
interface Order {
    id: string;
    actorId: string;
    kind: ToolKind;
    price: number;
    fund: Fund | 'COMMUNITY';
    at: number;
    due: number;
    delivered: boolean;
    proposalId?: string;
}
interface Job {
    actorId: string;
    kind: 'REPAIR' | 'CRAFT' | 'DIAGNOSE' | 'RECYCLE';
    target: string | null;
    inputs: string[];
    at: number;
    last: number;
    worked: number;
    procedure?: Procedure;
    recipe?: RecipeId;
    serviceId?: string;
}
interface Receipt {
    id: string;
    actorId: string;
    kind: 'REPAIR' | 'CRAFT' | 'RECYCLE';
    target: string;
    inputs: string[];
    minute: number;
    recipe?: RecipeId;
}
export interface ToolTrade {
    id: string;
    itemId: string;
    ownerId: string;
    recipientId: string;
    kind: 'SALE' | 'LOAN';
    price: number;
    duration: number;
    offeredAt: number;
    expires: number;
    status: 'OFFERED' | 'CANCELLED' | 'SOLD' | 'BORROWED' | 'RETURNED';
    acceptedAt?: number;
    closedAt?: number;
    fund?: Fund;
}
export interface ToolService {
    id: string;
    clientId: string;
    workerId: string;
    kind: 'REPAIR' | 'CRAFT';
    target: string;
    inputs: string[];
    price: number;
    offeredAt: number;
    expires: number;
    status: 'OFFERED' | 'ACTIVE' | 'READY' | 'RETURN_DUE' | 'COMPLETED' | 'CANCELLED';
    acceptedAt?: number;
    closedAt?: number;
    fund?: Fund;
    output?: string;
}
export type EquipmentId = 'workbench' | 'stove' | 'pump' | 'computer' | `door:${string}`;
interface EquipmentJob {
    actorId: string;
    equipment: EquipmentId;
    toolId: string | null;
    worked: number;
    last: number;
    startedAt: number;
    materialId?: string;
}
export interface EquipmentState {
    schemaVersion: 1;
    condition: {
        workbench: number;
        stove: number;
        pump?: number;
        computer?: number;
    } & Partial<Record<`door:${string}`, number>>;
    job: EquipmentJob | null;
    completed: number;
    doorRepairs?: {
        doorId: string;
        actorId: string;
        materialId: string;
        minute: number;
    }[];
}
export interface Maintenance {
    schemaVersion: 1;
    roots: Record<string, PropertyItem>;
    durability: Record<string, number>;
    orders: Order[];
    job: Job | null;
    receipts: Receipt[];
    diagnostics?: Diagnostics;
    manufacturing?: {
        schemaVersion: 1;
    };
    trade?: {
        schemaVersion: 1;
        contracts: ToolTrade[];
    };
    services?: {
        schemaVersion: 1;
        contracts: ToolService[];
    };
    infrastructure?: {
        schemaVersion: 1;
        equipment?: EquipmentState;
    };
}
export type MaintenanceAction = {
    type: 'TOOL_EQUIPMENT_START';
    actorId: string;
    equipment: EquipmentId;
} | {
    type: 'TOOL_EQUIPMENT_STEP' | 'TOOL_EQUIPMENT_CANCEL';
    actorId: string;
} | {
    type: 'TOOL_SERVICE_OFFER';
    actorId: string;
    workerId: string;
    kind: 'REPAIR' | 'CRAFT';
    target: string;
    inputs: string[];
    price: number;
} | {
    type: 'TOOL_SERVICE_ACCEPT' | 'TOOL_SERVICE_DECLINE' | 'TOOL_SERVICE_START' | 'TOOL_SERVICE_ABORT' | 'TOOL_SERVICE_RETURN';
    actorId: string;
    contractId: string;
} | {
    type: 'TOOL_OFFER';
    actorId: string;
    itemId: string;
    recipientId: string;
    kind: 'SALE' | 'LOAN';
    price: number;
    duration: number;
} | {
    type: 'TOOL_ACCEPT' | 'TOOL_DECLINE' | 'TOOL_WITHDRAW' | 'TOOL_RETURN';
    actorId: string;
    contractId: string;
} | {
    type: 'TOOL_ENABLE' | 'TOOL_DELIVER' | 'TOOL_DIAGNOSTICS_ENABLE' | 'TOOL_MANUFACTURING_ENABLE' | 'TOOL_TRADE_ENABLE' | 'TOOL_SERVICES_ENABLE' | 'TOOL_INFRASTRUCTURE_ENABLE' | 'TOOL_EQUIPMENT_ENABLE' | 'TOOL_PUMP_ENABLE' | 'TOOL_COMPUTER_ENABLE' | 'TOOL_DOORS_ENABLE';
    actorId: 'world';
} | {
    type: 'TOOL_COMMUNITY_ORDER';
    actorId: string;
    proposalId: string;
} | {
    type: 'TOOL_ORDER';
    actorId: string;
    kind: ToolKind;
} | {
    type: 'TOOL_COLLECT';
    actorId: string;
    itemId: string;
} | {
    type: 'TOOL_START';
    actorId: string;
    kind: 'REPAIR' | 'CRAFT' | 'DIAGNOSE' | 'RECYCLE';
    target: string | null;
} | {
    type: 'TOOL_STEP' | 'TOOL_CANCEL';
    actorId: string;
};
export declare const equipmentDuration: (j: Pick<EquipmentJob, "toolId">) => 6 | 12;
export declare const COMMUNITY_REPAIR_SUMMARY = "Wartungsmaterial|v1|repairkit|1";
export declare function communityRepairDemand(s: DomainStateV2): boolean;
export declare function prepareToolAction(s: DomainStateV2, a: MaintenanceAction): Change;
export declare function applyToolEvent(s: DomainStateV2, p: Record<string, any>): void;
/** Only an actual credited garden minute can use a carried, accessible tool. */
export declare function gardenTool(s: DomainStateV2, id: string, phase: string): {
    id: string;
    remaining: number;
} | null;
export declare function validateMaintenance(s: DomainStateV2): void;
