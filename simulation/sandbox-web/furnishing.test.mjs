import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {prepareCommunityAction,applyCommunityEvent} from '../dist/core/domain-community-consent.js';
import {UNIT_PRICES_CENTS} from '../dist/core/domain-household.js';
import {prepareFurnishingAction,applyFurnishingEvent,projectFurnishings,validateFurnishings} from '../dist/core/domain-furnishings.js';
import {choosePrivateDesign,choosePublicDesign,rankPrivateProducts} from './furnishing-policy.mjs';

const token='fixture-furnishing-operator';
const route='/api/settlement/furnishings';
test('P07 furnishing plans require an exact, unanimous ballot, then purchase and delayed delivery survive SQLite replay', {timeout:120_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-furnishing-'));
 const options={databaseFile:join(dir,'test.sqlite'),port:0,layoutRevision:'P07',token,enableGovernance:true};
 let app,port,seq=0;
 const get=async path=>(await (await fetch(`http://127.0.0.1:${port}${path}`,{headers:{connection:'close'}})).json());
 const send=async(action,{authorized=true,key=`furnish-test-run-${++seq}`,version=app.world.frame().worldVersion}={})=>{
  const response=await fetch(`http://127.0.0.1:${port}${route}`,{method:'POST',headers:{
   'content-type':'application/json',connection:'close',...(authorized?{authorization:`Bearer ${token}`}:{})},
   body:JSON.stringify({action,idempotencyKey:key,expectedVersion:version})});
  return {status:response.status,...await response.json()};
 };
 try{
  app=createSandboxServer(options);port=await app.start();
  const before=(await get('/api/state')).world,d=before.furnishings;
  assert.equal(d.merchants.length,2);
  const room=d.rooms.find(r=>r.id==='shared-living'),product=d.products.find(p=>p.id==='loft-full-coffee');
  const plan={type:'FURNISH_PROPOSE',actorId:'jonas',proposalId:'design-living-proof',roomId:room.id,tile:room.spotsByFootprint['2x1'][0],productId:product.id};
  const buy={...plan,type:'FURNISH_ORDER'};
  assert.equal((await send(plan,{authorized:false})).status,401);
  assert.equal((await send(plan)).status,200);
  assert.equal((await send(buy)).error,'FURNISHING_CONSENT_REQUIRED');
  const electorate=before.residents.map(r=>r.id);
  for(const actorId of electorate.slice(0,-1))
   assert.equal((await send({type:'COMMUNITY_VOTE',actorId,proposalId:plan.proposalId,vote:'YES'})).status,200);
  assert.equal((await send(buy)).error,'FURNISHING_CONSENT_REQUIRED','a settlement leader cannot waive the last vote');
  assert.equal((await send({type:'COMMUNITY_VOTE',actorId:electorate.at(-1),proposalId:plan.proposalId,vote:'YES'})).status,200);
  assert.equal((await send({...buy,tile:room.spotsByFootprint['2x1'][1]})).error,'FURNISHING_CONSENT_REQUIRED');
  assert.equal((await send({...buy,productId:'leaf-pot'})).error,'FURNISHING_CONSENT_REQUIRED');
  const version=app.world.frame().worldVersion,cash=app.world.householdState().balanceCents,key='furnish-exact-order';
  const receipt=await send(buy,{key,version});
  assert.equal(receipt.status,200,JSON.stringify(receipt));
  assert.equal((await send(buy,{key,version})).duplicate,true);
  const order=receipt.furnishings.orders[0];
  assert.equal(app.world.householdState().balanceCents,cash-product.priceCents);
  assert.equal(app.world.furnishingState().products.find(p=>p.id===product.id).stock,product.stock-1);
  assert.equal(order.status,'ORDERED');
  assert.throws(()=>app.world.furnishingDelivery(order.id,app.world.frame().worldVersion),/FURNISHING_DELIVERY_NOT_DUE/);
  app.advance(order.dueAt-order.orderedAt);
  const delivered=app.world.furnishingState();
  assert.equal(delivered.orders[0].status,'DELIVERED');
  assert.equal(delivered.orders[0].deliveredAt,order.dueAt);
  assert.deepEqual(delivered.experience,[]);
  const events=await get(`/api/events?after=${receipt.worldVersion-1}`);
  assert.ok(events.feed.items.some(e=>e.type==='FurnishingOrderedV1'));
  // Leave movement, collection and installation to the regular host policy.
  // Check an actual placement in the same journal, not just a synthetic tile check.
  let finished=delivered;
  for(let i=0;i<14&&finished.orders[0].status!=='PLACED';i++){
   app.advance(60);
   finished=app.world.furnishingState();
  }
  assert.equal(finished.orders[0].status,'PLACED',JSON.stringify(finished.orders[0]));
  assert.deepEqual(finished.experience,[{personId:'jonas',projects:1,variety:1}]);
  const digest=app.world.verify();
  await app.stop();
  app=createSandboxServer(options);port=await app.start();
  assert.deepEqual((await get('/api/state')).world.furnishings,finished);
  assert.deepEqual(app.world.verify(),digest);
 }finally{
  await app?.stop();
  rmSync(dir,{force:true,recursive:true});
 }
});

