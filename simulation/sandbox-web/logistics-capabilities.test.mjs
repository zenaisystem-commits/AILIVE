import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {projectLogistics,projectResidentInventory,verifyLogisticsProjection,verifyConservedTransfer,
 prepareLogisticsAction,verifyLogisticsOutcome} from './logistics-capabilities.mjs';

const rules=JSON.parse(readFileSync(new URL('../../architecture/contracts/logistics-capabilities.json',import.meta.url)));
const clone=structuredClone;
const make=()=>createSandboxServer({port:0,layoutRevision:'P07'});

function fakeWorld({task=null,job=null}={}){
 const app=make();
 const props=clone(app.world.propertyState()),life=clone(app.world.lifeState()),garden=clone(app.world.gardenState());
 if(task)life.supply.task=task;
 if(job)garden.job=job;
 const frame=app.world.frame();
 return {world:{frame:()=>frame,propertyState:()=>props,lifeState:()=>life,gardenState:()=>garden},
  props,life,garden,stop:()=>app.stop()};
}

test('versioned registry declares distinct ledger authorities, never new write permissions',()=>{
 assert.equal(rules.schemaVersion,1);
 assert.deepEqual(Object.keys(rules.sources).sort(),['food','garden','property']);
 assert.ok(Object.values(rules.sources).every(x=>x.authority.startsWith('domain-')));
 assert.equal(rules.migration,'SHADOW_ONLY_NOT_NEW_WORLD_AUTHORITY');
});

for(const layoutRevision of ['P06','P07']){
 test(`${layoutRevision}: every existing storage and cargo is projected without world mutation`,async()=>{
  const app=createSandboxServer({port:0,layoutRevision});
  try{
   const before=app.world.verify(),frame=app.world.frame();
   const view=projectLogistics(app.world);
   assert.equal(view.contractVersion,1);
   assert.equal(view.worldVersion,frame.worldVersion);
   assert.ok(view.sites.some(x=>x.id==='property:house-cabinet'));
   assert.ok(view.sites.some(x=>x.id==='food:house-fridge'));
   assert.ok(view.sites.some(x=>x.id==='garden:house-fridge'));
   assert.ok(view.stocks.some(x=>x.id==='food:depot:hof-vorrat:bread'&&x.quantity===48));
   assert.ok(view.stocks.some(x=>x.id==='food:fridge:house-fridge:apple'&&x.quantity===4));
   assert.equal(verifyLogisticsProjection(view).siteCount,view.sites.length);
   assert.deepEqual(app.world.verify(),before);
  }finally{await app.stop();}
 });
}

test('new city warehouse and workshop items satisfy the SAME contract, no named building rule',async()=>{
 const f=fakeWorld();
 try{
  f.props.storages['factory-store-77']={id:'factory-store-77',kind:'SHED',title:'Workshop storage',
   contextId:'industrial-quarter',x:400,y:280,ownerKind:'COMMUNITY',ownerId:null};
  f.props.items['steel-plate-77']={id:'steel-plate-77',kind:'steel-plate',title:'Steel',quantity:12,
   unit:'piece',condition:'GOOD',owner:{kind:'COMMUNITY',id:null},
   location:{kind:'STORAGE',id:'factory-store-77'},access:'COMMUNITY'};
  const before=clone(f.props);
  const view=projectLogistics(f.world);
  assert.ok(view.sites.some(x=>x.id==='property:factory-store-77'&&x.contextId==='industrial-quarter'));
  assert.ok(view.stocks.some(x=>x.id==='property:item:steel-plate-77'&&x.quantity===12));
  assert.deepEqual(f.props,before,'the adapter cannot change the canonical stock');
 }finally{await f.stop();}
});

test('food task projection represents pickup as an assignment, not invented cargo',async()=>{
 const f=fakeWorld({task:{actorId:'lea',food:'bread',phase:'COLLECT',quantity:0,startedAt:510,pickedAt:null}});
 try{
  const v=projectLogistics(f.world);
  assert.equal(v.transfers[0].phase,'COLLECT');
  assert.equal(v.transfers[0].quantity,0);
  assert.equal(v.stocks.some(s=>s.id==='food:task:lea:bread'),false);
  assert.equal(prepareLogisticsAction(f.world,{source:'food',actorId:'lea',operation:'PICKUP'}).action.type,'LIFE_SUPPLY_PICKUP');
  assert.throws(()=>prepareLogisticsAction(f.world,{source:'food',actorId:'mia',operation:'PICKUP'}),/LOGISTICS_REQUEST/);
 }finally{await f.stop();}
});

