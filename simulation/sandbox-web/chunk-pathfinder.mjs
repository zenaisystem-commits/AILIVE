/**
 * Hierarchical Chunk-Portal Pathfinder (HPA* foundation) for signed 32x32 chunk
 * worlds beyond the legacy 128x128 positive grid.
 * Connects chunks via explicit bidirectional street/door portals and computes
 * deterministic macro routes plus off-screen travel-time estimates.
 * Pure, zero I/O, never mutates world state.
 */
import { tileToChunk } from './chunk-world-bridge.mjs';

const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const safeTile = t => t && Number.isSafeInteger(t.x) && Number.isSafeInteger(t.y);

/**
 * Builds a deterministic portal graph connecting adjacent or bridged chunks.
 * Each portal connects two tiles (fromTile -> toTile) across chunk borders.
 */
export function buildChunkPortalGraph(portals = []) {
 const nodes = new Map(); // id -> { id, tile, chunkKey, edges: [{ to, cost, portalId }] }
 const byChunk = new Map(); // chunkKey -> Set(nodeId)

 const ensureNode = (id, tile) => {
  if (nodes.has(id)) return nodes.get(id);
  const c = tileToChunk(tile.x, tile.y);
  const node = { id, tile: { x: tile.x, y: tile.y }, chunkKey: c.key, edges: [] };
  nodes.set(id, node);
  if (!byChunk.has(c.key)) byChunk.set(c.key, new Set());
  byChunk.get(c.key).add(id);
  return node;
 };

 for (const p of Array.isArray(portals) ? portals : []) {
  if (!p || typeof p.id !== 'string' || !safeTile(p.from) || !safeTile(p.to)) continue;
  const aId = `${p.id}:a`, bId = `${p.id}:b`;
  const a = ensureNode(aId, p.from);
  const b = ensureNode(bId, p.to);
  const crossCost = Number.isFinite(p.cost) && p.cost > 0 ? p.cost : Math.max(1, manhattan(p.from, p.to));
  a.edges.push({ to: bId, cost: crossCost, portalId: p.id });
  if (p.bidirectional !== false) {
   b.edges.push({ to: aId, cost: crossCost, portalId: p.id });
  }
 }

 // Intra-chunk edges between portals sharing the same chunk (Manhattan heuristic)
 for (const ids of byChunk.values()) {
  const arr = [...ids].sort();
  for (let i = 0; i < arr.length; i++) {
   for (let j = i + 1; j < arr.length; j++) {
    const na = nodes.get(arr[i]), nb = nodes.get(arr[j]);
    const dist = Math.max(1, manhattan(na.tile, nb.tile));
    na.edges.push({ to: nb.id, cost: dist, portalId: null });
    nb.edges.push({ to: na.id, cost: dist, portalId: null });
   }
  }
 }

 return { nodes, byChunk };
}

/**
 * Finds the shortest deterministic macro route across chunk portals between
 * any two signed world tiles. Same-chunk routes resolve directly in O(1).
 */
export function findChunkMacroRoute(graph, { fromTile, toTile } = {}) {
 if (!safeTile(fromTile) || !safeTile(toTile)) throw new TypeError('INVALID_ROUTE_TILES');
 const startChunk = tileToChunk(fromTile.x, fromTile.y);
 const goalChunk = tileToChunk(toTile.x, toTile.y);

 if (startChunk.key === goalChunk.key) {
  return {
   reachable: true,
   totalCost: manhattan(fromTile, toTile),
   chunkPath: [startChunk.key],
   portalsUsed: []
  };
 }

 const startPortals = [...(graph?.byChunk?.get(startChunk.key) ?? [])].sort();
 const goalPortals = [...(graph?.byChunk?.get(goalChunk.key) ?? [])].sort();
 if (!startPortals.length || !goalPortals.length) {
  return { reachable: false, totalCost: null, chunkPath: [], portalsUsed: [] };
 }

 const START = '__START__', GOAL = '__GOAL__';
 const dist = new Map([[START, 0]]);
 const prev = new Map(); // nodeId -> { from, portalId }
 const visited = new Set();

 const neighbors = id => {
  if (id === START) {
   return startPortals.map(pid => ({ to: pid, cost: manhattan(fromTile, graph.nodes.get(pid).tile), portalId: null }));
  }
  const node = graph.nodes.get(id);
  if (!node) return [];
  const list = [...node.edges];
  if (node.chunkKey === goalChunk.key) {
   list.push({ to: GOAL, cost: manhattan(node.tile, toTile), portalId: null });
  }
  return list;
 };

 // Deterministic Dijkstra (small portal graph per city)
 while (true) {
  let u = null, best = Infinity;
  for (const [k, d] of dist.entries()) {
   if (visited.has(k)) continue;
   if (d < best || (d === best && (u === null || k < u))) { best = d; u = k; }
  }
  if (u === null || best === Infinity) break;
  if (u === GOAL) break;
  visited.add(u);
  for (const edge of neighbors(u)) {
   if (visited.has(edge.to)) continue;
   const alt = best + edge.cost;
   const cur = dist.get(edge.to) ?? Infinity;
   if (alt < cur) {
    dist.set(edge.to, alt);
    prev.set(edge.to, { from: u, portalId: edge.portalId });
   }
  }
 }

 if (!dist.has(GOAL)) {
  return { reachable: false, totalCost: null, chunkPath: [], portalsUsed: [] };
 }

 const portalsUsed = [];
 const chunkPath = [goalChunk.key];
 let cur = GOAL;
 while (cur !== START) {
  const step = prev.get(cur);
  if (!step) break;
  if (step.portalId) portalsUsed.push(step.portalId);
  const node = graph.nodes.get(step.from);
  if (node && chunkPath[chunkPath.length - 1] !== node.chunkKey) {
   chunkPath.push(node.chunkKey);
  }
  cur = step.from;
 }
 if (chunkPath[chunkPath.length - 1] !== startChunk.key) chunkPath.push(startChunk.key);
 chunkPath.reverse();
 portalsUsed.reverse();

 return {
  reachable: true,
  totalCost: dist.get(GOAL),
  chunkPath,
  portalsUsed
 };
}

/** Deterministic off-screen macro travel time estimator (tiles per sim minute). */
export function estimateOffscreenTravelMinutes(totalCost, { tilesPerMinute = 4 } = {}) {
 if (!Number.isFinite(totalCost) || totalCost < 0) return null;
 const speed = Number.isFinite(tilesPerMinute) && tilesPerMinute > 0 ? tilesPerMinute : 4;
 return Math.ceil(totalCost / speed);
}
