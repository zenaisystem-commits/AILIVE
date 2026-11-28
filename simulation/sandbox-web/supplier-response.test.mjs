import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {supplierResponseFor,SUPPLIER_RESPONSE_DELAY_MINUTES} from '../dist/core/domain-supplier-directory.js';

const TOKEN='supplier-response-test-12345';
async function api(port,path,body){
 const r=await fetch(`http://127.0.0.1:${port}${path}`,{headers:{authorization:`Bearer ${TOKEN}`,'content-type':'application/json'},
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json()};
}
async function approveAndSearch(port,category='tools'){
 let v=(await api(port,'/api/state')).data.world.version;
 const people=(await api(port,'/api/state')).data.world.residents.map(r=>r.id).sort();
 const p=await api(port,'/api/settlement/traders/propose',{actorId:people[0],expectedVersion:v,idempotencyKey:`trade-propose-p15-${category}-test123`,category,attempt:1});
 assert.equal(p.status,200,JSON.stringify(p.data));v=p.data.worldVersion;
 for(const [i,id] of people.entries()){
  const r=await api(port,'/api/settlement/traders/vote',{actorId:id,expectedVersion:v,idempotencyKey:`trade-vote-p15-${category}-${i}-test123`,proposalId:p.data.proposalId,vote:'YES'});
  assert.equal(r.status,200,JSON.stringify(r.data));v=r.data.worldVersion;
 }
 const choices=(await api(port,'/api/cognition/choices')).data.choices;
 const chosen=choices.find(c=>c.kind==='TRADE_SEARCH'&&c.proposalId===p.data.proposalId);
 assert.ok(chosen,'At least one resident must independently be available for the optional search');
 const search=await api(port,'/api/settlement/traders/search',{actorId:chosen.personId,expectedVersion:v,idempotencyKey:`trade-search-p15-${category}-test123`,proposalId:p.data.proposalId});
 assert.equal(search.status,200,JSON.stringify(search.data));
 return {proposalId:p.data.proposalId,search,people};
}
test('requested supplier search produces one delayed, independently determined reply; no goods, cash change or construction', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p15-')),db=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07',databaseFile:db});let port=await app.start();
  const {proposalId,search}=await approveAndSearch(port,'tools');
  const before=(await api(port,'/api/state')).data.world;
  assert.equal((await api(port,'/api/settlement/development')).data.development.invitations[0].response,null);
  assert.throws(()=>app.world.respondSupplier({idempotencyKey:`supplier-reply-${proposalId}`,expectedVersion:app.world.frame().worldVersion,proposalId}),/SUPPLIER_RESPONSE_TOO_EARLY/);
  const forge=await api(port,'/api/community/test-action',{actorId:'lea',expectedVersion:before.version,idempotencyKey:'community-test-p15-reply1234567',action:{type:'COMMUNITY_SUPPLIER_RESPOND',actorId:'world',proposalId}});
  assert.notEqual(forge.status,200);
  const near=await api(port,'/api/advance',{minutes:SUPPLIER_RESPONSE_DELAY_MINUTES-1,expectedVersion:app.world.frame().worldVersion});
  assert.equal(near.status,200,JSON.stringify(near.data));
  assert.equal((await api(port,'/api/settlement/development')).data.development.invitations[0].response,null);
  const final=await api(port,'/api/advance',{minutes:1,expectedVersion:app.world.frame().worldVersion});
  assert.equal(final.status,200,JSON.stringify(final.data));
  const project=(await api(port,'/api/settlement/development')).data.development;
  const response=project.invitations.find(i=>i.proposalId===proposalId)?.response;
  assert.ok(response);
  assert.deepEqual(response,supplierResponseFor({worldId:app.world.frame().worldId,proposalId,category:'tools',searchedAt:before.simMinute,respondedAt:before.simMinute+SUPPLIER_RESPONSE_DELAY_MINUTES}));
  assert.ok(['QUOTED','DECLINED','UNAVAILABLE'].includes(response.outcome));
  if(response.outcome==='QUOTED')assert.ok(response.quote.maximumUnits>0&&response.quote.expiresAt>response.respondedAt);
  assert.ok(project.traders.every(t=>t.goodsAvailableForPurchase===false&&t.traderPresent===false));
  assert.equal(project.buildPermission,'NONE');
  const after=(await api(port,'/api/state')).data.world;
  // Existing food procurement remains autonomous during these 45 simulated minutes.
  // The new supplier reply must not expose any executable purchase or stock transfer.
  assert.equal(project.constructionLedger,'READY_FOR_PROJECTS');
  assert.equal(project.traders.some(t=>t.goodsAvailableForPurchase),false);
  assert.throws(()=>app.world.respondSupplier({idempotencyKey:`supplier-reply-another-${proposalId}`,expectedVersion:app.world.frame().worldVersion,proposalId}),/SUPPLIER_RESPONSE_ALREADY_RECORDED/);
  const result=app.world.verify(),snapshot=app.world.snapshot();
  assert.ok(result.stateHash);
  await app.stop();app=null;
  app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07',databaseFile:db});port=await app.start();
  assert.deepEqual(app.world.verify(),result);
  assert.deepEqual(app.world.snapshot(),snapshot);
  assert.deepEqual((await api(port,'/api/settlement/development')).data.development,project);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('supplier can decline; next voluntary category attempt remains possible after refusal', {timeout:90000},async()=>{
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{
  const port=await app.start();const {proposalId}=await approveAndSearch(port,'building');
  const old=app.world.frame();
  const reply=await api(port,'/api/advance',{minutes:SUPPLIER_RESPONSE_DELAY_MINUTES,expectedVersion:old.worldVersion});
  assert.equal(reply.status,200,JSON.stringify(reply.data));
  const development=(await api(port,'/api/settlement/development')).data.development;
  const invitation=development.invitations.find(i=>i.proposalId===proposalId);
  assert.equal(invitation.response.outcome,'DECLINED');
  const b=development.traders.find(t=>t.category==='building');
  assert.equal(b.canProposeNextAttempt,true);
  assert.equal(b.nextAttempt,2);
  const next=await api(port,'/api/settlement/traders/propose',{actorId:'tim',category:'building',attempt:2,
   expectedVersion:app.world.frame().worldVersion,idempotencyKey:'trade-propose-p15-retry12345'});
  assert.equal(next.status,200,JSON.stringify(next.data));
  assert.notEqual(next.data.proposalId,proposalId);
 }finally{await app.stop();}
});
