import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {blockedRouteHelp} from './resident-controller.mjs';

const token='alw-intent-ledger-e2e-token-123456';
async function req(port,path,body){
  const res=await fetch(`http://127.0.0.1:${port}${path}`,{method:body===undefined?'GET':'POST',
    headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:res.status,...await res.json()};
}
async function step(port,minutes){
  const before=await req(port,'/api/state');
  const result=await req(port,'/api/advance',{minutes,expectedVersion:before.world.version});
  assert.equal(result.status,200,JSON.stringify(result));
  return result.world;
}

test('registered and in-progress intentions survive restart in the SAME world; arrival is not invented',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-intent-restart-'));const db=join(dir,'world.sqlite');let app;
  try{
    app=createSandboxServer({databaseFile:db,port:0,token});let port=await app.start();
    const id='persist-roam-12345';
    const registration=await req(port,'/api/cognition/intent',
      {intent:{kind:'ROAM',personId:'lea',traceId:id,target:{x:28,y:12}}});
    assert.equal(registration.accepted,true,JSON.stringify(registration));
    assert.equal(app.world.cognitionState().intentLedger.pending.lea.stage,'REGISTERED');
    assert.equal(app.world.cognitionState().intentLedger.counters.registered,1);
    const digest=app.world.verify().stateHash;
    await app.stop();app=null;
    app=createSandboxServer({databaseFile:db,port:0,token});port=await app.start();
    assert.equal(app.world.verify().stateHash,digest,'reopen must be byte-equivalent in canonical state');
    assert.equal(app.intents.status().pending[0].traceId,id);
    await step(port,1);
    assert.equal(app.intents.status().pending[0].stage,'ACTIVE');
    assert.equal(app.intents.status().counters.executed,0);
    const inProgressDigest=app.world.verify().stateHash;
    await app.stop();app=null;
    app=createSandboxServer({databaseFile:db,port:0,token});port=await app.start();
    assert.equal(app.world.verify().stateHash,inProgressDigest);
    assert.equal(app.intents.status().pending[0].stage,'ACTIVE');
    for(let i=0;i<32&&app.intents.status().pending.length;i++)await step(port,1);
    const final=app.intents.status();
    assert.ok(final.recent.some(x=>x.traceId===id),JSON.stringify(final));
    const record=final.recent.find(x=>x.traceId===id);
    assert.ok(['CONFIRMED','EXPIRED'].includes(record.stage),JSON.stringify(record));
    if(record.stage==='CONFIRMED'){
      const lea=app.world.snapshot().residents.find(x=>x.id==='lea');
      assert.deepEqual(lea.localTile,{x:28,y:12});
      assert.equal(lea.localGoal,null);
      assert.ok(record.evidenceVersion>0);
    }
    assert.ok(app.world.verify().ok!==false);
  }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('cancelled task remains cancelled after restart and no false completion is recorded',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-intent-cancel-'));const db=join(dir,'world.sqlite');let app;
  try{
    app=createSandboxServer({databaseFile:db,port:0,token});let port=await app.start();
    const chosen={kind:'ROAM',personId:'lea',traceId:'cancel-roam-123456',target:{x:28,y:12}};
    assert.equal((await req(port,'/api/cognition/intent',{intent:chosen})).accepted,true);
    assert.equal((await req(port,'/api/cognition/intent',{intent:{kind:'NONE',personId:'lea',traceId:'choose-none-123456'}})).accepted,true);
    await app.stop();app=null;
    app=createSandboxServer({databaseFile:db,port:0,token});port=await app.start();
    const status=app.intents.status();
    assert.equal(status.pending.length,0);
    assert.equal(status.counters.executed,0);
    assert.equal(status.recent.find(e=>e.traceId===chosen.traceId)?.stage,'CANCELLED');
    await step(port,10);
    assert.equal(app.intents.status().counters.executed,0);
    assert.ok(app.world.verify().ok!==false);
  }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('a social approach cannot claim a real conversation or verified relationship outcome',async()=>{
  const app=createSandboxServer({port:0,token});const port=await app.start();
  try{
    const choices=(await req(port,'/api/cognition/choices')).choices;
    const social=choices.find(c=>c.kind==='SOCIAL');assert.ok(social);
    const traceId='social-not-dialogue-123';
    assert.equal((await req(port,'/api/cognition/intent',{intent:{kind:'SOCIAL',personId:social.personId,partnerId:social.partnerId,traceId}})).accepted,true);
    await step(port,3);
    const status=app.intents.status();
    assert.equal(status.counters.confirmed,0,'proximity is no verified dialogue');
    assert.ok(status.pending.some(x=>x.traceId===traceId)||status.recent.some(x=>x.traceId===traceId&&x.stage!=='CONFIRMED'),JSON.stringify(status));
  }finally{await app.stop();}
});

test('route help spends only the time left on the original intention',()=>{
  const target={x:4,y:1};
  const snapshot={simMinute:500,worldVersion:31,residents:[{id:'tim',localTile:{x:1,y:1}}]};
  const world={localSpaceState:()=>({navigationFailures:{tim:[{target,at:499,expiresAt:544,reason:'DOOR'}]}})};
  const layout={width:7,height:5,obstacles:[],doors:[]};
  const intent={personId:'tim',kind:'ROAM',stage:'ACTIVE',reason:'MOVE_REQUESTED',updatedAt:480};
  assert.equal(blockedRouteHelp(world,layout,snapshot,intent,target,null,2).canRetry,false);
  assert.equal(blockedRouteHelp(world,layout,snapshot,intent,target,null,3).canRetry,true);
  assert.equal(blockedRouteHelp(world,layout,snapshot,{...intent,updatedAt:499},target,null,3),null);
});

for(const reblocked of [false,true])test(reblocked?
  'internal help records a second verified obstruction as failure':
  'internal help waits for a blocked door and retries the same intention after reopening',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-intent-help-'));
  const config={databaseFile:join(dir,'world.sqlite'),port:0,layoutRevision:'P07'};
  let app=createSandboxServer(config);
  try{
    const traceId='door-recovery-123456', personId='tim', target={x:10,y:22};
    const pending=()=>app.world.cognitionState().intentLedger.pending[personId];
    const setDoor=open=>app.world.npc(personId).submit({
      expectedVersion:app.world.frame().worldVersion,idempotencyKey:`recovery-door-${app.world.frame().worldVersion}`,
      action:{actorId:personId,type:'USE_LOCAL_DOOR',doorId:'room-door-tim',open}
    });
    assert.equal(app.intents.register(app.world,P07,{kind:'ROAM',personId,target,traceId}).accepted,true);
    app.advance(5);
    setDoor(false);
    app.advance(11);
    const failures=app.world.localSpaceState().navigationFailures[personId];
    assert.ok(failures.some(e=>e.reason==='DOOR'&&e.target.x===target.x&&e.target.y===target.y));
    assert.equal(pending().reason,'MOVE_REQUESTED');
    assert.equal(app.world.frame().residents.find(a=>a.id===personId).localGoal,null);
    const before=app.world.verify();
    await app.stop();
    app=createSandboxServer(config);
    assert.deepEqual(app.world.verify(),before);
    setDoor(true);
    app.advance(1);
    assert.equal(pending().reason,'MOVE_RETRIED_AFTER_BLOCK');
    assert.equal(app.intents.status().counters.confirmed,0);
    if(reblocked){
      setDoor(false);
      app.advance(11);
      const failed=app.intents.status().recent.find(e=>e.traceId===traceId);
      assert.equal(failed?.stage,'FAILED');
      assert.equal(failed?.reason,'ROUTE_BLOCKED_AGAIN');
      assert.ok(failed.evidenceVersion>before.version);
      assert.equal(app.intents.status().counters.confirmed,0);
      app.world.verify();
      return;
    }
    app.advance(6);
    const confirmed=app.intents.status().recent.find(e=>e.traceId===traceId);
    assert.equal(confirmed?.reason,'ARRIVAL_VERIFIED');
    const events=app.world.events({after:before.version,limit:200}).items;
    assert.ok(events.some(e=>e.type==='LocalPositionAdvancedV2'&&e.personId===personId&&
      e.outcome==='ARRIVED'&&e.tile.x===target.x&&e.tile.y===target.y));
    app.world.verify();
  }finally{
    await app.stop();
    rmSync(dir,{recursive:true,force:true});
  }
});
