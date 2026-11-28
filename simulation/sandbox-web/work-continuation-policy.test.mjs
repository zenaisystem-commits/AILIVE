import {createWorkContinuationPort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWorkshopAction,applyWorkshopEvent,validateWorkshop} from '../dist/core/domain-workshop.js';
import {WORKSHOP_BLUEPRINT_ID,buildingProductionStations} from '../dist/core/construction-catalog.js';
import {projectWorkContinuations,dispatchWorkContinuations} from './work-continuation-policy.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';

const jobId='craft-continuation-case-123456',recipeId='assembly:candle-set';
const building={id:'maker-1',blueprintId:WORKSHOP_BLUEPRINT_ID,wallTiles:[],
 footprint:{x:52,y:35,w:6,h:4},storage:{id:'maker-storage',kind:'SHED',contextId:'park',x:54,y:36,ownerKind:'COMMUNITY',ownerId:null}};
const station=buildingProductionStations([building])[0];
const layout={width:80,height:45,obstacles:[],privateRooms:[],doors:[],regions:[{x:1,y:34,w:78,h:10,contextId:'park'}]};

function fixture({tile={x:station.x,y:station.y},stock=6,stored=null}={}){
 const s=stored??{version:5,simMinute:100,
  people:{nora:{id:'nora',kind:'NPC',contextId:'park'}},
  localSpace:{positions:{nora:{tile,goal:null}}},
  scheduler:{agents:{nora:{transit:null}}},
  construction:{structures:{'maker-1':structuredClone(building)}},
  property:{schemaVersion:1,profileId:'house-at-courtyard-property-v1',
   storages:{'maker-storage':structuredClone(building.storage)},items:{candles:{
    id:'candles',kind:'candle',quantity:stock,unit:'Stück',title:'Kerzen',condition:'GOOD',
    location:{kind:'STORAGE',id:'maker-storage'},owner:{kind:'COMMUNITY',id:null},access:'COMMUNITY'}},history:[]}};
 const actor={id:'nora',name:'Nora',localTile:tile,contextId:'park',activity:'WAIT',localGoal:null,transit:null};
 const actions=[];let hungry=20,bladder=10,hygiene=95;
 const world={
  frame:()=>({worldVersion:s.version,simMinute:s.simMinute,residents:[actor],localDoors:{}}),
  propertyState:()=>structuredClone(s.property),constructionState:()=>s.construction,
  localSpaceState:()=>({config:{width:HOUSE_LAYOUT.width,height:HOUSE_LAYOUT.height,houseProfile:{layoutRevision:HOUSE_LAYOUT.revision}}}),
  gardenState:()=>null,livelihoodState:()=>null,
  lifeState:()=>({hunger:{nora:hungry}}),careState:()=>({rooms:{},needs:{nora:{bladder,hygiene}}}),
  npc:()=>({submit:({action,expectedVersion,idempotencyKey})=>{
   assert.equal(expectedVersion,s.version);
   if(idempotencyKey!==undefined)assert.match(idempotencyKey,/^work-resume-[0-9a-f]{32}$/);
   actions.push(structuredClone(action));
   if(action.type==='MOVE_LOCAL'){
    actor.localGoal={x:action.x,y:action.y};s.version++;return;
   }
   if(action.type==='USE_LOCAL_DOOR'){s.version++;return;}
   const change=prepareWorkshopAction(s,action);
   applyWorkshopEvent(s,change.type,change.payload);
   s.version++;
  }})
 };
 const issue=action=>world.npc('nora').submit({expectedVersion:s.version,action:{actorId:'nora',...action}});
 const start=()=>issue({type:'WORKSHOP_START',structureId:'maker-1',recipeId,jobId});
 return {s,actor,actions,world,start,issue,layout,
  setNeeds:(data={})=>{hungry=data.hunger??hungry;bladder=data.bladder??bladder;hygiene=data.hygiene??hygiene;},
  step:()=>{s.simMinute++;return dispatchWorkContinuations(createWorkContinuationPort(world),layout)}};
}

test('idle worlds do not create work or even read the expensive work projection',()=>{
 const f=fixture();
 assert.deepEqual(projectWorkContinuations(f.world,f.layout),[]);
 assert.deepEqual(dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout),[]);
 assert.equal(f.actions.length,0);
});

