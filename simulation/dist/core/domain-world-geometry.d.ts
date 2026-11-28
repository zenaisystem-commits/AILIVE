import type { Change } from './types.js';
import type { DomainStateV2 } from './domain-v2.js';
import type { TilePoint } from './local-navigation.js';
export interface GeometryObjectV1 {
    id: string;
    kind: 'DESK';
    x: number;
    y: number;
}
export interface WorldGeometryCatalogV1 {
    schemaVersion: 1;
    profileId: 'architecture-office-00';
    width: number;
    height: number;
    fixed: TilePoint[];
    objects: GeometryObjectV1[];
}
export interface WorldGeometryStateV1 extends WorldGeometryCatalogV1 {
    revision: number;
}
export interface WorldGeometryMove {
    type: 'WORLD_GEOMETRY_MOVE';
    actorId: 'world';
    objectId: string;
    to: TilePoint;
    expectedRevision: number;
    catalog?: WorldGeometryCatalogV1;
}
export declare function validateWorldGeometry(s: DomainStateV2): void;
export declare function prepareWorldGeometryMove(s: DomainStateV2, a: WorldGeometryMove): Change;
export declare function applyWorldGeometryMove(s: DomainStateV2, p: Record<string, any>): void;