test('private decoration uses earned cash, requires pickup and placement, and experience does not bypass community voting',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 s.localMarket={wallets:{lea:{balanceCents:1500},mia:{balanceCents:1500}}};
 const run=a=>{
  const e=prepareFurnishingAction(s,a);
  if(e.type.startsWith('Community'))applyCommunityEvent(s,e.type,e.payload);
  else applyFurnishingEvent(s,e.type,e.payload);
  s.version++;
  validateFurnishings(s);
  return e;
 };
 const vote=(proposalId,v)=>{
  for(const id of Object.keys(s.people)){
   const e=prepareCommunityAction(s,{type:'COMMUNITY_VOTE',actorId:id,proposalId,vote:v});
   applyCommunityEvent(s,e.type,e.payload);s.version++;
   if(v==='NO')break;
  }
 };
 const place=(actorId,tile,contextId)=>{
  s.people[actorId].contextId=contextId;
  s.localSpace.positions[actorId]={contextId,tile,goal:null};
  s.scheduler.agents[actorId]={activity:'WAIT',transit:null,needs:{energy:100,social:50,stress:0}};
 };
 const view=()=>projectFurnishings(s);
 const leaRoom=()=>view().rooms.find(r=>r.ownerId==='lea');
 const privatePlan=(productId,tile=leaRoom().spots[0])=>({
  type:'FURNISH_ORDER',actorId:'lea',productId,tile,roomId:leaRoom().id,proposalId:null});
 assert.throws(()=>run({...privatePlan('leaf-pot'),actorId:'mia'}),/FURNISHING_PRIVATE_ROOM/);
 assert.throws(()=>run(privatePlan('leaf-pot',{x:8,y:15})),/FURNISHING_INVALID_PLAN/);
 assert.throws(()=>run({...privatePlan('leaf-pot'),actorId:'tim',roomId:'room-tim',
  tile:view().rooms.find(r=>r.ownerId==='tim').spots[0]}),/FURNISHING_FUNDS/);
 const catalogue=view();
 const pick=choosePrivateDesign({npc:()=>({personality:()=>({traits:{curiosity:10,quietPreference:1,persistence:1,initiative:5}})})},
  catalogue,[{id:'lea'}]);
 assert.equal(catalogue.products.find(p=>p.id===pick.productId).kind,'decoration');
 assert.throws(()=>run({type:'FURNISH_NOMINATE',actorId:'lea',proposalId:'architect-early'}),/FURNISHING_ARCHITECT_EXPERIENCE/);
 for(const productId of ['leaf-pot','clay-tiles','floor-cushion']){
  const order=run(privatePlan(productId)).payload.order;
  const collect={type:'FURNISH_COLLECT',actorId:'lea',orderId:order.id},install={...collect,type:'FURNISH_PLACE'};
  s.simMinute=order.dueAt;
  run({type:'FURNISH_DELIVER',actorId:'world',orderId:order.id});
  place('lea',order.tile,'home');
  assert.throws(()=>run(install),/FURNISHING_TARGET_REQUIRED/);
  assert.throws(()=>run(collect),/FURNISHING_PICKUP_REQUIRED/);
  place('mia',view().pickup,'park');
  assert.throws(()=>run({...collect,actorId:'mia'}),/FURNISHING_ORDER_OWNER/);
  place('lea',view().pickup,'park');
  run(collect);
  assert.throws(()=>run(install),/FURNISHING_TARGET_REQUIRED/);
  place('lea',order.tile,'home');
  run(install);
 }
 assert.equal(s.localMarket.wallets.lea.balanceCents,640);
 assert.equal(s.household.balanceCents,60000);
 assert.deepEqual(view().experience,[{personId:'lea',projects:3,variety:3}]);
 const first=view().orders[0],where=first.moveSpots[0];
 const move={type:'FURNISH_MOVE',actorId:'lea',orderId:first.id,tile:where};
 assert.throws(()=>run(move),/FURNISHING_TARGET_REQUIRED/);
 place('lea',where,'home');
 run(move);
 assert.deepEqual(view().orders[0].tile,where);
 assert.deepEqual(view().experience,[{personId:'lea',projects:3,variety:3}],'moving decor grants no extra credit');
 const proposal={type:'FURNISH_NOMINATE',actorId:'lea',proposalId:'architect-lea'};
 run(proposal);
 const appoint={...proposal,type:'FURNISH_APPOINT'};
 assert.throws(()=>run(appoint),/FURNISHING_CONSENT_REQUIRED/);
 const courtyard=view().rooms.find(r=>r.scope==='PUBLIC');
 const available=['lea','mia'].map(id=>({id,contextId:'park',localTile:courtyard.spots[0]}));
 assert.equal(choosePublicDesign(view(),available,s.version),null,'experience alone gives no mandate');
 vote(proposal.proposalId,'YES');
 run(appoint);
 assert.equal(view().architect.personId,'lea');
 assert.equal(choosePublicDesign(view(),available.filter(a=>a.id==='mia'),s.version),null);
 const courtyardPlan={...choosePublicDesign(view(),available,s.version),actorId:'lea'};
 assert.equal(courtyardPlan.type,'FURNISH_PROPOSE');
 assert.equal(courtyardPlan.roomId,courtyard.id);
 assert.throws(()=>run({...courtyardPlan,actorId:'mia'}),/FURNISHING_ARCHITECT_REQUIRED/);
 run(courtyardPlan);
 assert.equal(choosePublicDesign(view(),available,s.version),null,'do not submit competing courtyard designs');
 vote(courtyardPlan.proposalId,'NO');
 assert.throws(()=>run({...courtyardPlan,type:'FURNISH_ORDER'}),/FURNISHING_CONSENT_REQUIRED/);
});

