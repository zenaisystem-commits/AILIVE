import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchFoodSupply,supplyStationApproach} from './food-supply-policy.mjs';
const depot={x:6,y:2,contextId:'park'};
const layout={width:9,height:5,regions:[{contextId:'park',x:0,y:0,w:9,h:5}],obstacles:[],doors:[]};
function fixture(){
 const residents=[{id:'a',localTile:{x:2,y:2},contextId:'park'},{id:'b',localTile:{x:4,y:2},contextId:'park'}];
 const life={schemaVersion:2,simMinute:500,hunger:{a:20,b:20},residents:{a:{inventory:{}},b:{inventory:{}}},fridge:{x:1,y:2,contextId:'park',stock:{bread:0,apple:4}},supply:{depot,remaining:{bread:8,apple:8},task:null,history:[]}};
 const actions=[];let care=null;let property=null;
 const snapshot={residents,worldVersion:1,localDoors:{}};
 const world={lifeState:()=>life,frame:()=>snapshot,careState:()=>care,waterState:()=>null,gardenState:()=>null,livelihoodState:()=>null,propertyState:()=>property,npc:()=>({submit:cmd=>actions.push(cmd.action)})};
 return {world,life,actions,snapshot,residents,setCare:v=>care=v,setProperty:v=>property=v,run:opts=>dispatchFoodSupply(world,layout,null,{adaptive:true,...opts})};
}
test('adaptive supply chooses verified nearby interaction tile when depot center is occupied',()=>{
 const f=fixture();f.residents.push({id:'occupant',localTile:{x:6,y:2},contextId:'park'});
 const plan=supplyStationApproach({snapshot:f.snapshot,layout,personId:'b',station:depot,care:null});
 assert.equal(plan.steps,1);assert.notDeepEqual(plan.tile,{x:6,y:2});assert.equal(plan.action.type,'MOVE_LOCAL');
});
test('adaptive route can approach and open a permitted closed door, not a private one',()=>{
 const snap={residents:[{id:'a',localTile:{x:3,y:2}}],localDoors:{gate:false}};
 const map={...layout,obstacles:[{x:4,y:0},{x:4,y:1},{x:4,y:3},{x:4,y:4}],doors:[{id:'gate',x:4,y:2}]};
 assert.deepEqual(supplyStationApproach({snapshot:snap,layout:map,personId:'a',station:depot}).action,{type:'USE_LOCAL_DOOR',doorId:'gate',open:true});
 assert.equal(supplyStationApproach({snapshot:snap,layout:{...map,privateRooms:[{doorId:'gate',residentId:'b'}]},personId:'a',station:depot}),null);
});
test('adaptive assignment respects meal claims and maintenance and immediately starts a real route',()=>{
 const f=fixture();f.run({excludeActorIds:['b']});assert.equal(f.actions[0].actorId,'a');assert.equal(f.actions[0].type,'LIFE_SUPPLY_ASSIGN');assert.equal(f.actions[1].type,'MOVE_LOCAL');
 f.actions.length=0;f.setProperty({maintenance:{job:{actorId:'a'}}});f.run({excludeActorIds:['b']});assert.deepEqual(f.actions,[]);
});
test('recent failed collection prefers a different viable worker without permanent exclusion',()=>{
 const f=fixture();f.life.supply.history.push({kind:'RELEASED',food:'bread',actorId:'b',minute:490});f.run();assert.equal(f.actions[0].actorId,'a');
 f.actions.length=0;f.run({excludeActorIds:['a']});assert.equal(f.actions[0].actorId,'b');
});
test('carried food is never released by collection timeout, and delivery can resume',()=>{
 const f=fixture();f.life.supply.task={actorId:'a',phase:'DELIVER',food:'bread',quantity:4,startedAt:100,pickedAt:300};f.residents[0].localTile={x:2,y:2};f.run();assert.equal(f.actions[0].type,'LIFE_SUPPLY_DEPOSIT');
});
test('expired uncollected reservation releases without claiming cargo or manufacturing food',()=>{
 const f=fixture();f.life.supply.task={actorId:'a',phase:'COLLECT',food:'bread',quantity:0,startedAt:300,pickedAt:null};f.run();assert.deepEqual(f.actions,[{actorId:'a',type:'LIFE_SUPPLY_RELEASE'}]);assert.equal(f.life.supply.remaining.bread,8);
});

import {chooseTravelInterruption} from './travel-interruption-policy.mjs';
test('an adjacent depot goal is recognized as a supply journey and can yield to a reachable meal',()=>{
 const f=fixture();f.life.supply.task={actorId:'a',phase:'COLLECT',food:'bread',quantity:0,startedAt:480};f.life.hunger.a=90;
 const actor=f.residents[0];actor.localGoal={x:5,y:1};
 assert.equal(chooseTravelInterruption(f.world,layout,f.snapshot,actor),null);
 assert.equal(chooseTravelInterruption(f.world,layout,f.snapshot,actor,{adaptiveSupply:true}),'FOOD');
 f.life.fridge.stock.apple=0;
 assert.equal(chooseTravelInterruption(f.world,layout,f.snapshot,actor,{adaptiveSupply:true}),null);
});


