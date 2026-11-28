import test from 'node:test';
import assert from 'node:assert/strict';
import {animationView} from './animation-view.mjs';
const tile={x:2,y:2};
const person={id:'nora',contextId:'home',localTile:tile};
const frame={simMinute:500,worldVersion:10,residents:[person]};
const base={frame,audit:{version:10,actors:{nora:{activity:'WAIT'}}},layout:{furniture:[]}};
const pose=x=>animationView({...base,...x}).nora;
const audit=x=>({version:10,actors:{nora:x}});
test('sleep only at verified personal bed, reserved care not actual activity',()=>{
 const bed={kind:'bed',owner:'nora',x:1,y:1,w:2,h:3};
 assert.equal(pose({audit:audit({rest:'REST_WINDOW'}),layout:{furniture:[bed]}}).pose,'sleep');
 assert.equal(pose({audit:audit({rest:'REST_WINDOW'})}).pose,'rest');
 assert.equal(pose({care:{nora:{phase:'RESERVED'}}}).pose,'idle');
 assert.equal(pose({care:{nora:{phase:'IN_USE'}}}).pose,'care');
 assert.equal(pose({frame:{...frame,residents:[{...person,localGoal:{x:3,y:2}}]},audit:audit({rest:'REST_WINDOW'}),layout:{furniture:[bed]}}).pose,'idle');
});
test('work only with confirmed current evidence, not assignment or stale evidence',()=>{
 const job={actorId:'nora',phase:'TEND',observedAt:500};
 assert.equal(pose({garden:{job}}).pose,'garden');
 assert.equal(pose({garden:{job:{...job,observedAt:499}}}).pose,'idle');
 assert.equal(pose({livelihood:{active:{actorId:'nora',lastCreditedAt:500,creditedMinutes:0}}}).pose,'idle');
 assert.equal(pose({livelihood:{active:{actorId:'nora',lastCreditedAt:500,creditedMinutes:1}}}).pose,'desk');
 assert.equal(pose({audit:{version:9,actors:{nora:{}}},garden:{job}}).pose,'idle');
});
test('transport is based on verified load; pumping requires station and present evidence',()=>{
 assert.deepEqual(pose({life:{supply:{task:{actorId:'nora',phase:'DELIVER',quantity:4}}}}),{pose:'idle',carry:'basket'});
 assert.equal(pose({life:{supply:{task:{actorId:'nora',phase:'COLLECT',quantity:0}}}}).carry,null);
 const property={items:{'water-canister':{location:{kind:'CARRIED',id:'nora'}}}};
 const water={task:{actorId:'nora',phase:'PUMP',observedAt:500},config:{well:{x:3,y:2}}};
 assert.deepEqual(pose({property,water}),{pose:'pump',carry:'canister'});
 assert.deepEqual(pose({water}),{pose:'idle',carry:null});
 assert.equal(pose({property,water:{...water,config:{well:{x:5,y:2}}}}).pose,'idle');
});
test('no arbitrary internal fields or private reasons exposed; actual contact pair required',()=>{
 const other={...person,id:'lea',localTile:{x:3,y:2}};
 const args={frame:{...frame,residents:[person,other]},audit:{version:10,actors:{nora:{contact:true,secret:'PRIVATE'},lea:{contact:true}}}};
 assert.deepEqual(animationView({...base,...args}).nora,{pose:'idle',carry:null});
 const contacts={records:{a:{status:'ACCEPTED',initiatorId:'nora',recipientId:'lea',secret:'PRIVATE'}}};
 assert.deepEqual(animationView({...base,...args,contacts}).nora,{pose:'social',carry:null});
});
test('sowing, harvesting and furnishing actions require current evidence and real parcels',()=>{
 const garden=phase=>({job:{actorId:'nora',phase,observedAt:500}});
 assert.equal(pose({garden:garden('PLANT')}).pose,'plant');
 assert.equal(pose({garden:garden('HARVEST')}).pose,'harvest');
 const order={actorId:'nora',tile,placedAt:500,status:'PLACED'};
 assert.deepEqual(pose({furnishings:{orders:[order]}}),{pose:'unpack',carry:null});
 assert.equal(pose({furnishings:{orders:[{...order,placedAt:499}]}}).pose,'idle');
 assert.equal(pose({furnishings:{orders:[{...order,status:'ORDERED'}]}}).carry,null);
 assert.equal(pose({furnishings:{orders:[{...order,status:'CARRIED'}]}}).carry,'parcel');
 const physical={...order,blocking:true,tile:{x:3,y:2},accessTiles:[tile]};
 assert.equal(pose({furnishings:{orders:[physical]}}).pose,'unpack');
 assert.equal(pose({furnishings:{orders:[{...physical,accessTiles:[{x:3,y:3}]}]}}).pose,'idle');
});

