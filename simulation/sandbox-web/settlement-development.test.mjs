import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {TRADE_CATEGORIES,parseTradeInvitation,describeTradeInvitation,projectSettlementDevelopment} from './settlement-development.mjs';

const TOKEN='test-trade-token-123456';
async function api(port,path,body,authenticated=true){
 const res=await fetch(`http://127.0.0.1:${port}${path}`,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{...(authenticated?{authorization:`Bearer ${TOKEN}`}:{}) ,'content-type':'application/json'}
 });return {status:res.status,data:await res.json()};
}

test('catalog separates existing survival capabilities, build concepts and merely potential merchant goods',async()=>{
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07',autoTickMs:0});
 try{
  const port=await app.start();
  const before=(await api(port,'/api/state')).data.world;
  assert.equal((await api(port,'/api/settlement/development',null,false)).status,401);
  const result=await api(port,'/api/settlement/development');
  assert.equal(result.status,200);
  const model=result.data.development;
  assert.deepEqual(model.traders.map(t=>t.category),Object.keys(TRADE_CATEGORIES));
  assert.equal(model.starterActivities.find(x=>x.id==='garden').status,'EXISTING_SYSTEM');
  assert.equal(model.starterActivities.find(x=>x.id==='simple-repairs').status,'DESIGN_ONLY');
  assert.equal(model.starterActivities.find(x=>x.id==='small-market-stall').status,'BUILDABLE');
  assert.equal(model.traders.every(t=>!t.traderPresent&&!t.goodsAvailableForPurchase),true);
  assert.equal(model.currentExternalFoodMarket.meaning,'ABSTRACT_EXISTING_FOOD_MARKET_NOT_A_LOCAL_TRADER');
  assert.equal(model.buildPermission,'NONE');
  assert.equal((await api(port,'/api/state')).data.world.version,before.version);
 }finally{await app.stop();}
});

test('specialist contact proposal, six consent votes, SQLite cold reopen: no goods or phantom traders', {timeout:120000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-trade-')),file=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile:file,layoutRevision:'P07',port:0,token:TOKEN,autoTickMs:0});
  let port=await app.start();const before=(await api(port,'/api/state')).data.world;
  const residents=before.residents.map(r=>r.id).sort();
  const inv={actorId:residents[0],category:'building',attempt:1,expectedVersion:before.version,idempotencyKey:'trade-propose-abcdefghijklmn'};
  const invalid=await api(port,'/api/settlement/traders/propose',{...inv,unexpected:42});
  assert.equal(invalid.status,400);assert.equal((await api(port,'/api/state')).data.world.version,before.version);
  const proposed=await api(port,'/api/settlement/traders/propose',inv);
  assert.equal(proposed.status,200,JSON.stringify(proposed.data));
  assert.equal(proposed.data.development.invitations.length,1);
  let v=proposed.data.worldVersion,proposalId=proposed.data.proposalId;
  assert.equal(proposed.data.development.invitations[0].status,'PENDING');
  const stale=await api(port,'/api/settlement/traders/vote',{actorId:residents[1],vote:'YES',proposalId,expectedVersion:v-1,idempotencyKey:'trade-vote-stale12345678'});
  assert.equal(stale.status,409);
  for(let i=0;i<residents.length;i++){
   const r=await api(port,'/api/settlement/traders/vote',{actorId:residents[i],vote:'YES',proposalId,expectedVersion:v,idempotencyKey:`trade-vote-approval-${i}-1234567`});
   assert.equal(r.status,200,JSON.stringify(r.data));v=r.data.worldVersion;
  }
  const final=(await api(port,'/api/settlement/development')).data.development;
  assert.equal(final.invitations[0].status,'APPROVED');
  assert.equal(final.invitations[0].contactStatus,'COMMUNITY_APPROVED_AWAITING_REAL_CONTACT');
  assert.equal(final.invitations[0].traderPresent,false);
  assert.equal(final.traders.find(t=>t.category==='building').goodsAvailableForPurchase,false);
  const current=(await api(port,'/api/state')).data.world;
  assert.deepEqual(current.household.marketAvailable,before.household.marketAvailable);
  assert.equal(current.household.balanceCents,before.household.balanceCents);
  assert.equal(final.buildPermission,'NONE');
  assert.equal(parseTradeInvitation({id:proposalId,summary:'Haendlerkontakt|v1|tools|1',areaId:'courtyard-commons'}),null);
  assert.ok(app.world.verify().stateHash);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:file,layoutRevision:'P07',port:0,token:TOKEN,autoTickMs:0});
  port=await app.start();
  assert.deepEqual((await api(port,'/api/settlement/development')).data.development,final);
  assert.ok(app.world.verify().stateHash);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('rejection, invalid categories and bounded retries cannot import goods',async()=>{
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{
  const port=await app.start();const before=(await api(port,'/api/state')).data.world;
  const actor=before.residents[0].id,other=before.residents[1].id;
  assert.throws(()=>describeTradeInvitation({actorId:actor,expectedVersion:before.version,category:'unlimited_cars',attempt:1,idempotencyKey:'trade-propose-abcdefghijklmn'},app.world),/INVALID_TRADE_INVITATION/);
  const p=await api(port,'/api/settlement/traders/propose',{actorId:actor,expectedVersion:before.version,category:'tools',attempt:1,idempotencyKey:'trade-propose-unique12345'});
  assert.equal(p.status,200);
  const rejected=await api(port,'/api/settlement/traders/vote',{actorId:other,expectedVersion:p.data.worldVersion,proposalId:p.data.proposalId,vote:'NO',idempotencyKey:'trade-vote-reject12345'});
  assert.equal(rejected.status,200);
  const view=rejected.data.development;
  assert.equal(view.invitations[0].status,'REJECTED');
  const tool=view.traders.find(t=>t.category==='tools');assert.equal(tool.canProposeNextAttempt,true);assert.equal(tool.nextAttempt,2);
  assert.equal(tool.traderPresent,false);
  const invalid=await api(port,'/api/settlement/traders/propose',{actorId:actor,expectedVersion:rejected.data.worldVersion,category:'tools',attempt:1,idempotencyKey:'trade-propose-again12345'});
  assert.equal(invalid.status,400);
  const retry=await api(port,'/api/settlement/traders/propose',{actorId:actor,expectedVersion:rejected.data.worldVersion,category:'tools',attempt:2,idempotencyKey:'trade-propose-next123456'});
  assert.equal(retry.status,200);
  assert.equal(retry.data.development.invitations.length,2);
  assert.equal(retry.data.development.buildPermission,'NONE');
 }finally{await app.stop();}
});
