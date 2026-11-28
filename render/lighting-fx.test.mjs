import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel2, drawLighting2} from './architecture.mjs';
import {daylight} from './lighting.mjs';
import {lampPolygon} from './lighting-fx.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/house-layout.mjs';

// Focused geometry/contract checks; browser pixel tests cover actual Canvas blending.
test('sun tracks simulation time; no direct sunlight at night', () => {
  const morning = daylight(8*60), evening = daylight(17*60), night = daylight(22*60);
  assert.ok(morning.sun.len > 0 && evening.sun.len > 0);
  assert.ok(morning.sun.dx < 0 && evening.sun.dx > 0);
  assert.equal(night.sun.len, 0);
});
test('lamp polygon uses canonical blockers and is cached per room', () => {
  const model = buildModel2(HOUSE_LAYOUT);
  // Test-only lamp geometry: this canonical scenario has no real lamp object.
  // Do not invent one in the production world merely to satisfy a unit test.
  const room=model.rooms.find(r=>r.kind==='kitchen');
  const lamp={room:room.id,x:room.x+2,y:room.y+2,radius:5};
  const first = lampPolygon(model, lamp);
  assert.equal(first.length, 160);
  assert.strictEqual(lampPolygon(model, lamp), first);
  assert.ok(first.some(([x,y]) => Math.hypot(x-lamp.x, y-lamp.y) < lamp.radius-1), 'at least one physical blocker limits illumination');
  assert.ok(first.every(([x,y]) => Math.hypot(x-lamp.x, y-lamp.y) <= lamp.radius+1e-7));
});
test('renderer keeps the switch to old lighting and never changes the provided world model', () => {
  const m=buildModel2(HOUSE_LAYOUT);
  const calls=[];
  const ctx={
    fillStyle:'',globalCompositeOperation:'source-over',
    fillRect(...xs){calls.push(['rect',...xs]);},
    createRadialGradient(){return {addColorStop(){}};},
    beginPath(){},arc(){},fill(){},
  };
  assert.equal(drawLighting2(ctx,m,{simMinute:22*60,litRooms:new Set(),fx:false}).phase, 'night');
  assert.ok(calls.length > 0);
  assert.strictEqual(m.layout,HOUSE_LAYOUT);
});
