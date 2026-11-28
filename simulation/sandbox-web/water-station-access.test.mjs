import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWaterAction} from '../dist/core/domain-water.js';
import {chooseWaterStationApproach} from './water-station-approach.mjs';
import {createWaterPort} from './operational-world-ports.mjs';
import {dispatchWater} from './house-supply-policy.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG,makeHouseLocalSpaceConfig} from './house-layout.mjs';

function waterState(tile, phase='SOURCE'){
 const station=phase==='SOURCE'?HOUSE_WATER_CONFIG.well:HOUSE_WATER_CONFIG.tank;
 const state={simMinute:101,version:30,people:{nora:{contextId:phase==='SOURCE'?'park':'cafe'}},
  scheduler:{agents:{nora:{needs:{energy:80},activity:'WAIT',transit:null}}},
  localSpace:{positions:{nora:{tile,goal:null}},config:{zones:HOUSE_LAYOUT.regions.filter(r=>r.contextId==='park'||r.contextId==='cafe')}},
  property:{items:{'water-canister':{location:{kind:'CARRIED',id:'nora'}}}},
  houseCare:{waterRemaining:30,residents:{}},
  water:{canisterWater:phase==='SOURCE'?0:5,waterAvailable:20,extractionDay:0,extractedToday:0,
   config:{well:HOUSE_WATER_CONFIG.well,tank:HOUSE_WATER_CONFIG.tank,capacity:600,maxExtractionPerDay:40,pumpMinutes:3,pourMinutes:1},
   task:{id:'water-test',actorId:'nora',phase,startedAt:100,observedAt:100,minutes:0}},
 };
 return {state,station};
}

test('water station accepts a confirmed idle neighbor, not a far tile',()=>{
 for (const phase of ['SOURCE','TANK']) {
  const {state,station}=waterState({x:(phase==='SOURCE'?HOUSE_WATER_CONFIG.well.x:HOUSE_WATER_CONFIG.tank.x)+1,y:stationY(phase)},phase);
  const change=prepareWaterAction(state,{type:'WATER_STEP',actorId:'nora'});
  assert.equal(change.payload.entry.kind,phase==='SOURCE'?'PUMP_STARTED':'POUR_STARTED');
  state.localSpace.positions.nora.tile={x:station.x+2,y:station.y};
  assert.throws(()=>prepareWaterAction(state,{type:'WATER_STEP',actorId:'nora'}),e=>e.code==='WATER_NOT_AT_STATION');
  state.localSpace.positions.nora.tile={x:station.x+1,y:station.y};
  state.localSpace.positions.nora.goal={x:station.x,y:station.y,blockedSteps:0};
  assert.throws(()=>prepareWaterAction(state,{type:'WATER_STEP',actorId:'nora'}),e=>e.code==='WATER_NOT_AT_STATION');
 }
});
function stationY(phase){return phase==='SOURCE'?38:5;}

test('water station approach chooses a reachable, unoccupied neighboring tile',()=>{
 const actor={id:'nora',contextId:'park',localTile:{x:28,y:38},localGoal:null,transit:null};
 const blocker={id:'tim',contextId:'park',localTile:{x:32,y:38},localGoal:null,transit:null};
 const snapshot={residents:[actor,blocker],localDoors:{}};
 const layout={width:80,height:45,obstacles:[],privateRooms:[],doors:[],regions:[{contextId:'park',x:1,y:34,w:78,h:10}]};
 const station={x:32,y:38};
 const approach=chooseWaterStationApproach({snapshot,layout,personId:'nora',station});
 assert.ok(approach,'Neighbor should still be reachable');
 assert.ok(Math.max(Math.abs(approach.x-station.x),Math.abs(approach.y-station.y))<=1);
 assert.notDeepEqual(approach,blocker.localTile);
});