test('one personal inventory distinguishes ownership, cargo, private fittings and outstanding orders',async()=>{
 const f=fakeWorld({task:{actorId:'lea',food:'bread',phase:'DELIVER',quantity:4}});
 try{
  f.life.residents.lea.inventory.bread=1;
  f.props.items['toolbox-tim'].location={kind:'CARRIED',id:'lea'};
  f.world.furnishingState=()=>({products:[{id:'lamp',label:'Lampe'}],rooms:[{id:'room-lea',label:'Zimmer Lea'}],
   orders:[['a','PERSONAL','ORDERED'],['b','PERSONAL','PLACED'],['c','COMMUNITY','CARRIED'],
    ['d','COMMUNITY','PLACED'],['e','COTTAGE','PLACED']].map(([id,fund,status])=>({
     id,fund,status,actorId:'lea',productId:'lamp',roomId:'room-lea'}))});
  const view=projectResidentInventory(f.world,'lea');
  const row=id=>view.entries.find(e=>e.id===id);
  assert.equal(row('food:resident:lea:bread').relation,'PERSONAL');
  assert.equal(row('food:task:lea:bread').relation,'CUSTODY');
  assert.equal(row('property:item:toolbox-tim').relation,'CUSTODY');
  assert.ok(!row('property:item:kit-tim'));
  assert.equal(row('furnishing:a').relation,'ORDER');
  assert.equal(row('furnishing:b').place,'Zimmer Lea');
  assert.equal(row('furnishing:c').relation,'CUSTODY');
  assert.equal(row('furnishing:e').relation,'HOUSEHOLD');
  assert.ok(!row('furnishing:d'));
  const tim=projectResidentInventory(f.world,'tim').entries;
  assert.equal(tim.find(e=>e.resource==='toolbox').location,'WITH_OTHER');
  assert.ok(!tim.some(e=>e.resource==='lamp'));
  assert.throws(()=>projectResidentInventory(f.world,'visitor'),/UNKNOWN_NPC/);
 }finally{await f.stop();}
});

test('food transfer movement conserves quantity before and after pickup/deposit',async()=>{
 const f=fakeWorld({task:{actorId:'lea',food:'bread',phase:'COLLECT',quantity:0,startedAt:510,pickedAt:null}});
 try{
  const initial=projectLogistics(f.world);
  f.life.supply.remaining.bread-=4;
  f.life.supply.task={...f.life.supply.task,phase:'DELIVER',quantity:4,pickedAt:511};
  const loaded=projectLogistics(f.world);
  assert.equal(loaded.stocks.find(x=>x.id==='food:task:lea:bread')?.quantity,4);
  assert.equal(prepareLogisticsAction(f.world,{source:'food',actorId:'lea',operation:'DEPOSIT'}).action.type,'LIFE_SUPPLY_DEPOSIT');
  assert.equal(verifyConservedTransfer(initial,loaded,{source:'food',resource:'bread'}).conserved,true);
  f.life.fridge.stock.bread+=4;f.life.supply.task=null;
  const delivered=projectLogistics(f.world);
  assert.equal(verifyConservedTransfer(initial,delivered,{source:'food',resource:'bread'}).conserved,true);
  assert.equal(delivered.transfers.length,0);
 }finally{await f.stop();}
});

test('garden harvest is a separate ledger and may wait for a replacement carrier',async()=>{
 const f=fakeWorld({job:{actorId:null,plotId:'y-garden-1',phase:'DELIVER',
   assignedAt:1200,carried:4,workedMinutes:0,observedAt:null}});
 try{
  const initial=projectLogistics(f.world);
  assert.equal(initial.transfers.find(x=>x.source==='garden').actorId,null);
  assert.equal(initial.stocks.find(x=>x.id==='garden:task:y-garden-1').locationKind,'AWAITING_CARRIER');
  f.garden.job.actorId='lea';
  const assigned=projectLogistics(f.world);
  assert.equal(assigned.stocks.find(x=>x.id==='garden:task:y-garden-1').locationKind,'CARRIED');
  assert.equal(prepareLogisticsAction(f.world,{source:'garden',actorId:'lea',operation:'DEPOSIT'}).action.type,'GARDEN_STEP');
  f.garden.stored+=4;f.garden.job=null;
  assert.equal(verifyConservedTransfer(initial,projectLogistics(f.world),{source:'garden',resource:'vegetables'}).conserved,true);
 }finally{await f.stop();}
});

