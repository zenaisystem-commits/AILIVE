/** Canonical local space path; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import {WorldError} from './types.js';
import {careClosedRects} from './domain-house-care.js';
import {grid} from './local-space-geometry.js';
import {findTilePath} from './local-navigation.js';
import type {TilePoint} from './local-navigation.js';
/** A route searcher is scoped to one synchronous, read-only planning decision. */
export function localPathSearch(s:DomainStateV2,personId:string):(to:TilePoint)=>TilePoint[]|null{
 const l=s.localSpace;if(!l)throw new WorldError('LOCAL_SPACE_INVALID','Local space disabled');const p=l.positions[personId];if(!p?.tile)return ()=>null;
 const origin=p.tile;
 const occupied=Object.entries(l.positions).filter(([id,x])=>id!==personId&&x.tile!==null).map(([,x])=>x.tile!);
 for(const room of careClosedRects(s,personId))
  for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)occupied.push({x,y});
 const pathGrid=grid(l.config,l.doors,l.config.schemaVersion>=4?[]:l.config.zones.filter(z=>z.contextId!==p.contextId).map(z=>z.contextId),occupied,personId);
 return to=>findTilePath(pathGrid,origin,to);
}

export function localPath(s:DomainStateV2,personId:string,to:TilePoint):TilePoint[]|null{
 return localPathSearch(s,personId)(to);
}
