import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {chooseWorkDeskApproach} from './livelihood-workstation.mjs';
import {chooseTravelInterruption} from './travel-interruption-policy.mjs';

const TOKEN='travel-break-tests-2026';
function submit(app,id,action,key){
 const version=app.world.frame().worldVersion;
 return app.world.npc(id).submit({expectedVersion:version,idempotencyKey:key,action:{actorId:id,...action}});
}
async function advance(app,port,minutes){
 const res=await fetch(`http://127.0.0.1:${port}/api/advance`,{
  method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
  body:JSON.stringify({minutes,expectedVersion:app.world.frame().worldVersion})});
 assert.equal(res.status,200,await res.text());
}
function feed(app){
 let after=0,items=[];
 for(let page=0;page<10;page++){
  const result=app.world.events({after,limit:300});items.push(...result.items);
  if(!result.hasMore)break;after=result.nextCursor;
 }
 return items;
}

test('journalled movement interruption only clears current route, preserves tile/task and survives reopen',{timeout:30000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-route-stop-')),databaseFile=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
  const id='jonas',snapshot=app.world.frame();
  const approach=chooseWorkDeskApproach({snapshot,layout:HOUSE_LAYOUT,personId:id});
  assert.ok(approach?.steps>1);
  submit(app,id,{type:'LIVELIHOOD_ACCEPT'},'travel-stop-work-accept');
  submit(app,id,{type:'MOVE_LOCAL',...approach.tile},'travel-stop-walk-desk');
  app.world.advance({idempotencyKey:'travel-stop-one-step',expectedVersion:app.world.frame().worldVersion,minutes:1},{includeSnapshot:false});
  const before=app.world.frame().residents.find(r=>r.id===id);
  assert.ok(before.localGoal,'the first tile step must keep a distant goal');
  assert.throws(()=>submit(app,'sarah',{type:'INTERRUPT_LOCAL',reason:'FOOD'},'travel-stop-not-moving'),e=>e.code==='LOCAL_SPACE_INVALID');
  assert.equal(chooseTravelInterruption(app.world,HOUSE_LAYOUT,app.world.frame(),before),'FOOD');
  assert.throws(()=>submit(app,id,{type:'INTERRUPT_LOCAL',reason:'FABRICATED'},'travel-stop-false-reason'),e=>e.code==='LOCAL_SPACE_INVALID');
  const task=app.world.livelihoodState().active;
  submit(app,id,{type:'INTERRUPT_LOCAL',reason:'FOOD'},'travel-stop-own-route');
  const after=app.world.frame().residents.find(r=>r.id===id);
  assert.deepEqual(after.localTile,before.localTile,'never teleport back to start or target');
  assert.equal(after.localGoal,null);
  assert.equal(app.world.livelihoodState().active.id,task.id,'the contract must survive');
  const event=feed(app).find(e=>e.type==='LocalMoveInterruptedV1'&&e.personId===id);
  assert.ok(event,'the stop is a replayable journal event');
  assert.equal(event.reason,'FOOD');
  assert.throws(()=>submit(app,id,{type:'INTERRUPT_LOCAL',reason:'FOOD'},'travel-stop-repeat'),e=>e.code==='LOCAL_SPACE_INVALID');
  const proof=app.world.verify();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17});
  assert.deepEqual(app.world.verify(),proof);
  assert.equal(app.world.livelihoodState().active.id,task.id);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('P07 host interrupts a real work walk for reachable food then starts a real kitchen route',{timeout:120000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-host-stop-')),databaseFile=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
  const id='jonas',snapshot=app.world.frame();
  const approach=chooseWorkDeskApproach({snapshot,layout:HOUSE_LAYOUT,personId:id});
  assert.ok(approach?.steps>5);
  submit(app,id,{type:'LIVELIHOOD_ACCEPT'},'host-stop-work-accept');
  submit(app,id,{type:'MOVE_LOCAL',...approach.tile},'host-stop-walk-desk');
  const port=await app.start();
  await advance(app,port,1);
  const stop=feed(app).find(e=>e.type==='LocalMoveInterruptedV1'&&e.personId===id);
  assert.ok(stop,'host must stop the canonical work walk before its distant target');
  assert.equal(stop.reason,'FOOD');
  assert.ok(app.world.livelihoodState().active,'the paid task is retained');
  const current=app.world.frame().residents.find(r=>r.id===id);
  assert.notDeepEqual(current.localTile,approach.tile,'person is not teleported to the workstation');
  assert.ok(current.localGoal,'the food dispatcher must start a new journalled route');
  assert.notDeepEqual({x:current.localGoal.x,y:current.localGoal.y},approach.tile);
  // A real consumption receipt follows; no direct hunger/inventory mutation.
  await advance(app,port,45);
  await advance(app,port,30);
  assert.ok(app.world.lifeState().history.some(e=>e.kind==='EAT'&&e.actorId===id),
   'the person must eventually eat through a verified action');
  assert.ok(app.world.livelihoodState().active?.actorId===id||app.world.livelihoodState().completed.some(e=>e.actorId===id),
   'the previous commission may still be resumed or completed');
  await advance(app,port,60);
  await advance(app,port,60);
  await advance(app,port,5);
  const completed=app.world.livelihoodState().completed.find(e=>e.actorId===id&&e.creditedMinutes===25);
  assert.ok(completed,'after food and care, the same worker must physically return and finish 25 actual minutes');
  assert.equal(completed.payCents,2400,'only confirmed work can earn 24 EUR');
  const proof=app.world.verify();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17});
  assert.deepEqual(app.world.verify(),proof);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('a last-food delivery or non-task journey is not stopped for an impossible meal',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
 try{
  const actor=app.world.frame().residents.find(r=>r.id==='jonas');
  const withoutTask={...actor,localGoal:{x:71,y:9,blockedSteps:0}};
  assert.equal(chooseTravelInterruption(app.world,HOUSE_LAYOUT,app.world.frame(),withoutTask),null);
  // This policy-only shape keeps all established invariants untouched.
  const world={...app.world,lifeState:()=>({schemaVersion:2,fridge:{contextId:'cafe',x:38,y:4,stock:{bread:0,apple:0}},
    residents:{jonas:{inventory:{bread:0,apple:0}}},supply:{task:{actorId:'jonas',phase:'DELIVER',food:'bread',quantity:4},depot:{x:12,y:37,contextId:'park'}}}),
   gardenState:()=>({stored:0,job:null}),livelihoodState:()=>({active:null}),careState:()=>({needs:{jonas:{bladder:12,hygiene:70}}})};
  const supplyGoal={...actor,localGoal:{x:39,y:5,blockedSteps:0}};
  assert.equal(chooseTravelInterruption(world,HOUSE_LAYOUT,app.world.frame(),supplyGoal),null);
 }finally{await app.stop();}
});