test('before a market exists, only verified daily earnings can fund private furnishing, reserve stays protected',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 const view=()=>projectFurnishings(s);
 const room=view().rooms.find(r=>r.ownerId==='lea');
 const plan={type:'FURNISH_ORDER',actorId:'lea',productId:'round-pouf',roomId:room.id,tile:room.spots[0],proposalId:null};
 assert.equal(view().products.length,186);
 assert.throws(()=>prepareFurnishingAction(s,plan),/FURNISHING_FUNDS/);
 s.livelihood={completed:[{actorId:'lea',completedAt:s.simMinute,payCents:2400}]};
 assert.equal(view().budgets.lea,800);assert.equal(view().budgets.mia,0);
 const previous=s.household.balanceCents;
 const e=prepareFurnishingAction(s,plan);assert.equal(e.payload.order.fund,'EARNED');
 applyFurnishingEvent(s,e.type,e.payload);s.version++;validateFurnishings(s);
 assert.equal(s.household.balanceCents,previous-450);assert.equal(view().budgets.lea,350);
 assert.equal(view().products.find(p=>p.id==='round-pouf').stock,1);
 s.simMinute+=1440;assert.equal(view().budgets.lea,0);
 s.livelihood.completed.push({actorId:'lea',completedAt:s.simMinute,payCents:2400});
 s.household.balanceCents=0;assert.equal(view().budgets.lea,0);
});


