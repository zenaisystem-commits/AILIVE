import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChunkPortalGraph, findChunkMacroRoute, estimateOffscreenTravelMinutes } from './chunk-pathfinder.mjs';

test('findChunkMacroRoute resolves same-chunk, multi-chunk signed routes and disconnected chunks deterministically', () => {
 const graph = buildChunkPortalGraph([
  { id: 'west-gate', from: { x: 0, y: 16 }, to: { x: -1, y: 16 } },
  { id: 'north-bridge', from: { x: -12, y: 0 }, to: { x: -12, y: -1 } }
 ]);

 // Same chunk (0,0) -> O(1) Manhattan
 const local = findChunkMacroRoute(graph, { fromTile: { x: 5, y: 5 }, toTile: { x: 12, y: 8 } });
 assert.equal(local.reachable, true);
 assert.equal(local.totalCost, 10);
 assert.deepEqual(local.chunkPath, ['0,0']);
 assert.deepEqual(local.portalsUsed, []);

 // Multi-chunk across negative coordinates: (0,0) -> (-1,0) -> (-1,-1)
 const cross = findChunkMacroRoute(graph, { fromTile: { x: 4, y: 16 }, toTile: { x: -12, y: -6 } });
 assert.equal(cross.reachable, true);
 assert.deepEqual(cross.chunkPath, ['0,0', '-1,0', '-1,-1']);
 assert.deepEqual(cross.portalsUsed, ['west-gate', 'north-bridge']);
 assert.equal(estimateOffscreenTravelMinutes(cross.totalCost, { tilesPerMinute: 4 }), Math.ceil(cross.totalCost / 4));

 // Disconnected chunk (3,3) -> unreachable
 const blocked = findChunkMacroRoute(graph, { fromTile: { x: 4, y: 16 }, toTile: { x: 100, y: 100 } });
 assert.equal(blocked.reachable, false);
 assert.equal(blocked.totalCost, null);
});
