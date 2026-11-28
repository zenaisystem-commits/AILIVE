import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSE_LAYOUT as current } from './house-layout.mjs';
import { HOUSE_LAYOUT as proposal, makeHouseLocalSpaceConfig, verifyHouseGeometry } from './settlement-layout.mjs';

const blocked = new Set(proposal.obstacles.map(({x,y})=>`${x},${y}`));
const open = (x,y) => !blocked.has(`${x},${y}`);
const inRoom=(f,r)=>f.x>=r.x&&f.y>=r.y&&f.x+f.w<=r.x+r.w&&f.y+f.h<=r.y+r.h;

test('proposal remains separate from the actual single world; no implicit migration', () => {
  assert.equal(current.revision,'ALW_MAIN_LAYOUT');
  assert.notEqual(proposal.layoutHash,current.layoutHash);
  assert.equal(current.width,proposal.width);
  assert.equal(current.height,proposal.height);
  assert.equal(proposal.revision,'ALW_OPEN_COMMONSPACE_PROPOSAL_P07');
  assert.equal(proposal.schemaVersion,current.schemaVersion);
});

test('proposal preserves six private residents and key semantic IDs', () => {
  assert.deepEqual(new Set(proposal.privateRooms.map(r=>r.residentId)), new Set(current.privateRooms.map(r=>r.residentId)));
  assert.deepEqual(new Set(proposal.furniture.map(f=>f.id)),new Set(current.furniture.map(f=>f.id)));
  assert.deepEqual(new Set(proposal.sharedRooms.map(r=>r.id)),new Set(current.sharedRooms.map(r=>r.id)));
  assert.equal(proposal.vacantRoom.residentId,null);
  assert.equal(proposal.furniture.length,current.furniture.length);
});

test('proposal is structurally different, with a wide open communal heart', () => {
  const kitchen=proposal.sharedRooms.find(r=>r.id==='shared-kitchen');
  const living=proposal.sharedRooms.find(r=>r.id==='shared-living');
  const workshop=proposal.sharedRooms.find(r=>r.id==='shared-workshop');
  const oldKitchen=current.sharedRooms.find(r=>r.id==='shared-kitchen');
  assert.ok(kitchen.w*kitchen.h > oldKitchen.w*oldKitchen.h*1.6);
  assert.ok(kitchen.y+kitchen.h > oldKitchen.y+oldKitchen.h);
  assert.ok(workshop.y+workshop.h <= living.y);
  for(let x=42;x<=53;x++)assert.ok(open(x,21),`communal southern opening ${x}/21 must be free`);
  for(let y=17;y<=20;y++)assert.ok(open(60,y)&&open(61,y),`open kitchen/living crossing y=${y}`);
});

test('every furniture footprint stays inside its own canonical room', () => {
  const rooms=new Map([...proposal.floors].map(r=>[r.id,r]));
  for(const f of proposal.furniture){
    const room=rooms.get(f.room);
    assert.ok(room,`missing room for ${f.id}`);
    assert.ok(inRoom(f,room),`wrong furniture placement: ${f.id}`);
    if(f.solid){
      for(let x=f.x;x<f.x+f.w;x++)for(let y=f.y;y<f.y+f.h;y++){
        assert.ok(blocked.has(`${x},${y}`),`${f.id} must be a canonical collision obstacle`);
      }
    }
  }
});

test('all proposed spawns, fixtures, entrances, resources and landmarks are mutually reachable', () => {
  const result=verifyHouseGeometry();
  assert.equal(result.privateRooms,6);
  assert.equal(result.vacantRooms,1);
  assert.equal(result.serviceRooms,8);
  assert.equal(result.doors,proposal.doors.length);
  const cfg=makeHouseLocalSpaceConfig();
  assert.equal(cfg.spawns.length,6);
  for(const p of cfg.spawns)assert.ok(open(p.x,p.y),`blocked spawn: ${p.personId}`);
});
