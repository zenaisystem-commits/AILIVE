import test from 'node:test';
import assert from 'node:assert/strict';
import {createWaterPort} from './operational-world-ports.mjs';
import {dispatchWater} from './house-supply-policy.mjs';
import {prepareWaterAction,waterCandidate,waterRelayCandidates} from '../dist/core/domain-water.js';
import {preparePropertyAction,applyPropertyEvent} from '../dist/core/domain-property.js';

const layout={width:12,height:8,doors:[],obstacles:[],privateRooms:[],regions:[{contextId:'cafe',x:0,y:0,w:12,h:8}],cabinet:{x:2,y:2,access:{x:2,y:3}}};
function fixture({holder=true,near=false,task=null,minute=1961,rule=2,interrupt=null}={}){
 const item={id:'water-canister',kind:'canister',quantity:1,location:holder?{kind:'CARRIED',id:'jonas'}:{kind:'STORAGE',id:'house-cabinet'},owner:{kind:'COMMUNITY',id:null},access:'COMMUNITY'};
 const s={worldId:'ai-living-world-main',version:123,simMinute:minute,people:{jonas:{kind:'NPC',contextId:'cafe'},nora:{kind:'NPC',contextId:'cafe'}},
  scheduler:{agents:{jonas:{activity:'WAIT',needs:{energy:task?75:25}},nora:{activity:'WAIT',needs:{energy:80}}}},
  localSpace:{positions:{jonas:{tile:{x:2,y:3},goal:null},nora:{tile:{x:near?3:8,y:3},goal:null}}},
  houseCare:{waterRemaining:30,residents:{}},property:{items:{'water-canister':item},history:[],storages:{'house-cabinet':{id:'house-cabinet',kind:'CABINET',x:2,y:2,contextId:'cafe'}}},
  water:{canisterWater:0,waterAvailable:90,extractionDay:1,extractedToday:10,rechargeAt:1920,task,history:[],config:{well:{x:9,y:6},tank:{x:2,y:3},refillBelow:60,maxExtractionPerDay:60,pumpMinutes:3,pourMinutes:1,canisterCapacity:10}}};
 const actions=[],controls=[];
 const world={founderAuthorityState:()=>({ruleVersion:rule}),waterState:()=>({...s.water,simMinute:s.simMinute,interruption:interrupt,candidates:Object.keys(s.people).filter(id=>waterCandidate(s,id)),relayCandidates:waterRelayCandidates(s,{allowEmpty:rule===2})}),
  careState:()=>s.houseCare,propertyState:()=>s.property,frame:()=>({worldVersion:s.version,localDoors:{},residents:Object.entries(s.people).map(([id,p])=>({id,contextId:p.contextId,localTile:s.localSpace.positions[id].tile,localGoal:s.localSpace.positions[id].goal}))}),
  waterControl:({action})=>controls.push(action),npc:()=>({submit:({action})=>{actions.push(action);if(action.type==='PROPERTY_HANDOVER'){const e=preparePropertyAction(s,action);applyPropertyEvent(s,e.type,e.payload);}}})};
 return {s,world,actions,controls};
}

test('V2 can recruit a physical helper for an empty stranded canister; legacy cannot',()=>{
 const {s,world,actions}=fixture();
 assert.deepEqual(waterRelayCandidates(s),[]);
 assert.deepEqual(waterRelayCandidates(s,{allowEmpty:true}),['nora']);
 dispatchWater(waterPort(world),layout);
 assert.equal(actions[0]?.type,'MOVE_LOCAL');assert.equal(actions[0].actorId,'nora');
 assert.ok(Math.max(Math.abs(actions[0].x-2),Math.abs(actions[0].y-3))<=1);
 assert.equal(s.property.items['water-canister'].location.id,'jonas');
 // Unit fixture simulates arrival; transfer is the actual canonical command.
 s.localSpace.positions.nora.tile={x:actions[0].x,y:actions[0].y};actions.length=0;
 dispatchWater(waterPort(world),layout);
 assert.equal(actions[0]?.type,'PROPERTY_HANDOVER');assert.equal(s.property.items['water-canister'].location.id,'nora');
 assert.equal(s.water.canisterWater,0);assert.equal(s.houseCare.waterRemaining,30);assert.equal(s.water.waterAvailable,90);
 assert.equal(prepareWaterAction(s,{type:'WATER_PLAN',actorId:'nora'}).payload.entry.phase,'SOURCE');
});

test('relay does not chase a moving holder, send several helpers or enter a private room',()=>{
 const {s,world,actions}=fixture();
 s.localSpace.positions.jonas.goal={x:2,y:4};dispatchWater(waterPort(world),layout);assert.deepEqual(actions,[]);
 s.localSpace.positions.jonas.goal=null;
 const privateLayout={...layout,privateRooms:[{access:'RESIDENT_ONLY',residentId:'jonas',x:0,y:0,w:5,h:6}]};
 dispatchWater(waterPort(world),privateLayout);assert.deepEqual(actions,[]);
});

test('new transport never claims an already committed paid worker in V2',()=>{
 const {world,actions}=fixture({holder:false});
 world.livelihoodState=()=>({active:{actorId:'nora'}});
 dispatchWater(waterPort(world),layout);assert.deepEqual(actions,[]);
 world.livelihoodState=()=>({active:null});
 dispatchWater(waterPort(world),layout);assert.equal(actions[0]?.type,'WATER_PLAN');assert.equal(actions[0].actorId,'nora');
});

test('only V2 gives a bounded empty-canister return window, urgent needs still cancel',()=>{
 const task={actorId:'jonas',phase:'STORE',startedAt:1781,observedAt:1948,minutes:0};
 for(const [rule,minute,interrupt,expected] of [[2,1961,null,'PROPERTY_STORE'],[1,1961,null,'WATER_CANCEL'],[2,1993,null,'WATER_CANCEL'],[2,1961,'URGENT_FOOD','WATER_CANCEL']]){
  const {world,actions}=fixture({task,rule,minute,interrupt});
  dispatchWater(waterPort(world),layout);assert.equal(actions[0]?.type,expected,JSON.stringify({rule,minute,interrupt,actions}));
 }
});

// These policy fixtures deliberately model only the relevant reads; inactive
// task branches expose null/false, as in the actual WorldStore.
function waterPort(world){
 const optional=['lifeState','gardenState','livelihoodState','civicGreenState','furnishingUserBusy','constructionWorkerOnDuty','marketWorkerOnDuty','workshopWorkerOnDuty','founderAuthorityState'];
 return createWaterPort(Object.assign(Object.fromEntries(optional.map(k=>[k,()=>null])),world));
}
