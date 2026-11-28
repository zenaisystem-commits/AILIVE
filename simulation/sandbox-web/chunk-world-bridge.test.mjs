import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK_SIZE, tileToChunk, chunksForRect, legacyBoundsToChunks, compileCityDesignToBuildPlan } from './chunk-world-bridge.mjs';

test('tileToChunk and chunksForRect handle negative signed coordinates deterministically', () => {
 assert.equal(CHUNK_SIZE, 32);
 assert.deepEqual(tileToChunk(0, 0), { cx: 0, cy: 0, lx: 0, ly: 0, key: '0,0' });
 assert.deepEqual(tileToChunk(-1, -1), { cx: -1, cy: -1, lx: 31, ly: 31, key: '-1,-1' });
 assert.deepEqual(tileToChunk(-32, 32), { cx: -1, cy: 1, lx: 0, ly: 0, key: '-1,1' });

 const legacy = legacyBoundsToChunks(80, 45);
 assert.deepEqual(legacy.map(c => c.key), ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1']);

 const acrossZero = chunksForRect({ x: -10, y: -5, w: 20, h: 10 });
 assert.deepEqual(acrossZero.map(c => c.key), ['-1,-1', '0,-1', '-1,0', '0,0']);
});

test('compileCityDesignToBuildPlan produces deterministic BOM and preserves VISUAL_PROPOSAL_NOT_CONSTRUCTED', () => {
 const design = {
  id: 'nord-viertel-s42',
  width: 40,
  height: 36,
  parcels: [
   { id: 'p-house-1', kind: 'residential', footprint: { x: 2, y: 2, w: 8, h: 6 } },
   { id: 'p-shop-1', kind: 'commercial', footprint: { x: 14, y: 2, w: 6, h: 5 } },
   { id: 'p-park-1', kind: 'park', footprint: { x: 2, y: 12, w: 10, h: 6 } }
  ]
 };
 const plan = compileCityDesignToBuildPlan(design, { origin: { x: -40, y: 0 } });
 assert.equal(plan.status, 'AUTHORIZED_PLAN_REQUIRED');
 assert.equal(plan.authority, 'VISUAL_PROPOSAL_NOT_CONSTRUCTED');
 assert.equal(plan.totals.parcelCount, 3);
 assert.equal(plan.totals.footprintTiles, 48 + 30 + 60);
 assert.equal(plan.totals.wood, 48 * 2 + 30 * 2 + 60 * 1);
 assert.equal(plan.totals.stone, 48 * 1 + 30 * 2 + 60 * 0);
 assert.equal(plan.totals.laborMinutes, 48 * 6 + 30 * 7 + 60 * 3);
 assert.ok(plan.chunksTouched.includes('-2,0'));
 assert.ok(plan.chunksTouched.includes('-1,1'));
});
