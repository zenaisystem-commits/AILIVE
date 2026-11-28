import test from 'node:test';
import assert from 'node:assert/strict';
import {previewBasketSupply} from './basket-supply-policy.mjs';
import {supplyStationApproach,dispatchFoodSupply} from './food-supply-policy.mjs';
const basket='basket-1', personId='a';
function fixture({held=false,atDepot=false}={}){
 const layout={width:32,height:9,regions:[{contextId:'park',x:0,y:0,w:32,h:9}],obstacles:[],doors:[]};
 const snapshot={simMinute:600,worldVersion:17,localDoors:{},residents:[{id:'a',contextId:'park',localTile:{x:atDepot?27:4,y:4},localGoal:null}]};
 const depot={x:28,y:4,contextId:'park'},fridge={x:3,y:4,contextId:'park',stock:{bread:3,apple:5}};
 const life={schemaVersion:2,simMinute:600,hunger:{a:20},residents:{a:{inventory:{}}},fridge,supply:{depot,remaining:{bread:50,apple:50},task:{actorId:'a',food:'bread',phase:'COLLECT',startedAt:590,quantity:0,pickedAt:null}}};
 const item={id:basket,kind:'basket',quantity:1,owner:{kind:'COMMUNITY',id:null},access:'COMMUNITY',location:held?{kind:'CARRIED',id:'a'}:{kind:'STORAGE',id:'house-cabinet'}};
 const property={items:{[basket]:item},storages:{'house-cabinet':{id:'house-cabinet',kind:'CABINET',ownerKind:'COMMUNITY',ownerId:null,x:5,y:4,contextId:'park'}},maintenance:{roots:{[basket]:structuredClone(item)},durability:{[basket]:36},job:null}};
 const q={snapshot,layout,life,property,garden:{stored:0,plots:[]},care:{needs:{a:{bladder:10,hygiene:100}}},personId,food:'bread',stationApproach:supplyStationApproach};
 return {q,item,preview:()=>previewBasketSupply(q)};
}
test('stored basket compares two physical trips, acquisition and return; does not mutate state',()=>{const f=fixture(),before=structuredClone({...f.q,stationApproach:null});const p=f.preview();assert.equal(p.choice,'BASKET');assert.equal(p.candidates[0].quantity,8);assert.equal(p.candidates[0].source,'CABINET');assert.equal(p.candidates[0].nextAction.type,'PROPERTY_TAKE');assert.ok(p.candidates[0].saving>0);assert.deepEqual({...f.q,stationApproach:null},before);});
test('held basket is preferred at the depot, with an exact authorized pickup proposal',()=>{const f=fixture({held:true,atDepot:true});const p=f.preview();assert.equal(p.choice,'BASKET');assert.deepEqual(p.candidates[0].nextAction,{type:'LIFE_SUPPLY_PICKUP',basketId:basket});assert.equal(p.candidates[0].delay,0);});
for(const [label,mutate] of [
 ['too little stock',f=>f.q.life.supply.remaining.bread=4],['target too full',f=>f.q.life.fridge.stock.bread=36],
 ['foreign ownership',f=>{f.item.owner={kind:'RESIDENT',id:'b'};f.item.access='OWNER_ONLY';}],
 ['another carrier',f=>f.item.location={kind:'CARRIED',id:'b'}],['broken',f=>f.q.property.maintenance.durability[basket]=0],
 ['reserved',f=>f.q.property.maintenance.job={target:basket,inputs:[]}],['full hands',f=>{for(let i=0;i<3;i++)f.q.property.items['item'+i]={id:'item'+i,kind:'soap',location:{kind:'CARRIED',id:'a'}};}],
 ['care',f=>f.q.care.needs.a.bladder=73],['hunger',f=>f.q.life.hunger.a=78],['recovery',f=>f.q.activity={actors:{a:{recoveryRequired:true}}}],
 ['harvest demand',f=>f.q.garden.advanced={jobs:[{phase:'HARVEST',actorId:'b'}]}],['ripe plot',f=>f.q.garden.plots=[{plantedAt:-2000,tendedAt:-1990,cropCycle:'adaptive',selectedCrop:'lettuce'}]],
 ['market',f=>f.q.marketId='market'],['cottage',f=>f.q.cottage={residentId:'a'}],['task conflict',f=>f.q.life.supply.task.actorId='b'],
 ['late collection',f=>f.q.life.supply.task.startedAt=483],['unreachable route',f=>f.q.layout.obstacles=Array.from({length:9},(_,y)=>({x:15,y}))],
 ['urgent detour',f=>{f.q.life.fridge.stock={bread:0,apple:0};f.q.property.storages['house-cabinet'].x=0;}],
 ['unprofitable detour',f=>{f.q.property.storages['house-cabinet'].x=0;f.q.property.storages['house-cabinet'].y=8;f.q.snapshot.residents[0].localTile={x:27,y:4};}]
])test(`normal fallback: ${label}`,()=>{const f=fixture();mutate(f);assert.equal(f.preview().choice,'NORMAL');});
test('borrowed held basket requires enough remaining loan time',()=>{const f=fixture({held:true,atDepot:true});f.item.owner={kind:'RESIDENT',id:'b'};f.item.access='OWNER_ONLY';const c={itemId:basket,status:'BORROWED',recipientId:'a',acceptedAt:590,duration:100};f.q.property.maintenance.trade={contracts:[c]};assert.equal(f.preview().choice,'BASKET');c.duration=15;assert.equal(f.preview().choice,'NORMAL');});
test('explicit dispatch and seed gates both required; rejection retains ordinary pickup',()=>{for(const [flag,pilot,reject,expected] of [[0,true,false,[null]],[1,false,false,[null]],[1,true,false,[basket]],[1,true,true,[basket,null]]]){
 const f=fixture({held:true,atDepot:true}),actions=[];const q=f.q;
 const w={frame:()=>q.snapshot,lifeState:()=>q.life,careState:()=>q.care,waterState:()=>null,gardenState:()=>q.garden,propertyState:()=>q.property,localSpaceState:()=>({config:{autonomy:{taskContinuity:1,basketSupply:flag}}}),npc:()=>({submit:({action})=>{actions.push(action.basketId??null);if(reject&&action.basketId)throw Object.assign(Error('unavailable'),{code:'LIFE_SUPPLY_BASKET_UNAVAILABLE'});}})};
 dispatchFoodSupply(w,q.layout,null,{adaptive:true,basketPilot:pilot});assert.deepEqual(actions,expected);
 }});
