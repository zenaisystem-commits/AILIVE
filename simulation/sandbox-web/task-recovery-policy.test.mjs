import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCareAction,applyCareEvent} from '../dist/core/domain-house-care.js';
import {prepareWaterAction,waterCandidate,waterRelayCandidates} from '../dist/core/domain-water.js';
import {applyPropertyEvent,preparePropertyAction} from '../dist/core/domain-property.js';
import {dispatchGarden} from './garden-policy.mjs';
import {dispatchProperty,dispatchWater} from './house-supply-policy.mjs';
import {dispatchHouseholdProcurement} from './household-procurement-policy.mjs';
import {chooseWaterStationApproach} from './water-station-approach.mjs';
import {HOUSE_LAYOUT} from './house-layout.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {chooseNewTask} from './resident-task-arbiter.mjs';
import {listResidentChoices} from './cognition-bridge.mjs';

const plot={id:'y-garden-1',x:16,y:39,contextId:'park',plantedAt:null,tendedAt:null};
function gardenWorld({active=true,tile={x:18,y:39}}={}){
 const actions=[];
 const actor={id:'nora',localTile:tile,localGoal:null,transit:null,contextId:'park'};
 const blocker={id:'tim',localTile:{x:16,y:39},localGoal:null,transit:{kind:'TEST'},contextId:'park'};
 const frame={simMinute:500,worldVersion:42,residents:[actor,blocker],localDoors:{}};
 const garden={job:active?{actorId:'nora',plotId:plot.id,phase:'PLANT',assignedAt:490,observedAt:null}:null,
  seeds:6,stored:0,plots:[plot]};
 const life={hunger:{nora:40,tim:40},residents:{},fridge:{x:25,y:5,contextId:'cafe'},supply:{task:null}};
 const world={frame:()=>frame,gardenState:()=>garden,lifeState:()=>life,
  careState:()=>null,waterState:()=>null,livelihoodState:()=>({availableOffers:0,active:null}),
  householdState:()=>({balanceCents:60000}),
  npc:()=>({personality:()=>({traits:{curiosity:8,persistence:8}}),submit:({action})=>actions.push(action)})};
 return {world,actions,actor};
}

test('garden worker tries a valid plot neighbor rather than illegally working from two tiles away',()=>{
 const {world,actions,actor}=gardenWorld();
 dispatchGarden(world,HOUSE_LAYOUT);
 assert.ok(!actions.some(a=>a.type==='GARDEN_STEP'),'An approach tile is not proof of arrival at the plot');
 const move=actions.find(a=>a.type==='MOVE_LOCAL');
 assert.ok(move,`Expected an alternate physical approach; got ${JSON.stringify(actions)}`);
 assert.ok(Math.max(Math.abs(move.x-plot.x),Math.abs(move.y-plot.y))<=1);
 assert.notDeepEqual({x:move.x,y:move.y},{x:plot.x,y:plot.y});
 actor.localTile={x:move.x,y:move.y}; actions.length=0;
 dispatchGarden(world,HOUSE_LAYOUT);
 assert.ok(actions.some(a=>a.type==='GARDEN_STEP'),'Work is authorized only after the real arrival');
});

test('Mind and offline dispatch agree when a garden plot is occupied but a neighbor is reachable',()=>{
 const {world,actions}=gardenWorld({active:false});
 const option=listResidentChoices(world,HOUSE_LAYOUT).find(c=>c.kind==='GARDEN');
 assert.equal(option?.id,'GARDEN:nora');
 const chosen=chooseNewTask(world,HOUSE_LAYOUT);
 assert.equal(chosen?.personId,option.personId);
 assert.equal(chosen?.reason,'GARDEN_PLANT_READY');
 dispatchGarden(world,HOUSE_LAYOUT,{preferredActorId:chosen.personId});
 assert.ok(actions.some(a=>a.type==='GARDEN_ASSIGN'&&a.plotId===plot.id));
});

