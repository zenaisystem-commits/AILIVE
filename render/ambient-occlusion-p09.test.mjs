import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel2,drawStatic2} from './architecture.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/settlement-layout.mjs';

test('P09 architecture keeps canonical room/furniture references unchanged',()=>{
  const before=JSON.stringify({doors:HOUSE_LAYOUT.doors,rooms:HOUSE_LAYOUT.floors,furniture:HOUSE_LAYOUT.furniture,obstacles:HOUSE_LAYOUT.obstacles});
  const m=buildModel2(HOUSE_LAYOUT);
  assert.strictEqual(m.layout,HOUSE_LAYOUT);
  assert.equal(JSON.stringify({doors:HOUSE_LAYOUT.doors,rooms:HOUSE_LAYOUT.floors,furniture:HOUSE_LAYOUT.furniture,obstacles:HOUSE_LAYOUT.obstacles}),before);
  assert.equal(m.walls.length,HOUSE_LAYOUT.obstacles.filter(o=>o.kind==='wall').length);
});
