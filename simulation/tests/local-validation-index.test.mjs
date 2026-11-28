import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {validateLocalSpace} from '../dist/core/domain-local-space.js';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
const fixture=()=>initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',3));
const check=s=>validateLocalSpace(s,true);
const step=(personId,id)=>({kind:'LOCAL_STEP',personId,id,at:600,priority:1});
const sense=(personId,id)=>({kind:'LOCAL_SENSE',personId,id,at:600,priority:3});
test('validation is read-only and sees added/removed obstacles on every call',()=>{
 const s=fixture();const original=structuredClone(s);check(s);assert.deepEqual(s,original);
 const tile=s.localSpace.positions.nora.tile;s.localSpace.config.blocked.push({...tile});
 assert.throws(()=>check(s),/Invalid stationary tile/);
 s.localSpace.config.blocked.pop();check(s);assert.deepEqual(s,original);
});
test('door state is read freshly and cannot be confused with a fixed obstacle',()=>{
 const s=fixture(),l=s.localSpace;
 const door=l.config.doors.find(d=>!l.config.blocked.some(b=>b.x===d.x&&b.y===d.y)&&l.config.zones.some(z=>d.x>=z.x&&d.x<z.x+z.w&&d.y>=z.y&&d.y<z.y+z.h)&&!Object.values(l.positions).some(p=>p.tile?.x===d.x&&p.tile?.y===d.y));assert.ok(door);
 const z=l.config.zones.find(z=>door.x>=z.x&&door.x<z.x+z.w&&door.y>=z.y&&door.y<z.y+z.h);
 l.positions.nora.contextId=s.people.nora.contextId=z.contextId;l.positions.nora.tile={x:door.x,y:door.y};
 l.doors[door.id]=true;check(s);l.doors[door.id]=false;assert.throws(()=>check(s),/Invalid stationary tile/);l.doors[door.id]=true;check(s);
});
test('local step counts are exact, actor-scoped and rebuilt on queue changes',()=>{
 const s=fixture(),p=s.localSpace.positions.nora;p.goal={...p.tile,blockedSteps:0};
 assert.throws(()=>check(s),/Invalid local goal/);s.queue.push(step('tim',1));assert.throws(()=>check(s),/Invalid local goal|Orphaned local task/);
 s.queue.pop();s.queue.push(step('nora',1));check(s);s.queue.push(step('nora',2));assert.throws(()=>check(s),/Invalid local goal/);
 s.queue.pop();p.goal=null;assert.throws(()=>check(s),/Orphaned local task/);s.queue.pop();check(s);
});
test('enabled perception requires exactly one sense task per actor, not just total count',()=>{
 const s=fixture();s.scheduler.enabled=true;s.queue=Object.keys(s.people).map((id,i)=>sense(id,i+1));check(s);
 s.queue[0].personId=s.queue[1].personId;assert.throws(()=>check(s),/Missing\/duplicate perception checkpoint/);
});
test('two residents on the same valid tile remain invalid',()=>{
 const s=fixture(),p=s.localSpace.positions.nora;s.localSpace.positions.tim={...structuredClone(p)};s.people.tim.contextId=p.contextId;
 assert.throws(()=>check(s),/Local occupancy collision/);
});