test('active service and offered basket cannot be proposed',()=>{const f=fixture({held:true,atDepot:true});f.q.property.maintenance.services={contracts:[{status:'ACTIVE',kind:'REPAIR',target:basket,inputs:[]}]};assert.equal(f.preview().choice,'NORMAL');delete f.q.property.maintenance.services;f.q.property.maintenance.trade={contracts:[{itemId:basket,status:'OFFERED',expires:700}]};assert.equal(f.preview().choice,'NORMAL');});
test('explicit preview is still read-only when stored basket is unavailable to the dispatcher',()=>{const f=fixture({atDepot:true}),q=f.q,actions=[];const w={frame:()=>q.snapshot,lifeState:()=>q.life,careState:()=>q.care,waterState:()=>null,gardenState:()=>q.garden,propertyState:()=>q.property,localSpaceState:()=>({config:{autonomy:{taskContinuity:1,basketSupply:1}}}),npc:()=>({submit:({action})=>actions.push(action)})};dispatchFoodSupply(w,q.layout,null,{adaptive:true,basketPilot:true});assert.deepEqual(actions,[{actorId:'a',type:'LIFE_SUPPLY_PICKUP'}]);});

test('return provenance recognizes only current successful shared-cabinet acquisition',async()=>{
 const {supplyBasketReturns}=await import('./basket-supply-policy.mjs');
 const f=fixture({held:true}),{q}=f,p=q.property;
 const take={id:'prop-basket-supply-take-123',kind:'TAKE',actorId:'a',storageId:'house-cabinet',itemId:basket};
 p.history=[take];const returns=()=>supplyBasketReturns({property:p,life:q.life,simMinute:600}).map(i=>i.id);
 assert.deepEqual(returns(),[basket]);p.history.push({...take,kind:'DENIED'});assert.deepEqual(returns(),[basket]);
 p.history.push({...take,kind:'HANDOVER'});assert.deepEqual(returns(),[]);p.history=[{...take,id:'prop-manual-take-123'}];assert.deepEqual(returns(),[]);
 p.history=[take];q.life.supply.task={...q.life.supply.task,phase:'DELIVER',basketId:basket};assert.deepEqual(returns(),[]);
 delete q.life.supply.task.basketId;p.maintenance.durability[basket]=0;assert.deepEqual(returns(),[basket]);
 p.maintenance.trade={contracts:[{itemId:basket,status:'BORROWED'}]};assert.deepEqual(returns(),[]);
 delete p.maintenance.trade;f.item.owner={kind:'RESIDENT',id:'a'};assert.deepEqual(returns(),[]);
});