test('station approach excludes another resident reserved destination',()=>{
 const snapshot={residents:[
  {id:'nora',localTile:{x:28,y:38},localGoal:null,transit:null},
  {id:'tim',localTile:{x:38,y:38},localGoal:{x:31,y:38},transit:null}],localDoors:{}};
 const layout={width:80,height:45,obstacles:[],privateRooms:[],doors:[],regions:[{contextId:'park',x:1,y:34,w:78,h:10}]};
 const choice=chooseWaterStationApproach({snapshot,layout,personId:'nora',station:{x:32,y:38}});
 assert.ok(choice);
 assert.notDeepEqual(choice,{x:31,y:38});
});

test('returning borrowed soap waits for the active job instead of pulling a worker off the P07 desk',()=>{
 const {world,actions,actor}=gardenWorld({active:false,tile:{x:71,y:9}});
 actor.contextId='work';
 const soap={id:'soap',kind:'soap',location:{kind:'CARRIED',id:actor.id}};
 const completedWork={active:{actorId:actor.id}};
 world.livelihoodState=()=>completedWork;
 world.propertyState=()=>({items:{soap},history:[{kind:'TAKE',actorId:actor.id,itemId:soap.id,id:'prop-auto-soap',minute:420}]});
 dispatchProperty(world,P07);
 assert.deepEqual(actions,[]);
 completedWork.active=null;
 dispatchProperty(world,P07,{shortElectiveActorIds:[actor.id]});
 assert.deepEqual(actions,[],'a verified short observation defers a nonessential return');
 dispatchProperty(world,P07,{shortElectiveActorIds:['tim']});
 assert.equal(actions[0]?.type,'MOVE_LOCAL');
 assert.ok(Math.max(Math.abs(actions[0].x-P07.cabinet.x),Math.abs(actions[0].y-P07.cabinet.y))<=1);
});

test('water source that becomes empty produces authorized cancellation instead of repeated empty pumping',()=>{
 const actions=[];
 const water={simMinute:510,rechargeAt:500,block:'WELL_EMPTY',
  task:{actorId:'nora',phase:'SOURCE',startedAt:500},config:{well:{x:32,y:38},tank:{x:40,y:5}}};
 const world={waterState:()=>water,careState:()=>({waterRemaining:30}),
  propertyState:()=>({items:{'water-canister':{location:{kind:'CARRIED',id:'nora'}}}}),
  frame:()=>({worldVersion:200,residents:[]}),npc:()=>({submit:({action})=>actions.push(action)})};
 dispatchWater(world,HOUSE_LAYOUT);
 assert.deepEqual(actions,[{actorId:'nora',type:'WATER_CANCEL',reason:'WELL_EMPTY'}]);
});

test('a paused full canister can physically change hands and resume delivery',()=>{
 const canister={id:'water-canister',location:{kind:'CARRIED',id:'tim'}};
 const s={worldId:'ai-living-world-main',version:240,simMinute:510,
  people:{tim:{kind:'NPC',contextId:'park'},nora:{kind:'NPC',contextId:'park'}},
  localSpace:{positions:{tim:{tile:{x:32,y:38},goal:null},nora:{tile:{x:34,y:38},goal:null}}},
  scheduler:{agents:{tim:{activity:'WAIT',needs:{energy:20}},nora:{activity:'WAIT',needs:{energy:70}}}},
  houseCare:{waterRemaining:38,residents:{}},property:{items:{'water-canister':canister},history:[]},
  water:{canisterWater:10,task:null,rechargeAt:480,waterAvailable:40,history:[],config:{refillBelow:60}}};
 const actions=[];
 const world={
  frame:()=>({worldVersion:s.version,residents:Object.entries(s.people).map(([id,state])=>
   ({id,localTile:s.localSpace.positions[id].tile,contextId:state.contextId}))}),
  waterState:()=>({...s.water,simMinute:s.simMinute,candidates:Object.keys(s.people).filter(id=>waterCandidate(s,id)),
   relayCandidates:waterRelayCandidates(s)}),careState:()=>s.houseCare,propertyState:()=>s.property,
  waterControl:({action})=>actions.push(action.type),npc:()=>({submit:({action})=>{
   const event=preparePropertyAction(s,action);applyPropertyEvent(s,event.type,event.payload);
  }})};
 dispatchWater(world,P07);
 assert.deepEqual(actions,['WATER_WAIT']);
 assert.equal(canister.location.id,'tim');
 s.localSpace.positions.nora.tile.x=33;
 dispatchWater(world,P07);
 assert.equal(s.property.history.at(-1)?.kind,'HANDOVER');
 assert.equal(canister.location.id,'nora');
 assert.equal(s.water.canisterWater,10);
 const plan=prepareWaterAction(s,{type:'WATER_PLAN',actorId:'nora'});
 assert.equal(plan.payload.entry.phase,'TANK');
});

