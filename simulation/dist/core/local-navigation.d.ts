/**
 * Deterministic, pure tile navigation primitives for the Social Sandbox M2a.
 * These functions do not mutate DomainStateV2 or claim event-sourced NPC positions.
 * World/context travel and its timing remain authoritative in the SDK.
 */
export interface TilePoint {
    x: number;
    y: number;
}
export interface TileGrid {
    width: number;
    height: number;
    blocked: ReadonlySet<string>;
}
export declare function tileIsOpen(grid: TileGrid, p: TilePoint): boolean;
export declare function findTilePath(grid: TileGrid, from: TilePoint, to: TilePoint): TilePoint[] | null;
export declare function sampleTilePath(path: readonly TilePoint[], ratio: number): TilePoint | null;
/** Assign stable, non-overlapping positions in ID order; this is an observer
 * read-model collision projection, NOT an authoritative movement command. */
export declare function separateProjectedPositions(grid: TileGrid, agents: readonly {
    id: string;
    desired: TilePoint;
}[]): Record<string, TilePoint>;