test('no made-up success: a prepared command has no receipt',async()=>{
 const app=make();
 try{
  const before=app.world.verify().stateHash;
  const candidate=prepareLogisticsAction(app.world,{source:'property',actorId:'lea',operation:'TAKE',
    itemId:'kit-lea',receiptId:'prop-p11-candidate-lea-take-001'});
  assert.equal(candidate.authority,'WORLDSTORE_REVALIDATION_REQUIRED');
  assert.equal(candidate.action.type,'PROPERTY_TAKE');
  assert.equal(candidate.expectedVersion,app.world.frame().worldVersion);
  assert.equal(verifyLogisticsOutcome(app.world,{source:'property',receiptId:candidate.action.receiptId,
    actorId:'lea',kind:'TAKE'}).status,'NOT_IN_ACTIVE_HISTORY');
  assert.equal(app.world.verify().stateHash,before);
  // A resident cannot take a remote object merely because the port suggested it.
  assert.throws(()=>app.world.npc('lea').submit({idempotencyKey:'logistics-distance-reject-001',
    expectedVersion:candidate.expectedVersion,action:candidate.action}),e=>e.code==='PROPERTY_NOT_AT_STORAGE');
  assert.equal(app.world.verify().stateHash,before);
 }finally{await app.stop();}
});

test('property store candidate requires actual possession and registered destination',async()=>{
 const f=fakeWorld();
 try{
  assert.throws(()=>prepareLogisticsAction(f.world,{source:'property',actorId:'lea',operation:'STORE',
    itemId:'kit-lea',storageId:'house-cabinet',receiptId:'prop-p11-store-001'}),/LOGISTICS_REQUEST/);
  f.props.items['kit-lea'].location={kind:'CARRIED',id:'lea'};
  const action=prepareLogisticsAction(f.world,{source:'property',actorId:'lea',operation:'STORE',
   itemId:'kit-lea',storageId:'house-cabinet',receiptId:'prop-p11-store-001'});
  assert.equal(action.action.type,'PROPERTY_STORE');
  assert.equal(action.action.storageId,'house-cabinet');
  assert.throws(()=>prepareLogisticsAction(f.world,{source:'property',actorId:'lea',operation:'STORE',
   itemId:'kit-lea',storageId:'nonexistent',receiptId:'prop-p11-store-001'}),/LOGISTICS_REQUEST/);
 }finally{await f.stop();}
});

test('archived or missing journal event cannot be misreported as a confirmed transfer',async()=>{
 const f=fakeWorld();
 try{
  const args={source:'garden',receiptId:'harvest-receipt-01',actorId:'lea',kind:'STORED'};
  assert.equal(verifyLogisticsOutcome(f.world,args).status,'NOT_IN_ACTIVE_HISTORY');
  f.garden.records.push({id:args.receiptId,type:'PICKED',actorId:'lea',plotId:'plot-1',minute:100,quantity:4});
  assert.equal(verifyLogisticsOutcome(f.world,args).status,'WRONG_OUTCOME');
  f.garden.records.push({id:'harvest-receipt-02',type:'STORED',actorId:'lea',plotId:'plot-1',minute:110,quantity:4});
  assert.deepEqual(verifyLogisticsOutcome(f.world,{...args,receiptId:'harvest-receipt-02'}),
   {status:'CONFIRMED',source:'garden',receiptId:'harvest-receipt-02',kind:'STORED',actorId:'lea',quantity:4,minute:110});
  f.props.history.push({id:'refused-1',kind:'DENIED',actorId:'lea',reason:'OWNER_ONLY'});
  assert.equal(verifyLogisticsOutcome(f.world,{source:'property',receiptId:'refused-1',actorId:'lea',kind:'TAKE'}).status,'DENIED');
 }finally{await f.stop();}
});

test('invalid quantities, duplicate objects, unknown stores, and phantom stock fail closed',async()=>{
 const f=fakeWorld();
 try{
  const view=projectLogistics(f.world);
  const copy=clone(view);copy.stocks[0].quantity=-1;
  assert.throws(()=>verifyLogisticsProjection(copy),/LOGISTICS_STOCK/);
  const dup=clone(view);dup.stocks.push(clone(dup.stocks[0]));
  assert.throws(()=>verifyLogisticsProjection(dup),/LOGISTICS_STOCK/);
  const orphan=clone(view);orphan.stocks.find(x=>x.locationKind==='STORAGE').place='property:missing';
  assert.throws(()=>verifyLogisticsProjection(orphan),/LOGISTICS_STOCK/);
  const created=clone(view);created.stocks.find(x=>x.source==='food'&&x.resource==='bread').quantity+=1;
  assert.throws(()=>verifyConservedTransfer(view,created,{source:'food',resource:'bread'}),/LOGISTICS_ACCOUNTING/);
 }finally{await f.stop();}
});

