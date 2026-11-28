import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {supplyStationApproach} from './food-supply-policy.mjs';
import {previewRoute} from './route-preview.mjs';
import {createFoodSupplyPort,createFoodNeedsPort} from './operational-world-ports.mjs';
import {findFoodApproach} from './food-approach.mjs';
const actor='lea',rows=[];
function fixture(){
 const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.intervalMinutes=1440;delete seed.socialContacts;delete seed.homeRecovery;
 const c=createLivingCore({databaseFile:':memory:'}),w=c.createWorld(seed);let serial=0;
 const req=(prefix='qa16-route-probe')=>({expectedVersion:w.frame().worldVersion,idempotencyKey:`${prefix}-qa16-route-probe-${++serial}`});
 const submit=a=>w.npc(actor).submit({...req(),action:{actorId:actor,...a}});
 const advance=minutes=>w.advance({...req(),minutes},{includeSnapshot:false});
 const position=()=>w.frame().residents.find(r=>r.id===actor);
 const approach=station=>supplyStationApproach({snapshot:w.frame(),layout:HOUSE_LAYOUT,personId:actor,station,care:null,preferShortcuts:true});
 const walk=station=>{for(let i=0;i<40;i++){const a=position();if(a.localGoal){advance(10);continue;}if(a.contextId===station.contextId&&Math.max(Math.abs(a.localTile.x-station.x),Math.abs(a.localTile.y-station.y))<=1)return;const p=approach(station);if(!p?.action){advance(5);continue;}submit(p.action);advance(p.action.type==='MOVE_LOCAL'?Math.max(1,Math.min(60,p.steps)):1);}throw Error('walk failed');};
 w.openLife(req('life-open'));w.openProperty(req('property-open'));
 const test=(label,p,action)=>{const before=w.frame().worldVersion,taskBefore=w.lifeState().supply.task;let result;try{const r=p.npc(actor).submit({...req(),action:{actorId:actor,...action}});result={status:r.status};}catch(e){result={status:'REJECTED',code:e.code??null,message:e.message};}const after=w.frame().worldVersion;assert.deepEqual(w.lifeState().supply.task,taskBefore);rows.push({label,task:taskBefore,action,result,versionDelta:after-before});};
 return {c,w,submit,advance,position,walk,approach,test};
}
function wrong(f){const origin=f.position().localTile;const stations=[f.w.lifeState().fridge,f.w.lifeState().supply.depot,f.w.propertyState().storages['house-cabinet']];for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){const target={x:origin.x+dx,y:origin.y+dy};if(stations.some(s=>Math.max(Math.abs(s.x-target.x),Math.abs(s.y-target.y))<=2))continue;const route=previewRoute({snapshot:f.w.frame(),layout:HOUSE_LAYOUT,personId:actor,target});if(route.status==='REACHABLE')return {type:'MOVE_LOCAL',...target};}throw Error('no unrelated reachable tile');}
test('real P07 food-supply and meal routes allow only current destinations',()=>{
for(const phase of ['COLLECT','DELIVER'])for(const positive of [true,false]){
 const f=fixture();try{const {w,walk,submit,test,approach}=f;walk(w.lifeState().fridge);submit({type:'LIFE_TAKE',food:'bread',receiptId:'food-qa16-probe-take'});submit({type:'LIFE_EAT',food:'bread',receiptId:'food-qa16-probe-eat'});submit({type:'LIFE_SUPPLY_ASSIGN',food:'bread'});if(phase==='DELIVER'){walk(w.lifeState().supply.depot);submit({type:'LIFE_SUPPLY_PICKUP'});}assert.equal(w.lifeState().supply.task.phase,phase);const a=positive?approach(phase==='COLLECT'?w.lifeState().supply.depot:w.lifeState().fridge)?.action:wrong(f);assert.ok(a);test(`${phase}:${positive?'canonical':'unrelated'}`,createFoodSupplyPort(w),a);}finally{f.c.close();}
}
for(const positive of [true,false]){const f=fixture();try{const {w,test}=f;const route=findFoodApproach({snapshot:w.frame(),layout:HOUSE_LAYOUT,personId:actor,fridge:w.lifeState().fridge,careClosed:[]});assert.ok(route);test(`FOOD_NEED:${positive?'canonical':'unrelated'}`,createFoodNeedsPort(w),positive?{type:'MOVE_LOCAL',...route.target}:wrong(f));}finally{f.c.close();}}
assert.equal(rows.length,6);
for(const r of rows){
 const positive=r.label.endsWith(':canonical');
 assert.equal(r.result.status,positive?'COMMITTED':'REJECTED',JSON.stringify(r));
 assert.equal(r.versionDelta,positive?1:0);
 if(!positive)assert.equal(r.result.code,'OPERATIONAL_COMMAND_INVALID');
}
});

test('real P07 closed bedroom door permits the depot staging tile and opening, not another door',()=>{
 const f=fixture();try{
  const {w,walk,submit,advance,position,approach,test:probe}=f;
  walk(w.lifeState().fridge);
  submit({type:'LIFE_TAKE',food:'bread',receiptId:'food-qa17-door-take'});
  submit({type:'LIFE_EAT',food:'bread',receiptId:'food-qa17-door-eat'});
  submit({type:'LIFE_SUPPLY_ASSIGN',food:'bread'});
  const travel=target=>{
   submit({type:'MOVE_LOCAL',...target});
   for(let i=0;i<120&&position().localGoal;i++)advance(1);
   assert.deepEqual(position().localTile,target);
  };
  travel({x:8,y:14});
  submit({type:'USE_LOCAL_DOOR',doorId:'room-door-lea',open:false});
  travel({x:8,y:13});
  const port=createFoodSupplyPort(w);
  const stage=approach(w.lifeState().supply.depot)?.action;
  assert.deepEqual(stage,{type:'MOVE_LOCAL',x:8,y:14});
  probe('wrong door',port,{type:'USE_LOCAL_DOOR',doorId:'room-door-mia',open:true});
  probe('legitimate staging',port,stage);
  for(let i=0;i<5&&position().localGoal;i++)advance(1);
  const door=approach(w.lifeState().supply.depot)?.action;
  assert.deepEqual(door,{type:'USE_LOCAL_DOOR',doorId:'room-door-lea',open:true});
  probe('legitimate door',port,door);
  assert.equal(w.frame().localDoors['room-door-lea'],true);
  assert.equal(rows.at(-3).result.code,'OPERATIONAL_COMMAND_INVALID');
  assert.equal(rows.at(-3).versionDelta,0);
  assert.equal(rows.at(-2).result.status,'COMMITTED');
  assert.equal(rows.at(-1).result.status,'COMMITTED');
 }finally{f.c.close();}
});