test('acquisition requires third explicit gate; timeout releases before retrying and return respects needs',()=>{
 const f=fixture(),q=f.q,actions=[];q.property.storages['house-cabinet'].id='house-cabinet';q.property.history=[];
 const w={frame:()=>q.snapshot,lifeState:()=>q.life,careState:()=>q.care,waterState:()=>null,gardenState:()=>q.garden,propertyState:()=>q.property,livelihoodState:()=>null,localSpaceState:()=>({config:{autonomy:{taskContinuity:1,basketSupply:1}}}),npc:()=>({submit:({action})=>actions.push(action)})};
 const run=opts=>dispatchFoodSupply(w,q.layout,null,{adaptive:true,basketPilot:true,...opts});
 run({basketAcquisitionPilot:false});assert.equal(actions.at(-1).type,'MOVE_LOCAL');
 run({basketAcquisitionPilot:true});assert.equal(actions.at(-1).type,'PROPERTY_TAKE');assert.match(actions.at(-1).receiptId,/^prop-basket-supply-take-/);
 f.item.location={kind:'CARRIED',id:'a'};q.property.history.push({kind:'TAKE',id:actions.at(-1).receiptId,itemId:basket,actorId:'a',storageId:'house-cabinet'});
 q.life.supply.task.startedAt=480;run({basketAcquisitionPilot:true});assert.equal(actions.at(-1).type,'LIFE_SUPPLY_RELEASE');
 q.life.supply.task=null;q.life.fridge.stock={bread:8,apple:8};q.care.needs.a.bladder=85;const before=actions.length;run({basketAcquisitionPilot:true});assert.equal(actions.length,before);
 q.care.needs.a.bladder=10;run({basketAcquisitionPilot:true});assert.equal(actions.at(-1).type,'PROPERTY_STORE');assert.match(actions.at(-1).receiptId,/^prop-basket-supply-return-/);
});

// The pilot may only spend one dispatch opportunity on a nearby independent
// return; real property authorization stays in the domain.
test('custody pilot opens a short independent return window, with hard fallbacks',()=>{
 for(const scenario of ['baseline','near','care','reserved','low-stock','same-actor','long-route','expiring','rejected']){
  const f=fixture({held:true}),q=f.q,actions=[],checks=[];
  q.property.history=[{kind:'TAKE',id:'prop-basket-supply-take-123',itemId:basket,actorId:'a',storageId:'house-cabinet'}];
  q.snapshot.residents.push({id:'b',contextId:'park',localTile:{x:27,y:4},localGoal:null});
  q.life.supply.task.actorId='b';q.life.supply.task.startedAt=590;q.life.hunger.b=20;q.life.residents.b={inventory:{}};
  if(scenario==='care')q.care.needs.a.bladder=85;
  if(scenario==='low-stock')q.life.fridge.stock={bread:1,apple:2};
  if(scenario==='same-actor')q.life.supply.task.actorId='a';
  if(scenario==='long-route')q.snapshot.residents[0].localTile={x:25,y:4};
  if(scenario==='expiring')q.life.supply.task.startedAt=490;
  const w={frame:()=>q.snapshot,lifeState:()=>q.life,careState:()=>q.care,waterState:()=>null,gardenState:()=>q.garden,propertyState:()=>q.property,livelihoodState:()=>null,localSpaceState:()=>({config:{autonomy:{taskContinuity:1,basketSupply:1}}}),npc:()=>({submit:({action})=>{actions.push(action);if(scenario==='rejected'&&action.type==='PROPERTY_STORE')throw Object.assign(Error('denied'),{code:'PROPERTY_RESERVED'});}})};
  dispatchFoodSupply(w,q.layout,null,{adaptive:true,basketPilot:true,basketAcquisitionPilot:true,returnContinuityPilot:scenario!=='baseline',shortElectiveActorIds:scenario==='reserved'?['a']:[],basketReturnObserver:r=>checks.push(r)});
  assert.equal(actions.some(a=>a.type==='PROPERTY_STORE'),['near','rejected'].includes(scenario),scenario);
  assert.equal(checks.some(r=>r.reason==='RETURN_ACCEPTED'),scenario==='near',scenario);
  if(scenario==='rejected')assert.ok(actions.some(a=>a.actorId==='b'),scenario);
 }
});
