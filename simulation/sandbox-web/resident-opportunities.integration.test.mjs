import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {listActorOpportunities,listResidentChoices} from './cognition-bridge.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';

const token='actor-options-integration-test-123456789';
const auth={Authorization:`Bearer ${token}`};

test('actor opportunity API is scoped, authenticated, read-only and versioned',async()=>{
 const app=createSandboxServer({port:0,token});
 const port=await app.start();
 try{
  const v=app.world.frame().worldVersion;
  const before=app.world.verify().stateHash;
  const url=`http://127.0.0.1:${port}/api/cognition/opportunities?personId=lea&expectedVersion=${v}`;
  assert.equal((await fetch(url)).status,401);
  const response=await fetch(url,{headers:auth});
  assert.equal(response.status,200);
  const result=await response.json();
  const view=result.opportunities;
  assert.equal(view.contractVersion,1);
  assert.equal(view.personId,'lea');
  assert.equal(view.worldVersion,v);
  const inventoryUrl=`http://127.0.0.1:${port}/api/property/inventory?personId=lea`;
  assert.equal((await fetch(inventoryUrl)).status,401);
  assert.deepEqual((await (await fetch(inventoryUrl,{headers:auth})).json()).inventory,view.inventory);
  assert.equal(view.inventory.worldVersion,v);
  assert.ok(view.inventory.entries.some(e=>e.resource==='personal-kit'&&e.relation==='PERSONAL'));
  assert.ok(!view.inventory.entries.some(e=>e.resource==='toolbox'));
  assert.ok(view.choices.some(c=>c.kind==='ROAM'));
  assert.ok(view.choices.every(c=>c.personId==='lea'&&c.worldVersion===v));
  assert.ok(view.choices.every(c=>typeof c.sourceId==='string'&&typeof c.actionCategory==='string'));
  assert.ok(!('memories' in view));
  assert.equal(view.goalProjection.contractVersion,1);
  assert.equal(view.goalProjection.personId,'lea');
  assert.equal(view.goalProjection.worldVersion,v);
  assert.ok(view.goalProjection.goals.every(g=>g.actionIds.every(id=>view.choices.some(c=>c.id===id))));
  assert.ok(!('memories' in view.goalProjection),'private memories must stay private');
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/cognition/opportunities?personId=ghost&expectedVersion=${v}`,{headers:auth})).status,404);
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/cognition/opportunities?personId=lea&expectedVersion=${v+1}`,{headers:auth})).status,409);
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/cognition/opportunities?personId=lea`,{headers:auth})).status,400);
  assert.equal(app.world.verify().stateHash,before,'reading choices must not write the world');
 }finally{await app.stop();}
});

test('existing Mind intention is reflected only for its resident',async()=>{
 const app=createSandboxServer({port:0,token});
 const port=await app.start();
 try{
  const {HOUSE_LAYOUT}=await import('./house-layout.mjs');
  const registration=app.intents.register(app.world,HOUSE_LAYOUT,
    {kind:'PANTRY',personId:'lea',traceId:'actor-opportunities-pantry-123'});
  assert.equal(registration.accepted,true,JSON.stringify(registration));
  const version=app.world.frame().worldVersion;
  const get=async personId=>fetch(`http://127.0.0.1:${port}/api/cognition/opportunities?personId=${personId}&expectedVersion=${version}`,{headers:auth}).then(r=>r.json());
  const lea=await get('lea'),tim=await get('tim');
  assert.equal(lea.opportunities.pendingIntent?.kind,'PANTRY');
  assert.equal(tim.opportunities.pendingIntent,null);
 }finally{await app.stop();}
});


test('P07 goal evidence is byte-stable across reopen of the SAME world',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-goal-identity-'));
 const databaseFile=join(dir,'world.sqlite');
 let app;
 try{
  app=createSandboxServer({databaseFile,layoutRevision:'P07',port:0,token,seed:17});
  const first=listActorOpportunities(app.world,P07,'lea');
  const hash=app.world.verify().stateHash;
  assert.ok(first.goalProjection.goals.length>0);
  assert.ok(first.goalProjection.goals.every(g=>g.actionIds.every(id=>first.choices.some(c=>c.id===id))));
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token,seed:17});
  assert.equal(app.world.verify().stateHash,hash);
  const resumed=listActorOpportunities(app.world,P07,'lea');
  assert.deepEqual(resumed,first,'no new goal ledger; identical world makes identical goals');
  assert.equal(app.world.verify().stateHash,hash,'goal derivation must remain read-only');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});


test('actor-scoped basic choice calculation exactly preserves the former all-resident result',async()=>{
 const app=createSandboxServer({port:0,seed:17,layoutRevision:'P07'});
 try{
  for(const elapsed of [0,3,7]){
   if(elapsed)app.advance(elapsed);
   const residents=app.world.frame().residents;
   const all=listResidentChoices(app.world,P07);
   const individual=residents.flatMap(actor=>listResidentChoices(app.world,P07,actor.id));
   const sort=xs=>[...xs].sort((a,b)=>a.id.localeCompare(b.id));
   assert.deepEqual(sort(individual),sort(all),
     'personal offers must equal the unfiltered provider output');
   for(const actor of residents)assert.deepEqual(
     sort(individual.filter(x=>x.personId===actor.id)),
     sort(all.filter(x=>x.personId===actor.id)));
  }
  assert.ok(app.world.verify().ok!==false);
 }finally{await app.stop();}
});

test('identical recall requests are reused only within one actor opportunity projection',async()=>{
 const app=createSandboxServer({port:0,seed:17,layoutRevision:'P07',memoryRuleVersion:4});
 try{
  const counts=new Map();const world=new Proxy({}, {get(_t,k){
   if(k==='npc')return id=>{const npc=app.world.npc(id);return new Proxy({}, {get(_n,key){if(key==='recall')return options=>{const key=id+':'+JSON.stringify(options);counts.set(key,(counts.get(key)??0)+1);return npc.recall(options);};const v=npc[key];return typeof v==='function'?v.bind(npc):v;}});};
   const v=app.world[k];return typeof v==='function'?v.bind(app.world):v;
  }});
  const options={includeExplorationTargets:true,includeDiscoveryPractice:true,includeStudy:true,curiosityV2:true,includeInterests:true};
  const before=app.world.verify().stateHash;
  const first=listActorOpportunities(world,P07,'nora',options);
  assert.ok(counts.size>0);assert.ok([...counts.values()].every(n=>n===1));
  const once=new Map(counts);
  assert.deepEqual(listActorOpportunities(world,P07,'nora',options),first);
  assert.deepEqual([...counts],[...once].map(([k,v])=>[k,v*2]));
  const tim=listActorOpportunities(world,P07,'tim',options);assert.equal(tim.personId,'tim');
  const timQueries=[...counts].filter(([k])=>k.startsWith('tim:'));
  assert.equal(timQueries.length,4);
  assert.ok(timQueries.every(([,n])=>n===1));
  assert.equal(timQueries.filter(([k])=>JSON.parse(k.slice(4)).query==='erkundung').length,1);
  assert.equal(app.world.verify().stateHash,before);
 }finally{await app.stop();}
});
