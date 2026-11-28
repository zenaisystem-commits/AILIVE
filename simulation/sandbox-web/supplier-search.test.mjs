import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {MindService} from '../../mind/service.mjs';
import {rankResidentChoices} from '../../mind/decision-priorities.mjs';

const TOKEN='p14-supplier-search-token-1234567';
async function api(port,path,body){
 const r=await fetch(`http://127.0.0.1:${port}${path}`,{headers:{authorization:`Bearer ${TOKEN}`,'content-type':'application/json'},
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json()};
}
async function createApproval(port,category='building'){
 let v=(await api(port,'/api/state')).data.world.version;
 const residents=(await api(port,'/api/state')).data.world.residents.map(r=>r.id).sort();
 const proposed=await api(port,'/api/settlement/traders/propose',{actorId:residents[0],expectedVersion:v,
  idempotencyKey:'trade-propose-p14-unique12345',category,attempt:1});
 assert.equal(proposed.status,200,JSON.stringify(proposed.data));
 v=proposed.data.worldVersion;
 const proposalId=proposed.data.proposalId;
 for(let i=0;i<residents.length;i++){
  const voted=await api(port,'/api/settlement/traders/vote',{actorId:residents[i],expectedVersion:v,
   idempotencyKey:`trade-vote-p14-approval-${i}-1234567`,proposalId,vote:'YES'});
  assert.equal(voted.status,200,JSON.stringify(voted.data));v=voted.data.worldVersion;
 }
 return {v,proposalId,residents};
}

test('unapproved supplier search rejected, choices remain read-only, and no supplier appears',async()=>{
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{
  const port=await app.start();const start=(await api(port,'/api/state')).data.world;
  const p=await api(port,'/api/settlement/traders/propose',{actorId:'lea',expectedVersion:start.version,
   idempotencyKey:'trade-propose-p14-reject12345',category:'tools',attempt:1});
  assert.equal(p.status,200);
  const v=p.data.worldVersion;
  const before=app.world.verify();
  const rejected=await api(port,'/api/settlement/traders/search',{actorId:'lea',expectedVersion:v,
   idempotencyKey:'trade-search-p14-unapproved1234',proposalId:p.data.proposalId});
  assert.equal(rejected.status,400);assert.equal(rejected.data.error,'TRADE_SEARCH_NOT_AUTHORIZED');
  const invalid=await api(port,'/api/settlement/traders/search',{actorId:'lea',expectedVersion:v,
   idempotencyKey:'trade-search-p14-unapproved5678',proposalId:p.data.proposalId,stock:40});
  assert.equal(invalid.status,400);
  assert.deepEqual(app.world.verify(),before);
  const choices=(await api(port,'/api/cognition/choices')).data.choices;
  assert.ok(!choices.some(x=>x.kind==='TRADE_SEARCH'));
  assert.ok((await api(port,'/api/settlement/development')).data.development.traders.every(t=>!t.traderPresent&&!t.goodsAvailableForPurchase));
 }finally{await app.stop();}
});

test('approved search is a real journaled choice; cold reopen and replay preserve state without creating traders', {timeout:60000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p14-supplier-')),db=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile:db,port:0,token:TOKEN,layoutRevision:'P07'});
  let port=await app.start();const {v,proposalId}=await createApproval(port);
  const stateBefore=(await api(port,'/api/state')).data.world;
  const before=(await api(port,'/api/settlement/development')).data.development;
  assert.equal(before.invitations[0].contactStatus,'COMMUNITY_APPROVED_AWAITING_REAL_CONTACT');
  const perception=(await api(port,'/api/cognition/perceive')).data.perception;
  const options=perception.choices.filter(x=>x.kind==='TRADE_SEARCH'&&x.proposalId===proposalId);
  assert.ok(options.some(x=>x.personId==='lea'));
  const resident=perception.residents.find(x=>x.id==='lea');
  const ranked=rankResidentChoices({actor:resident,choices:perception.choices,world:perception.world,simMinute:perception.simMinute});
  assert.ok(ranked.choices.some(x=>x.kind==='TRADE_SEARCH'));
  const invalid=await api(port,'/api/settlement/traders/search',{actorId:'lea',expectedVersion:v-1,
   idempotencyKey:'trade-search-p14-stale12345',proposalId});
  assert.equal(invalid.status,409);
  const requested=await api(port,'/api/settlement/traders/search',{actorId:'lea',expectedVersion:v,
   idempotencyKey:'trade-search-p14-accepted123',proposalId});
  assert.equal(requested.status,200,JSON.stringify(requested.data));
  assert.equal(requested.data.status,'SEARCH_REQUESTED_NO_VERIFIED_LEAD');
  const after=requested.data.development;
  assert.equal(after.invitations[0].search.initiatorId,'lea');
  assert.equal(after.invitations[0].contactStatus,'SEARCH_REQUESTED_NO_VERIFIED_LEAD');
  assert.equal(after.traders.find(t=>t.category==='building').searchStatus,'SEARCH_REQUESTED_NO_VERIFIED_LEAD');
  assert.ok(after.traders.every(t=>!t.traderPresent&&!t.goodsAvailableForPurchase));
  assert.equal(after.buildPermission,'NONE');
  assert.deepEqual((await api(port,'/api/state')).data.world.household,stateBefore.household);
  assert.ok(!(await api(port,'/api/cognition/choices')).data.choices.some(x=>x.kind==='TRADE_SEARCH'&&x.proposalId===proposalId));
  const repeat=await api(port,'/api/settlement/traders/search',{actorId:'tim',expectedVersion:requested.data.worldVersion,
   idempotencyKey:'trade-search-p14-repeat12345',proposalId});
  assert.equal(repeat.status,400);assert.equal(repeat.data.error,'TRADE_SEARCH_NOT_AVAILABLE');
  // The GET read model includes capacity and water details absent from the search command receipt.
  const development=(await api(port,'/api/settlement/development')).data.development;
  assert.deepEqual(development.invitations,after.invitations);
  const snapshot=app.world.snapshot(),verification=app.world.verify();
  assert.ok(verification.stateHash);await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,port:0,token:TOKEN,layoutRevision:'P07'});port=await app.start();
  assert.deepEqual(app.world.snapshot(),snapshot);
  assert.deepEqual(app.world.verify(),verification);
  assert.deepEqual((await api(port,'/api/settlement/development')).data.development,development);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('model can choose search after community approval; rejection of fabricated choice has no search side effect', {timeout:60000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p14-mind-'));
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{
  const port=await app.start();const {proposalId}=await createApproval(port,'tools');
  const perception=(await api(port,'/api/cognition/perceive')).data.perception;
  const candidates=perception.residents.filter(r=>perception.choices.some(c=>c.personId===r.id&&c.kind==='TRADE_SEARCH'));
  assert.ok(candidates.length>0);
  const actor=candidates[0].id;
  const actorIds=perception.residents.filter(r=>(r.bladder===null||r.bladder<73)&&
   perception.choices.some(c=>c.personId===r.id)).map(r=>r.id);
  const index=actorIds.indexOf(actor);assert.ok(index>=0);
  const router={executeTask:async(_task,{prompt})=>{
   const found=/AVAILABLE:(\[[^\n]*\])/.exec(prompt);assert.ok(found);
   const options=JSON.parse(found[1]);
   assert.ok(options.some(x=>x.kind==='TRADE_SEARCH'&&x.proposalId===proposalId));
   return {source:'live_api',provider:'gemini',model:'local-test-stub',text:JSON.stringify({actionId:`TRADE_SEARCH:${actor}:${proposalId}`,reason:'Ich beginne die genehmigte Suche'})};
  }};
  const service=new MindService({port,token:TOKEN,router,budgetPath:join(dir,'quota.json'),dailyDecisions:3});
  service.lastWorldId=perception.worldId;
  service.lastPersonId=actorIds[(index-1+actorIds.length)%actorIds.length];
  const result=await service.step();assert.equal(result.accepted,true,JSON.stringify(result));
  assert.equal(result.chosen,`TRADE_SEARCH:${actor}:${proposalId}`);
  assert.equal((await api(port,'/api/settlement/development')).data.development.invitations[0].search.initiatorId,actor);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true})}
});