test('household can try another valid food if the first purchase is rejected',()=>{
 const actions=[];
 const life={fridge:{stock:{apple:0,bread:0}},supply:{remaining:{apple:0,bread:0},task:null},
  residents:{nora:{inventory:{apple:0,bread:0}}}};
 const household={pending:null,balanceCents:60000,marketAvailable:{apple:12,bread:12},
  marketReserved:{apple:0,bread:0}};
 const world={householdState:()=>household,lifeState:()=>life,
  frame:()=>({simMinute:480,worldVersion:45,residents:[{id:'nora',localTile:{x:10,y:10},transit:null}]}),
  careState:()=>null,waterState:()=>null,
  npc:()=>({submit:({action})=>{
   actions.push(action);
   if(action.food==='apple')throw Object.assign(new Error('unavailable'),{code:'HOUSEHOLD_MARKET_EMPTY'});
  }})};
 dispatchHouseholdProcurement(world);
 assert.deepEqual(actions.map(a=>a.food),['apple','bread']);
 assert.deepEqual(actions.map(a=>a.type),['HOUSEHOLD_ORDER','HOUSEHOLD_ORDER']);
});


test('water failure reason is validated against the source and survives the canonical event',()=>{
 const s={version:100,simMinute:510,people:{nora:{kind:'NPC'}},
  scheduler:{agents:{nora:{needs:{energy:80},activity:'WAIT',transit:null}}},
  localSpace:{positions:{nora:{tile:{x:31,y:38},goal:null}}},
  houseCare:{waterRemaining:30,residents:{}},property:{items:{'water-canister':{location:{kind:'CARRIED',id:'nora'}}}},
  water:{waterAvailable:0,canisterWater:0,extractionDay:0,extractedToday:0,
   config:{maxExtractionPerDay:40},task:{actorId:'nora',phase:'SOURCE',startedAt:500,observedAt:500,minutes:0}}};
 const event=prepareWaterAction(s,{type:'WATER_CANCEL',actorId:'nora',reason:'WELL_EMPTY'});
 assert.equal(event.payload.entry.kind,'PAUSED');
 assert.equal(event.payload.entry.reason,'WELL_EMPTY');
 assert.throws(()=>prepareWaterAction(s,{type:'WATER_CANCEL',actorId:'nora',reason:'DAILY_LIMIT'}),
  e=>e.code==='WATER_INVALID_ACTION','A resident cannot invent a source-failure cause');
 const legacy=prepareWaterAction(s,{type:'WATER_CANCEL',actorId:'nora'});
 assert.equal(legacy.payload.entry.reason,'INTERRUPTED','Historical two-field cancellation keeps its outcome');
});

test('garden releases a long-inaccessible elective job instead of holding it indefinitely',()=>{
 const {world,actions}=gardenWorld();
 world.gardenState().job.assignedAt=300;
 const obstacles=[];
 for(let y=38;y<=40;y++)for(let x=15;x<=17;x++)obstacles.push({x,y});
 const blockedLayout={...HOUSE_LAYOUT,obstacles:[...HOUSE_LAYOUT.obstacles,...obstacles]};
 dispatchGarden(world,blockedLayout);
 assert.ok(actions.some(a=>a.type==='GARDEN_RELEASE'),`Expected a validated release: ${JSON.stringify(actions)}`);
 assert.ok(!actions.some(a=>a.type==='GARDEN_STEP'));
});

