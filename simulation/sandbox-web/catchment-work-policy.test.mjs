import test from 'node:test';
import assert from 'node:assert/strict';
import {catchmentWorkWindow} from './catchment-work-policy.mjs';
import {chooseTravelInterruption} from './travel-interruption-policy.mjs';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';

test('catchment forecast accounts for the route rather than only current needs',()=>{
 assert.equal(catchmentWorkWindow({hunger:72,bladder:73,hygiene:44},59),false);
 assert.equal(catchmentWorkWindow({hunger:48,bladder:82,hygiene:53},35),false);
 assert.equal(catchmentWorkWindow({hunger:45,bladder:10,hygiene:85},60),true);
 assert.equal(catchmentWorkWindow({hunger:77,bladder:10,hygiene:85},1),false);
 assert.equal(catchmentWorkWindow({hunger:45,bladder:83,hygiene:85},1),true);
});

test('delivered catchment approach yields only for feasible needs, not an unrelated water task',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,seed:17,layoutRevision:'P07'});
 try{
  const w=app.world, snapshot=w.frame(), actor=snapshot.residents.find(r=>r.id==='jonas');
  const water=w.waterState();
  const moving={...actor,localGoal:{...water.config.well,blockedSteps:0}};
  const frame={...snapshot,residents:snapshot.residents.map(r=>r.id===actor.id?moving:r)};
  const project={deliveredAt:480,installedAt:null};
  const wrap=(patch={})=>({...w,waterState:()=>({...water,catchment:project,...patch})});
  assert.equal(chooseTravelInterruption(w,HOUSE_LAYOUT,frame,moving),null);
  assert.equal(chooseTravelInterruption(wrap(),HOUSE_LAYOUT,frame,moving),'FOOD');
  assert.equal(chooseTravelInterruption(wrap({task:{actorId:actor.id}}),HOUSE_LAYOUT,frame,moving),null);
  assert.equal(chooseTravelInterruption(wrap({catchment:{...project,installedAt:500}}),HOUSE_LAYOUT,frame,moving),null);
  const noFood={...wrap(),lifeState:()=>{const life=w.lifeState();return {...life,fridge:{...life.fridge,stock:{bread:0,apple:0}}};}};
  assert.equal(chooseTravelInterruption(noFood,HOUSE_LAYOUT,frame,moving),null);
 }finally{await app.stop();}
});
