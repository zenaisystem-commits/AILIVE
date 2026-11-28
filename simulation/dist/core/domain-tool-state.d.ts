/** Canonical domain tool state; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { ToolKind, Maintenance, EquipmentId, ToolService, Fund } from './domain-maintenance.js';
import type { PropertyItem } from './domain-property.js';
export declare const TOOL_CATALOG: {
    readonly trowel: {
        readonly title: "Pflanzschaufel";
        readonly price: 650;
        readonly max: 24;
        readonly phase: "PLANT";
    };
    readonly pruners: {
        readonly title: "Gartenschere";
        readonly price: 850;
        readonly max: 30;
        readonly phase: "TEND";
    };
    readonly basket: {
        readonly title: "Erntekorb";
        readonly price: 500;
        readonly max: 36;
        readonly phase: "HARVEST";
    };
    readonly hammer: {
        readonly title: "Hammer";
        readonly price: 900;
        readonly max: 40;
        readonly phase: null;
    };
    readonly screwdriver: {
        readonly title: "Schraubendreher";
        readonly price: 600;
        readonly max: 40;
        readonly phase: null;
    };
    readonly handle: {
        readonly title: "Werkzeuggriff";
        readonly price: 220;
        readonly max: 0;
        readonly phase: null;
    };
    readonly blade: {
        readonly title: "Schaufelkopf";
        readonly price: 350;
        readonly max: 0;
        readonly phase: null;
    };
    readonly repairkit: {
        readonly title: "Reparaturmaterial";
        readonly price: 250;
        readonly max: 0;
        readonly phase: null;
    };
    readonly oil: {
        readonly title: "Pflegeöl";
        readonly price: 120;
        readonly max: 0;
        readonly phase: null;
    };
    readonly abrasive: {
        readonly title: "Schärfmittel";
        readonly price: 160;
        readonly max: 0;
        readonly phase: null;
    };
    readonly prunerblade: {
        readonly title: "Scherenklinge";
        readonly price: 420;
        readonly max: 0;
        readonly phase: null;
    };
    readonly woodblank: {
        readonly title: "Holzrohling";
        readonly price: 140;
        readonly max: 0;
        readonly phase: null;
    };
    readonly steelblank: {
        readonly title: "Metallrohling";
        readonly price: 240;
        readonly max: 0;
        readonly phase: null;
    };
    readonly hammerhead: {
        readonly title: "Hammerkopf";
        readonly price: 420;
        readonly max: 0;
        readonly phase: null;
    };
    readonly drivershaft: {
        readonly title: "Schraubendreherschaft";
        readonly price: 280;
        readonly max: 0;
        readonly phase: null;
    };
    readonly fiber: {
        readonly title: "Korbgeflecht";
        readonly price: 280;
        readonly max: 0;
        readonly phase: null;
    };
};
export declare function toolCapacity(m: Maintenance, id: string, kind: ToolKind): number;
export declare const EQUIPMENT_MAX = 120;
export declare const own: (o: object, k: string) => boolean;
export declare const accessible: (i: PropertyItem, id: string) => boolean;
export declare const condition: (n: number, max: number) => PropertyItem["condition"];
export declare const hands: (s: DomainStateV2, id: string) => PropertyItem[];
export declare function toolSpent(s: DomainStateV2, fund?: Fund | 'COMMUNITY', actorId?: string, day?: number): number;
export declare function toolBusy(s: DomainStateV2, id: string): boolean;
export declare function maintenanceReserved(s: DomainStateV2, id: string): boolean;
/** The active canonical food task owns custody, not a second reservation ledger. */
export declare function toolReserved(s: DomainStateV2, id: string): boolean;
/** Explicitly selected basket must be in the carrier's hands and usable now. */
export declare function supplyBasketWear(s: DomainStateV2, actorId: string, id: string): {
    id: string;
    remaining: number;
} | null;
export declare function toolTradeNet(s: DomainStateV2, fund: Fund, id: string, day?: number): number;
export declare function activeToolContract(s: DomainStateV2, itemId: string): import("./domain-maintenance.js").ToolTrade | undefined;
export declare const serviceOpen: (c: ToolService, now: number) => boolean;
export declare const serviceItems: (c: ToolService) => string[];
export declare function activeToolService(s: DomainStateV2, itemId: string): ToolService | undefined;
export declare function toolServiceNet(s: DomainStateV2, fund: Fund, id: string, day?: number): number;
export declare function toolServiceEscrow(s: DomainStateV2): number;
export declare function toolTradeLocked(s: DomainStateV2, itemId: string): boolean;
export declare function equipmentState(s: DomainStateV2): import("./domain-maintenance.js").EquipmentState | undefined;
export declare const doorKey: (id: string) => `door:${string}`;
export declare function registerMaintenanceDoor(s: DomainStateV2, id: string): void;
export declare function doorCanClose(s: DomainStateV2, id: string): boolean;
export declare function doorWear(s: DomainStateV2, id: string): void;
export declare function equipmentAvailable(s: DomainStateV2, id: EquipmentId, minutes: number): boolean;
export declare function equipmentWear(s: DomainStateV2, id: EquipmentId): void;
export declare function applyToolWear(s: DomainStateV2, w: {
    id: string;
    remaining: number;
}): void;
export declare function furnishingHammer(s: DomainStateV2, id: string, hammerId?: string, min?: number): string | null;