test('purpose-driven property dispatch suppresses speculative loans but preserves physical recovery',()=>{
 const {world,actions,actor}=gardenWorld({active:false,tile:{x:71,y:9}});
 actor.contextId='work';world.careState=()=>({needs:{nora:{hygiene:50,bladder:10}}});
 const soap={id:'soap',kind:'soap',quantity:3,access:'COMMUNITY',owner:{kind:'COMMUNITY',id:null},location:{kind:'STORAGE',id:'house-cabinet'}};
 const history=[];world.propertyState=()=>({items:{soap},history});
 dispatchProperty(world,P07,{purposeDriven:true});assert.deepEqual(actions,[]);
 dispatchProperty(world,P07);assert.equal(actions[0]?.type,'MOVE_LOCAL');actions.length=0;
 soap.location={kind:'CARRIED',id:actor.id};history.push({kind:'TAKE',actorId:actor.id,itemId:soap.id,id:'prop-auto-soap',minute:420});
 dispatchProperty(world,P07,{purposeDriven:true,shortElectiveActorIds:[actor.id]});assert.deepEqual(actions,[]);
 dispatchProperty(world,P07,{purposeDriven:true});assert.equal(actions[0]?.type,'MOVE_LOCAL');
});

test('normal water refill respects personal reservations, emergency and carried cargo do not',()=>{
 const actions=[];let tank=20,ids=['nora','tim'],carried=false;
 const w={waterState:()=>({simMinute:500,rechargeAt:480,task:null,config:{refillBelow:60,tank:{x:5,y:5}},history:[],candidates:[...ids]}),careState:()=>({waterRemaining:tank}),propertyState:()=>({items:{'water-canister':{location:carried?{kind:'CARRIED',id:'nora'}:{kind:'STORAGE',id:'house-cabinet'}}}}),frame:()=>({worldVersion:42,residents:[{id:'nora',localTile:{x:54,y:10}},{id:'tim',localTile:{x:55,y:10}}]}),npc:()=>({submit:({action})=>actions.push(action)}),waterControl:()=>assert.fail('no invented waiting event')};
 const run=()=>dispatchWater(w,HOUSE_LAYOUT,{shortElectiveActorIds:['nora']});
 run();assert.equal(actions.pop().actorId,'tim');
 ids=['nora'];run();assert.deepEqual(actions,[]);
 tank=4;run();assert.equal(actions.pop().actorId,'nora');
 tank=20;carried=true;run();assert.equal(actions.pop().actorId,'nora');
});

test('a completed legacy loan must not reclaim a newly borrowed workshop material',()=>{
 const {world,actions,actor}=gardenWorld({active:false,tile:{x:71,y:9}});
 actor.contextId='work';
 const candle={id:'candle',kind:'candle',location:{kind:'CARRIED',id:actor.id}};
 const history=[{kind:'TAKE',actorId:actor.id,itemId:candle.id,id:'prop-auto-take-10',minute:400},
  {kind:'STORE',actorId:actor.id,itemId:candle.id,id:'prop-auto-return-11',minute:420},
  {kind:'TAKE',actorId:actor.id,itemId:candle.id,id:'prop-craft-supply-new',minute:460}];
 world.propertyState=()=>({items:{candle},history});
 dispatchProperty(world,P07,{purposeDriven:true});
 assert.deepEqual(actions,[],'the current loan belongs to the workshop, not the legacy errand');
 history.push({kind:'STORE',actorId:actor.id,itemId:candle.id,id:'prop-craft-return-20',minute:470},
  {kind:'TAKE',actorId:actor.id,itemId:candle.id,id:'prop-auto-take-21',minute:475},
  {kind:'DENIED',actorId:'tim',itemId:candle.id,id:'prop-denied-test',minute:480});
 dispatchProperty(world,P07,{purposeDriven:true});
 assert.equal(actions[0]?.type,'MOVE_LOCAL','a current legacy loan remains recoverable after a denied attempt');
});