// A construction assignment is not proof that every current route is a
// construction route. Exercise the policy with the actual P07 food/actor view.
test('construction assignment interrupts its own approach, not the subsequent kitchen detour',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
 try{
  const w=app.world,frame=w.frame(),actor=frame.residents.find(r=>r.id==='jonas');
  const site={x:45,y:40};
  const world={...w,constructionState:()=>({project:{status:'ASSIGNED',workerId:actor.id,site:{workTile:site}}}),constructionWorkerBlock:()=>null};
  const evaluate=goal=>{const moving={...actor,localGoal:{...goal,blockedSteps:0}};return chooseTravelInterruption(world,HOUSE_LAYOUT,{...frame,residents:frame.residents.map(r=>r.id===actor.id?moving:r)},moving);};
  assert.equal(evaluate(site),'FOOD','actual construction approach can yield');
  assert.equal(evaluate({x:38,y:5}),null,'do not stop the route towards food again');
 }finally{await app.stop();}
});

test('a retained historical paused construction assignment can yield on its actual approach',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
 try{
  const w=app.world,frame=w.frame(),actor=frame.residents.find(r=>r.id==='jonas');
  const site={x:45,y:40};
  const moving={...actor,localGoal:{...site,blockedSteps:0}};
  const world={...w,constructionState:()=>({project:{status:'PAUSED',workerId:actor.id,site:{workTile:site}}}),constructionWorkerBlock:()=>null};
  assert.equal(chooseTravelInterruption(world,HOUSE_LAYOUT,{...frame,residents:frame.residents.map(r=>r.id===actor.id?moving:r)},moving),'FOOD');
 }finally{await app.stop();}
});

test('closed-door construction waypoint is recognized, but unrelated movement is not stopped for rest',()=>{
 const layout={width:7,height:5,obstacles:[{x:3,y:0},{x:3,y:1},{x:3,y:3},{x:3,y:4}],doors:[{id:'gate',x:3,y:2}],regions:[]};
 const actor={id:'jonas',localTile:{x:0,y:2},localGoal:{x:2,y:2},transit:null};
 const frame={residents:[actor],localDoors:{gate:false}};
 const world={frame:()=>frame,careState:()=>null,lifeState:()=>({hunger:{jonas:0}}),gardenState:()=>null,livelihoodState:()=>null,waterState:()=>null,
  constructionState:()=>({project:{status:'ASSIGNED',workerId:'jonas',site:{workTile:{x:6,y:2}}}}),constructionWorkerBlock:()=> 'REST'};
 assert.equal(chooseTravelInterruption(world,layout,frame,actor),'REST');
 const unrelated={...actor,localGoal:{x:0,y:4}};
 assert.equal(chooseTravelInterruption(world,layout,{...frame,residents:[unrelated]},unrelated),null);
});