test('projection and full SQLite world are identical after restart, without secondary inventory state',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-logistics-'));
 let app;
 try{
  const databaseFile=join(dir,'world.sqlite');
  app=createSandboxServer({port:0,databaseFile,layoutRevision:'P07'});
  const before=app.world.verify(),projection=projectLogistics(app.world);
  await app.stop();app=null;
  app=createSandboxServer({port:0,databaseFile});
  assert.deepEqual(app.world.verify(),before);
  assert.deepEqual(projectLogistics(app.world),projection);
 }finally{if(app)await app.stop();rmSync(dir,{force:true,recursive:true});}
});


test('canonical P07 transfer: walk, take, store, receipt evidence and SQLite replay',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-logistics-transfer-'));let app;
 try{
  const databaseFile=join(dir,'world.sqlite');
  app=createSandboxServer({port:0,databaseFile,layoutRevision:'P07',autoDevelopment:false});
  const world=app.world,initial=projectLogistics(world),itemId='kit-lea',source='property';
  const version=world.frame().worldVersion;
  world.npc('lea').submit({idempotencyKey:'logistics-walk-to-wardrobe-001',expectedVersion:version,
   action:{actorId:'lea',type:'MOVE_LOCAL',x:10,y:5}});
  let arrived=false;
  for(let minute=0;minute<25;minute++){
   app.advance(1);
   const actor=world.frame().residents.find(a=>a.id==='lea');
   if(actor.localTile.x===10&&actor.localTile.y===5&&!actor.localGoal){arrived=true;break;}
  }
  assert.ok(arrived,'actor must physically reach their storage');
  const take=prepareLogisticsAction(world,{source,actorId:'lea',operation:'TAKE',itemId,
   receiptId:'prop-logistics-take-lea-001'});
  assert.equal(verifyLogisticsOutcome(world,{source,receiptId:take.action.receiptId,
   actorId:'lea',kind:'TAKE'}).status,'NOT_IN_ACTIVE_HISTORY');
  world.npc('lea').submit({idempotencyKey:'logistics-take-001',expectedVersion:take.expectedVersion,
   action:take.action});
  assert.equal(verifyLogisticsOutcome(world,{source,receiptId:take.action.receiptId,
   actorId:'lea',kind:'TAKE'}).status,'CONFIRMED');
  let transit=projectLogistics(world);
  assert.equal(transit.stocks.find(x=>x.itemId===itemId).carrierId,'lea');
  assert.ok(verifyConservedTransfer(initial,transit,{source:'property',resource:'personal-kit'}).conserved);
  const store=prepareLogisticsAction(world,{source,actorId:'lea',operation:'STORE',itemId,
   storageId:'wardrobe-lea',receiptId:'prop-logistics-store-lea-001'});
  world.npc('lea').submit({idempotencyKey:'logistics-store-001',expectedVersion:store.expectedVersion,
   action:store.action});
  assert.equal(verifyLogisticsOutcome(world,{source,receiptId:store.action.receiptId,
   actorId:'lea',kind:'STORE'}).status,'CONFIRMED');
  const completed=projectLogistics(world);
  assert.ok(verifyConservedTransfer(initial,completed,{source:'property',resource:'personal-kit'}).conserved);
  assert.equal(completed.stocks.find(x=>x.itemId===itemId).place,'property:wardrobe-lea');
  const verified=world.verify();
  await app.stop();app=null;
  app=createSandboxServer({port:0,databaseFile});
  assert.deepEqual(app.world.verify(),verified);
  assert.deepEqual(projectLogistics(app.world),completed);
  assert.equal(verifyLogisticsOutcome(app.world,{source,receiptId:store.action.receiptId,
   actorId:'lea',kind:'STORE'}).status,'CONFIRMED');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('malformed receipt is rejected at the adapter before the canonical domain is contacted',async()=>{
 const app=make();
 try{
  assert.throws(()=>prepareLogisticsAction(app.world,{source:'property',actorId:'lea',
   operation:'TAKE',itemId:'kit-lea',receiptId:'unqualified-receipt'}),/LOGISTICS_REQUEST/);
 }finally{await app.stop();}
});