// A multi-room house may exist before any cottage is built. Empty slots are
// never a resident identity; the same lease must be selected for start/cancel.
function careLeaseFixture(){
 const rooms=[{id:'wc',x:1,y:1,w:2,h:2,fixtures:{TOILET:{x:1,y:1}}},
  {id:'bath',x:5,y:5,w:2,h:2,fixtures:{SHOWER:{x:5,y:5}}}];
 const state={simMinute:500,people:{lea:{kind:'NPC'},tim:{kind:'NPC'}},
  localSpace:{config:{houseProfile:{careRooms:rooms}},positions:{lea:{tile:{x:5,y:5},goal:null},tim:{tile:{x:8,y:8},goal:null}}},
  scheduler:{agents:{lea:{activity:'WAIT',transit:null},tim:{activity:'WAIT',transit:null}}},
  houseCare:{schemaVersion:2,waterRemaining:80,waterUsed:0,residents:{lea:{hygieneBase:30,bladderBase:20,atMinute:500}},
   rooms:{wc:{session:null,reservation:null},bath:{session:null,reservation:null}},history:[]}};
 const act=(action)=>{const event=prepareCareAction(state,action);applyCareEvent(state,event.type,event.payload);return event;};
 act({type:'CARE_RESERVE',actorId:'lea',kind:'SHOWER',roomId:'bath'});
 return {state,act};
}
test('multi-room care before cottage construction starts the actual reserved second room',()=>{
 const {state,act}=careLeaseFixture();
 assert.equal(act({type:'CARE_START',actorId:'lea',kind:'SHOWER'}).payload.roomId,'bath');
 assert.equal(state.houseCare.rooms.wc.session,null);
 assert.equal(state.houseCare.rooms.bath.session.personId,'lea');
});
test('multi-room care cancellation releases only the real owner lease before cottage construction',()=>{
 const {state,act}=careLeaseFixture();
 assert.throws(()=>act({type:'CARE_CANCEL',actorId:'tim'}),{code:'CARE_NOT_OWNER'});
 assert.equal(state.houseCare.rooms.bath.reservation.personId,'lea');
 assert.equal(act({type:'CARE_CANCEL',actorId:'lea'}).payload.roomId,'bath');
 assert.equal(state.houseCare.rooms.bath.reservation,null);
 assert.equal(state.houseCare.rooms.wc.reservation,null);
 assert.equal(state.houseCare.waterRemaining,80);
});
test('multi-room care expires, can be reassigned, and charges only a completed session',()=>{
 const {state,act}=careLeaseFixture();
 state.simMinute=620;
 assert.equal(act({type:'CARE_REVIEW',actorId:'world'}).payload.roomId,'bath');
 assert.equal(state.houseCare.rooms.bath.reservation,null);
 assert.equal(state.houseCare.waterRemaining,80);
 act({type:'CARE_RESERVE',actorId:'lea',kind:'SHOWER',roomId:'bath'});
 act({type:'CARE_START',actorId:'lea',kind:'SHOWER'});
 state.simMinute++;
 act({type:'CARE_OBSERVE',actorId:'world',personId:'lea'});
 act({type:'CARE_CANCEL',actorId:'lea'});
 assert.equal(state.houseCare.waterRemaining,80);
 assert.equal(state.houseCare.rooms.bath.session,null);
 act({type:'CARE_RESERVE',actorId:'lea',kind:'SHOWER',roomId:'bath'});
 act({type:'CARE_START',actorId:'lea',kind:'SHOWER'});
 for(let i=0;i<6;i++){
  state.simMinute++;
  act({type:'CARE_OBSERVE',actorId:'world',personId:'lea'});
 }
 act({type:'CARE_FINISH',actorId:'lea'});
 assert.equal(state.houseCare.rooms.bath.session,null);
 assert.equal(state.houseCare.waterRemaining,75);
 assert.equal(state.houseCare.waterUsed,5);
 assert.deepEqual(state.houseCare.history.map(r=>r.result),['INTERRUPTED','CANCELLED','COMPLETED']);
});