test('expanded catalog preserves valid legacy items and offers distinct styles and drawings',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 const {products,styles,categories}=projectFurnishings(s);
 assert.equal(categories.length,14);
 assert.ok(products.every(p=>categories.some(c=>c.id===p.category)));
 assert.ok(products.every(p=>p.layer===(p.kind==='finish'?'surface':p.kind==='textile'?'textile':'object')));
 assert.ok(products.filter(p=>p.category==='plants').length>=10);
 assert.equal(styles.filter(s=>s.collection==='urban').length,6);
 for(const style of styles.filter(s=>s.collection==='urban'))assert.equal(products.filter(p=>p.style===style.id).length,22);
 assert.equal(products.length,186);assert.equal(new Set(products.map(p=>p.id)).size,186);
 assert.equal(new Set(products.map(p=>p.style)).size,12);
 assert.equal(new Set(products.map(p=>p.kind)).size,4);
 assert.equal(products.find(p=>p.id==='round-pouf').priceCents,450);
 for(const p of products){assert.ok(p.priceCents>0&&p.dailyStock>0);assert.equal(p.stock,p.dailyStock);}
});

test('actual seed personalities develop diverse deterministic collections, limited by budget and stock',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 const {products}=projectFurnishings(s),before=structuredClone(products),collections=[];
 for(const {personId,traits} of s.personalities.profiles){
  const orders=[];
  for(let i=0;i<7;i++){
   const input={actorId:personId,traits,products,orders,budget:800};
   const ranked=rankPrivateProducts(input);
   assert.deepEqual(rankPrivateProducts(input),ranked);
   const pick=ranked[0].product;
   assert.ok(!orders.some(o=>o.productId===pick.id));orders.push({productId:pick.id});
  }
  assert.ok(new Set(orders.map(o=>products.find(p=>p.id===o.productId).kind)).size>=3);
  assert.ok(orders.filter(o=>products.find(p=>p.id===o.productId).kind==='finish').length<=2);
  assert.ok(orders.filter(o=>['loft','contemporary','brutalist','midcentury','studio','gallery'].includes(products.find(p=>p.id===o.productId).style)).length>=4);
  collections.push(orders.map(o=>o.productId).join('|'));
  assert.deepEqual(rankPrivateProducts({actorId:personId,traits,products,orders,budget:0}),[]);
  assert.deepEqual(rankPrivateProducts({actorId:personId,traits,products:products.map(p=>({...p,stock:0})),orders,budget:800}),[]);
 }
 assert.equal(new Set(collections).size,6);assert.deepEqual(products,before);
});

test('private design continues beyond three pieces but respects own room, pending orders and capacity',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 const design=projectFurnishings(s),actorId='lea';design.budgets[actorId]=800;
 const world={npc:()=>({personality:()=>({traits:{curiosity:8,initiative:8,quietPreference:5,persistence:5,disclosure:4,uncertaintyTolerance:7}})})};
 const room=design.rooms.find(r=>r.ownerId===actorId);
 design.orders=design.products.slice(0,4).map(p=>({actorId,productId:p.id,roomId:room.id,status:'PLACED'}));
 const choice=()=>choosePrivateDesign(world,design,[{id:actorId}]);
 assert.equal(choice().roomId,room.id);assert.ok(room.spots.some(p=>p.x===choice().tile.x&&p.y===choice().tile.y));
 design.orders[0].status='CARRIED';assert.equal(choice(),null);design.orders[0].status='PLACED';
 design.orders=design.products.slice(0,12).map(p=>({actorId,productId:p.id,roomId:room.id,status:'PLACED'}));assert.equal(choice(),null);
 design.orders=[];room.spots=[];assert.equal(choice(),null);
});

