import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {describeMarketProposal,parseMarketProposal,projectMarketProjects} from './market-projects.mjs';
const TOKEN='test-market-token-12345';
const recipe={width:36,height:24,seed:42,stallCount:12,style:'rustic',material:'oak'};
async function api(port,path,body){
 const response=await fetch(`http://127.0.0.1:${port}${path}`,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{authorization:`Bearer ${TOKEN}`,'content-type':'application/json'}
 });return {status:response.status,data:await response.json()};
}
test('market recipe is recoverable and tamper-evident; no phantom construction',async()=>{
 const world={frame:()=>({residents:[{id:'lea'}]})};
 const r=describeMarketProposal({actorId:'lea',expectedVersion:0,idempotencyKey:'market-propose-12345678',...recipe},world);
 assert.equal(parseMarketProposal({...r.action,id:r.proposalId,areaId:'courtyard-commons',summary:r.summary})?.stalls.length,12);
 assert.equal(parseMarketProposal({id:r.proposalId,areaId:'courtyard-commons',summary:r.summary.replace('|42|','|43|')}),null);
 assert.throws(()=>describeMarketProposal({...recipe,actorId:'lea',expectedVersion:0,idempotencyKey:'market-propose-12345678',__proto__:null,extra:true},world),/INVALID_MARKET_PROPOSAL/);
 assert.throws(()=>describeMarketProposal({...recipe,actorId:'lea',expectedVersion:0,idempotencyKey:'market-propose-12345678',stallCount:40,width:12,height:12},world),/NOT_ENOUGH_STALL_POSITIONS/);
});
test('market proposal and six resident votes use canonical journal, survive cold reopen; missing site/material blocks construction', {timeout:120000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-market-')),databaseFile=join(dir,'world.sqlite');
 let app=null;
 try{
  app=createSandboxServer({databaseFile,layoutRevision:'P07',port:0,token:TOKEN,autoTickMs:0});
  let port=await app.start();
  let state=await api(port,'/api/state');
  assert.equal(state.status,200);
  assert.equal(state.data.world.layoutId,'P07');
  assert.equal((await api(port,'/api/marketplace/projects')).data.projects.length,0);
  const residents=state.data.world.residents.map(r=>r.id).sort();assert.equal(residents.length,6);
  const submitted=await api(port,'/api/marketplace/propose',{...recipe,actorId:residents[0],expectedVersion:state.data.world.version,idempotencyKey:'market-propose-demo0001'});
  assert.equal(submitted.status,200,JSON.stringify(submitted.data));
  assert.equal(submitted.data.projects.length,1);
  assert.equal(submitted.data.projects[0].status,'PENDING');
  assert.equal(submitted.data.projects[0].published,false);
  assert.ok(submitted.data.projects[0].blockers.includes('NO_VALIDATED_BUILD_SITE'));
  assert.ok(submitted.data.projects[0].blockers.includes('CONSTRUCTION_MATERIAL_LEDGER_UNAVAILABLE'));
  let v=submitted.data.worldVersion,proposalId=submitted.data.proposalId;
  const noVote=await api(port,'/api/marketplace/vote',{actorId:residents[1],proposalId,vote:'YES',expectedVersion:v,idempotencyKey:'market-vote-invalid0001',unexpected:'oops'});
  assert.equal(noVote.status,400);
  assert.equal(noVote.data.error,'INVALID_MARKET_VOTE');
  assert.equal((await api(port,'/api/state')).data.world.version,v);
  const stale=await api(port,'/api/marketplace/vote',{actorId:residents[1],proposalId,vote:'YES',expectedVersion:v-1,idempotencyKey:'market-vote-stale0001'});
  assert.equal(stale.status,409);
  for(let i=0;i<residents.length;i++){
   const next=await api(port,'/api/marketplace/vote',{actorId:residents[i],proposalId,vote:'YES',expectedVersion:v,idempotencyKey:`market-vote-resident0${i}xx`});
   assert.equal(next.status,200,JSON.stringify(next.data));
   v=next.data.worldVersion;
  }
  const result=await api(port,'/api/marketplace/projects');
  assert.equal(result.data.projects.length,1);
  assert.equal(result.data.projects[0].status,'APPROVED');
  assert.equal(result.data.projects[0].constructionStatus,'NOT_STARTED');
  assert.equal(result.data.projects[0].published,false);
  assert.deepEqual(Object.keys(result.data.projects[0].votes).sort(),residents);
  const receipt=app.world.verify();assert.ok(receipt);
  await app.stop();app=null;
  assert.equal(existsSync(databaseFile),true);
  app=createSandboxServer({databaseFile,layoutRevision:'P07',port:0,token:TOKEN,autoTickMs:0});
  port=await app.start();
  const reopened=await api(port,'/api/marketplace/projects');
  assert.equal(reopened.status,200);
  assert.deepEqual(reopened.data.projects,result.data.projects);
  assert.ok(app.world.verify().stateHash);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
test('one opposing vote rejects proposal; unapproved sites remain inert',{timeout:90000},async()=>{
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{
  const port=await app.start();const state=(await api(port,'/api/state')).data.world;
  const p=await api(port,'/api/marketplace/propose',{...recipe,seed:93,actorId:state.residents[0].id,expectedVersion:state.version,idempotencyKey:'market-propose-rejected01'});
  assert.equal(p.status,200,JSON.stringify(p.data));
  const no=await api(port,'/api/marketplace/vote',{actorId:state.residents[1].id,proposalId:p.data.proposalId,vote:'NO',expectedVersion:p.data.worldVersion,idempotencyKey:'market-vote-rejected001'});
  assert.equal(no.status,200,JSON.stringify(no.data));
  assert.equal(no.data.projects[0].status,'REJECTED');
  assert.ok(no.data.projects[0].blockers.includes('COMMUNITY_REJECTED'));
  const duplicate=await api(port,'/api/marketplace/vote',{actorId:state.residents[1].id,proposalId:p.data.proposalId,vote:'YES',expectedVersion:no.data.worldVersion,idempotencyKey:'market-vote-rejected002'});
  assert.equal(duplicate.status,400);
  assert.equal((await api(port,'/api/marketplace/projects')).data.projects[0].published,false);
 }finally{await app.stop();}
});