import {previewApproach,previewRoute} from './route-preview.mjs';
function doorFixture(x=6){
 return {snapshot:{residents:[{id:'a',localTile:{x,y:4}}],localDoors:{gate:false}},
  layout:{width:12,height:9,regions:[{contextId:'park',x:0,y:0,w:12,h:9}],
   obstacles:[2,3,5,6].map(y=>({x:7,y})),doors:[{id:'gate',x:7,y:4}]},
  personId:'a',target:{x:9,y:4}};
}
test('reachable detour loses to a cheaper authorized door including operation cost',()=>{
 const q=doorFixture();
 assert.equal(previewRoute(q).status,'REACHABLE');
 const legacy=previewApproach(q),shortcut=previewApproach({...q,preferShortcuts:true});
 assert.deepEqual(legacy,{steps:9,action:{type:'MOVE_LOCAL',x:9,y:4}});
 assert.deepEqual(shortcut,{steps:4,action:{type:'USE_LOCAL_DOOR',doorId:'gate',open:true}});
});
test('distant shortcut first walks to the door without teleporting or opening remotely',()=>{
 const q=doorFixture(2),before=structuredClone(q);
 const p=previewApproach({...q,preferShortcuts:true});
 assert.deepEqual(p,{steps:8,action:{type:'MOVE_LOCAL',x:6,y:4}});
 assert.deepEqual(q,before);
});
test('private door exclusion preserves the reachable detour',()=>{
 const q=doorFixture();q.layout.privateRooms=[{doorId:'gate',residentId:'b'}];
 assert.deepEqual(previewApproach({...q,preferShortcuts:true}),previewApproach(q));
 assert.equal(previewApproach({...q,preferShortcuts:true}).steps,9);
});
test('occupied care room is never opened to shorten a supply route',()=>{
 const q=doorFixture();q.careClosed=[{x:7,y:4,w:1,h:1,doorId:'gate'}];
 assert.deepEqual(previewApproach({...q,preferShortcuts:true}),previewApproach(q));
 assert.equal(previewApproach({...q,preferShortcuts:true}).steps,9);
});
test('equal effective cost retains the existing route with hysteresis',()=>{
 const q=doorFixture();q.layout.obstacles=[];
 const direct=previewApproach(q);
 assert.equal(direct.steps,5);
 assert.deepEqual(previewApproach({...q,preferShortcuts:true}),direct);
});
test('no door leaves normal routing unchanged',()=>{
 const q=doorFixture();q.layout.doors=[];q.layout.obstacles=[];
 assert.deepEqual(previewApproach({...q,preferShortcuts:true}),previewApproach(q));
});


test('CONTINUITY frees only an expired empty household collection during a confirmed care journey',()=>{
 for(const scenario of ['baseline','due','early','cargo','market','depot','other-goal','healthy','excluded','transit','rejected']){
  const f=fixture();const a=f.residents[0];a.localGoal={x:2,y:4};
  f.life.supply.task={actorId:'a',phase:'COLLECT',food:'bread',quantity:0,startedAt:380,pickedAt:null};
  f.setCare({schemaVersion:2,rooms:{bath:{}},careRooms:[{id:'bath',fixtures:{SHOWER:{x:2,y:4}}}],needs:{a:{bladder:20,hygiene:40}}});
  if(scenario==='early')f.life.supply.task.startedAt=381;
  if(scenario==='cargo')Object.assign(f.life.supply.task,{phase:'DELIVER',quantity:4,pickedAt:400});
  if(scenario==='market')f.life.supply.task.marketId='market';
  if(scenario==='depot'){a.localGoal={x:6,y:2};f.world.careState().careRooms[0].fixtures.SHOWER=a.localGoal;}
  if(scenario==='other-goal')a.localGoal={x:3,y:3};
  if(scenario==='healthy')f.world.careState().needs.a.hygiene=95;
  if(scenario==='transit')a.transit=true;
  if(scenario==='rejected')f.world.npc=()=>({submit:()=>{throw Object.assign(new Error('busy'),{code:'LOCAL_BUSY'});}});
  const before=structuredClone({a,life:f.life});
  f.run({collectionContinuityPilot:scenario!=='baseline',excludeActorIds:scenario==='excluded'?['a']:[]});
  assert.deepEqual(f.actions,scenario==='due'?[{type:'LIFE_SUPPLY_RELEASE',actorId:'a'}]:[],scenario);
  assert.deepEqual({a,life:f.life},before,scenario);
 }
});