test('large furniture reserves every tile while ordered, placed or moved',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 s.localMarket={wallets:{lea:{balanceCents:10000},mia:{balanceCents:10000}}};
 const view=()=>projectFurnishings(s),room=()=>view().rooms.find(r=>r.ownerId==='lea');
 const run=a=>{const e=prepareFurnishingAction(s,a);applyFurnishingEvent(s,e.type,e.payload);s.version++;validateFurnishings(s);return e;};
 const tile=room().spotsByFootprint['2x2'][0];assert.ok(tile);
 const plan={type:'FURNISH_ORDER',actorId:'lea',productId:'loft-full-bed',roomId:room().id,tile,proposalId:null};
 const product=view().products.find(p=>p.id===plan.productId);
 assert.deepEqual(product.footprint,{w:2,h:2});assert.equal(product.affordance,'sleep');assert.equal(product.affordanceActive,false);
 assert.deepEqual(view().products.find(p=>p.id==='leaf-pot').footprint,{w:1,h:1});
 assert.throws(()=>prepareFurnishingAction(s,{...plan,tile:{x:room().x+room().w-1,y:tile.y}}),/FURNISHING_INVALID_PLAN/);
 const order=run(plan).payload.order;
 assert.throws(()=>prepareFurnishingAction(s,{...plan,productId:'leaf-pot',tile:{x:tile.x+1,y:tile.y+1}}),/FURNISHING_INVALID_PLAN/);
 assert.ok(room().spots.every(t=>!(t.x>=tile.x&&t.x<tile.x+2&&t.y>=tile.y&&t.y<tile.y+2)));
 s.simMinute=order.dueAt;run({type:'FURNISH_DELIVER',actorId:'world',orderId:order.id});
 const place=(t,contextId)=>{s.people.lea.contextId=contextId;s.localSpace.positions.lea={contextId,tile:t,goal:null};s.scheduler.agents.lea={activity:'WAIT',transit:null,needs:{energy:100,social:50,stress:0}};};
 place(view().pickup,'park');run({type:'FURNISH_COLLECT',actorId:'lea',orderId:order.id});
 place(tile,'home');run({type:'FURNISH_PLACE',actorId:'lea',orderId:order.id});
 assert.equal(view().orders[0].status,'PLACED');
 const newTile=view().orders[0].moveSpots[0];assert.ok(newTile);place(newTile,'home');run({type:'FURNISH_MOVE',actorId:'lea',orderId:order.id,tile:newTile});
 assert.deepEqual(view().orders[0].tile,newTile);
 const damaged=structuredClone(s);damaged.furnishings.orders.push({...damaged.furnishings.orders[0],id:`furnishing-${++damaged.version}`,productId:'leaf-pot',priceCents:180,tile:{x:newTile.x+1,y:newTile.y}});
 assert.throws(()=>validateFurnishings(damaged),/FURNISHING_STATE_INVALID/);
});
test('autonomous choice skips large articles with no valid footprint',()=>{
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 const d=projectFurnishings(s);d.budgets.lea=10000;const room=d.rooms.find(r=>r.ownerId==='lea');
 d.products=d.products.filter(p=>['loft-full-bed','loft-steel-table'].includes(p.id));room.spotsByFootprint={};
 const world={npc:()=>({personality:()=>({traits:{}})})};
 assert.equal(choosePrivateDesign(world,d,[{id:'lea'}]).productId,'loft-steel-table');
});