test('accepted order completes only six real, separately dated minutes; stock receipt is exact',()=>{
 const f=fixture();f.start();
 assert.equal(dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout)[0].status,'WORK_MINUTE_NOT_DUE');
 for(let n=1;n<=6;n++){
  const result=f.step();
  assert.equal(result[0]?.operation,'WORK_MINUTE');
  assert.equal(result[0]?.executed,true);
  assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,n);
  assert.equal(dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout)[0].status,
   n===6?'SUBMITTED':'WORK_MINUTE_NOT_DUE',
   'duplicate work cannot be credited; completed jobs may be finalized now');
 }
 // Last minute may be followed by completion without adding a seventh minute.
 assert.equal(f.actions.filter(a=>a.type==='WORKSHOP_WORK_MINUTE').length,6);
 assert.equal(f.s.property.items.candles.quantity,4);
 assert.equal(f.s.property.items[`made-${jobId}`].quantity,1);
 assert.equal(f.s.property.workshop.receipts.length,1);
 assert.deepEqual(dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout),[],'no duplicate output');
 validateWorkshop(f.s);
});

test('urgent needs, care and other activities pause but never erase canonical work',()=>{
 const f=fixture();f.start();f.step();
 f.setNeeds({hunger:88});
 assert.equal(f.step()[0].status,'URGENT_FOOD');
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,1);
 f.setNeeds({hunger:20,bladder:90});
 assert.equal(f.step()[0].status,'URGENT_TOILET');
 f.setNeeds({bladder:10,hygiene:35});
 assert.equal(f.step()[0].status,'URGENT_SHOWER');
 f.setNeeds({hygiene:95});f.actor.activity='REST';
 assert.equal(f.step()[0].status,'ACTOR_BUSY');
 f.actor.activity='WAIT';
 assert.equal(f.step()[0].executed,true,'the saved assignment resumes');
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,2);
});

test('off-site workers are re-routed only when free and a physical route is available',()=>{
 const f=fixture({tile:{x:51,y:35}});
 // Register a real job at its station, then simulate an *interruption* in the
 // fixture. This is a controller policy test, not a physical arrival proof.
 f.actor.localTile={x:station.x,y:station.y};
 f.s.localSpace.positions.nora.tile={x:station.x,y:station.y};
 f.world.npc('nora').submit({expectedVersion:f.s.version,action:{type:'WORKSHOP_START',actorId:'nora',structureId:'maker-1',recipeId,jobId}});
 f.actor.localTile={x:51,y:35};f.s.localSpace.positions.nora.tile={x:51,y:35};
 assert.equal(projectWorkContinuations(f.world,layout)[0].status,'READY_TO_RETURN');
 assert.equal(f.step()[0].operation,'ROUTE');
 assert.deepEqual(f.actions.at(-1),{type:'MOVE_LOCAL',x:station.x,y:station.y,actorId:'nora'});
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,0);
 assert.equal(f.step()[0].status,'ROUTE_ALREADY_ACTIVE','no competing route while moving');
});

test('restart-equivalent job state survives and continues from confirmed credited minutes',()=>{
 const f=fixture();f.start();f.step();f.step();
 const serialized=structuredClone(f.s);
 const reopened=fixture({stored:serialized});
 assert.equal(reopened.s.property.workshop.jobs[jobId].workedMinutes,2);
 assert.equal(projectWorkContinuations(reopened.world,layout)[0].creditedMinutes,2);
 for(let i=2;i<6;i++)reopened.step();
 const complete=dispatchWorkContinuations(createWorkContinuationPort(reopened.world),layout)[0];
 assert.equal(complete.operation,'COMPLETE');
 assert.equal(reopened.s.property.workshop.receipts.length,1);
 validateWorkshop(reopened.s);
});


test('missing ingredients suspend work without creating stock or repeatedly moving workers',()=>{
 const f=fixture();f.start();f.step();
 f.s.property.items.candles.quantity=1;f.s.simMinute++;
 const pending=projectWorkContinuations(f.world,f.layout)[0];
 assert.equal(pending.status,'WAITING_FOR_MATERIALS');
 assert.equal(dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout)[0].executed,false);
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,1);
 f.s.property.items.candles.quantity=4;
 assert.equal(f.step()[0].executed,true);
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,2);
});

test('one inherited workshop job may never be claimed by a second resident',()=>{
 const f=fixture();f.start();
 assert.throws(()=>prepareWorkshopAction(f.s,{type:'WORKSHOP_WORK_MINUTE',actorId:'tim',jobId}),
  error=>error.code==='WORKSHOP_JOB_NOT_FOUND');
 assert.equal(f.s.property.workshop.jobs[jobId].actorId,'nora');
});