test('physical property sprites require a positive carried quantity and expose only a visual kind',()=>{
 const item={id:'private-id',kind:'toolbox',quantity:1,owner:{id:'tim'},location:{kind:'CARRIED',id:'nora'}};
 const show=i=>pose({property:{items:{secret:i}}});
 assert.deepEqual(show(item),{pose:'idle',carry:'property-toolbox'});
 assert.equal(show({...item,quantity:0}).carry,null);
 assert.equal(show({...item,location:{kind:'STORAGE',id:'nora'}}).carry,null);
 assert.equal(show({...item,location:{kind:'CARRIED',id:'tim'}}).carry,null);
 assert.equal(show({...item,kind:'unknown'}).carry,null);
 assert.equal(pose({property:{items:{secret:item}},garden:{job:{actorId:'nora',phase:'DELIVER',carried:3}}}).carry,'basket');
});

import {initialDomainState} from '../dist/core/domain-v2.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {preparePropertyAction,applyPropertyEvent,validateProperty} from '../dist/core/domain-property.js';
test('a real property TAKE, HANDOVER and STORE updates the visible prop without inventing inventory',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));s.scheduler.enabled=true;
 const issue=a=>{const e=preparePropertyAction(s,a);applyPropertyEvent(s,e.type,e.payload);s.version++;validateProperty(s);return e;};
 issue({type:'PROPERTY_OPEN',actorId:'world'});const st=s.property.storages['house-cabinet'];
 for(const id of ['tim','lea']){
  s.people[id].contextId=st.contextId;s.localSpace.positions[id]={contextId:st.contextId,tile:{x:st.x+(id==='tim'?0:1),y:st.y+1},goal:null};
  s.scheduler.agents[id]={transit:null,activity:'WAIT'};
 }
 // Fixture uses direct placement at the cabinet; actions themselves are prepared/applied by the domain.
 const shown=()=>animationView({frame:{worldVersion:s.version,simMinute:s.simMinute,residents:['tim','lea'].map(id=>({id,localTile:s.localSpace.positions[id].tile}))},audit:{version:s.version,actors:{tim:{},lea:{}}},layout:{},property:s.property});
 assert.equal(issue({type:'PROPERTY_TAKE',actorId:'lea',itemId:'toolbox-tim',receiptId:'prop-dev63-denied'}).payload.entry.kind,'DENIED');assert.equal(shown().lea.carry,null);
 issue({type:'PROPERTY_TAKE',actorId:'tim',itemId:'toolbox-tim',receiptId:'prop-dev63-take'});assert.equal(shown().tim.carry,'property-toolbox');
 issue({type:'PROPERTY_HANDOVER',actorId:'tim',recipientId:'lea',itemId:'toolbox-tim',receiptId:'prop-dev63-handover'});assert.equal(shown().tim.carry,null);assert.equal(shown().lea.carry,'property-toolbox');assert.equal(s.property.items['toolbox-tim'].owner.id,'tim');
 issue({type:'PROPERTY_STORE',actorId:'lea',itemId:'toolbox-tim',storageId:st.id,receiptId:'prop-dev63-store'});assert.equal(shown().lea.carry,null);assert.equal(s.property.items['toolbox-tim'].quantity,1);
});

test('furniture pose requires fresh presence at the reserved target, never a reservation alone',()=>{
 const order={status:'PLACED',placedAt:490,capability:{kind:'RELAX'},use:{actorId:'nora',target:tile,startedAt:499,observedAt:500,minutes:1}};
 const show=o=>pose({furnishings:{orders:[o]}}).pose;
 assert.equal(show(order),'rest');
 assert.equal(show({...order,capability:{kind:'TRAIN'}}),'train');
 assert.equal(show({...order,use:{...order.use,startedAt:null}}),'idle');
 assert.equal(show({...order,use:{...order.use,observedAt:499}}),'idle');
 assert.equal(show({...order,use:{...order.use,target:{x:9,y:9}}}),'idle');
});

test('cooking pose requires confirmed current work at the reserved position',()=>{
 const session={actorId:'nora',tile,lastAt:500,workedMinutes:1};
 const show=s=>pose({garden:{cooking:{session:s}}}).pose;
 assert.equal(show(session),'cook');assert.equal(show({...session,workedMinutes:0}),'idle');assert.equal(show({...session,lastAt:499}),'idle');assert.equal(show({...session,tile:{x:9,y:9}}),'idle');
});