function stubWorld(phase, tile, extraResidents=[]){
 const actions=[];
 const station=phase==='SOURCE'?HOUSE_WATER_CONFIG.well:HOUSE_WATER_CONFIG.tank;
 const resident={id:'nora',localTile:tile,localGoal:null,transit:null};
 const water={simMinute:101,rechargeAt:101,task:{id:'w1',phase,actorId:'nora',startedAt:101},
  config:{well:HOUSE_WATER_CONFIG.well,tank:HOUSE_WATER_CONFIG.tank}};
 const canister={id:'water-canister',location:{kind:phase==='COLLECT'?'STORAGE':'CARRIED',id:phase==='COLLECT'?'house-cabinet':'nora'}};
 const world={frame:()=>({worldVersion:60,residents:[resident,...extraResidents],localDoors:{}}),
  waterState:()=>water,careState:()=>({waterRemaining:30,rooms:{}}),
  // The port now verifies persisted storage geometry and the frozen P06
  // approach separately; the stub must publish both like the real WorldStore.
  localSpaceState:()=>({config:makeHouseLocalSpaceConfig()}),
  propertyState:()=>({items:{'water-canister':canister},storages:{'house-cabinet':makeHouseLocalSpaceConfig().houseProfile.cabinet}}),
  npc:()=>({submit:({action})=>{actions.push(action)}})};
 return {world,actions,station};
}

test('water collection goes to actual cabinet rather than tank',()=>{
 const {world,actions}=stubWorld('COLLECT',{x:HOUSE_LAYOUT.cabinet.access.x,y:HOUSE_LAYOUT.cabinet.access.y});
 dispatchWater(waterPort(world),HOUSE_LAYOUT);
 assert.ok(actions.some(a=>a.type==='PROPERTY_TAKE'),`Expected canister at cabinet, got ${JSON.stringify(actions)}`);
 assert.ok(!actions.some(a=>a.type==='MOVE_LOCAL'));
});

test('water pump starts from adjacent tile when exact station is occupied',()=>{
 const {world,actions}=stubWorld('SOURCE',{x:33,y:38},[{id:'tim',localTile:{x:32,y:38},localGoal:null,transit:null}]);
 dispatchWater(waterPort(world),HOUSE_LAYOUT);
 assert.ok(actions.some(a=>a.type==='WATER_STEP'),`Expected pump start, got ${JSON.stringify(actions)}`);
});

test('water pumping observation requires physical presence throughout the task',()=>{
 const {state,station}=waterState({x:33,y:38},'SOURCE');
 state.water.task.phase='PUMP';state.water.task.minutes=0;
 const accepted=prepareWaterAction(state,{type:'WATER_OBSERVE',actorId:'world'});
 assert.equal(accepted.payload.entry.kind,'MINUTE_CONFIRMED');
 state.localSpace.positions.nora.tile={x:station.x+2,y:station.y};
 const interrupted=prepareWaterAction(state,{type:'WATER_OBSERVE',actorId:'world'});
 assert.equal(interrupted.payload.entry.kind,'INTERRUPTED');
});

test('blocked cabinet access triggers alternative real storage-adjacent tile',()=>{
 const access=HOUSE_LAYOUT.cabinet.access;
 const {world,actions}=stubWorld('STORE',{x:access.x-1,y:access.y+2},[{id:'lea',localTile:{x:access.x,y:access.y},localGoal:null,transit:null}]);
 const snapshot=world.frame();
 const layout=HOUSE_LAYOUT;
 dispatchWater(waterPort(world),layout);
 const move=actions.find(a=>a.type==='MOVE_LOCAL');
 assert.ok(move,`Cabinet return must seek a physical alternative, got ${JSON.stringify(actions)}`);
 assert.notDeepEqual({x:move.x,y:move.y},{x:access.x,y:access.y});
 assert.ok(Math.max(Math.abs(move.x-layout.cabinet.x),Math.abs(move.y-layout.cabinet.y))<=1,
  'Alternative standing tile must pass canonical PROPERTY_STORE adjacency validation');
 const blocker=snapshot.residents.find(r=>r.id==='lea');
 assert.notDeepEqual({x:move.x,y:move.y},blocker.localTile);
});

// These policy fixtures deliberately model only the relevant reads; inactive
// task branches expose null/false, as in the actual WorldStore.
function waterPort(world){
 const optional=['lifeState','gardenState','livelihoodState','civicGreenState','furnishingUserBusy','constructionWorkerOnDuty','marketWorkerOnDuty','workshopWorkerOnDuty','founderAuthorityState'];
 return createWaterPort(Object.assign(Object.fromEntries(optional.map(k=>[k,()=>null])),world));
}
