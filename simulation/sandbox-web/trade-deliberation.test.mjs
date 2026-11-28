import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {MindService} from '../../mind/service.mjs';
import {rankResidentChoices} from '../../mind/decision-priorities.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';

const TOKEN='p13-trade-mind-tests-123456789';
const get=async(port,path)=>{const r=await fetch(`http://127.0.0.1:${port}${path}`,{headers:{Authorization:`Bearer ${TOKEN}`}});assert.equal(r.status,200);return r.json()};
const mock=(chooser, observe=()=>{})=>({executeTask:async(_task,{prompt})=>{
 const m=/AVAILABLE:(\[[^\n]*\])/.exec(prompt);assert.ok(m,'prompt must provide audited options');
 const options=JSON.parse(m[1]);observe(options,prompt);
 const choice=chooser(options);
 return {source:'live_api',provider:'gemini',model:'offline-fixture',text:JSON.stringify({actionId:choice,reason:'Meine eigene Entscheidung'})};
}});

test('trade ideas are optional and bounded by immediate needs; a read does not journal wishes',async()=>{
 const a=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{const port=await a.start();const before=a.world.verify();const p=(await get(port,'/api/cognition/perceive')).perception;
  const options=p.choices.filter(c=>c.kind.startsWith('TRADE_'));
  assert.ok(options.some(c=>c.id==='TRADE_PROPOSE:lea:tools:1'));
  assert.ok(options.some(c=>c.id==='TRADE_PROPOSE:lea:furnishings:1'));
  assert.ok(!options.some(c=>c.personId==='jonas'),'urgent hunger must block optional proposals');
  assert.ok(options.every(c=>c.authority==='CHOSEN_PROPOSAL_ONLY'));
  const ranked=rankResidentChoices({actor:p.residents.find(r=>r.id==='lea'),choices:p.choices,world:p.world,simMinute:p.simMinute});
  assert.ok(ranked.choices.some(c=>c.id==='TRADE_PROPOSE:lea:tools:1'));
  assert.deepEqual(a.world.verify(),before);
 }finally{await a.stop()}
});

test('a still-valid model choice survives an unrelated commit and the NO vote persists', {timeout:30000}, async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p13-')),db=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});let port=await app.start();
  const before=(await get(port,'/api/settlement/development')).development;
  let calls=0;
  const proposedService=new MindService({port,token:TOKEN,
   router:mock(choices=>{
    calls++;
    const ch=choices.find(c=>c.id==='TRADE_PROPOSE:lea:tools:1');
    assert.ok(ch,'Lea must be able to choose tools voluntarily');
    app.world.npc('tim').submit({idempotencyKey:'unrelated-courtyard-discussion',
     expectedVersion:app.world.frame().worldVersion,action:{
      type:'COMMUNITY_PROPOSE',actorId:'tim',proposalId:'repair-courtyard-bench',
      areaId:'courtyard-commons',summary:'Gemeinsame Bank ausbessern'}});
    return ch.id;
   }),budgetPath:join(dir,'quota-a.json'),dailyDecisions:2});
  const proposed=await proposedService.step();assert.equal(proposed.accepted,true,JSON.stringify(proposed));
  assert.equal(proposed.chosen,'TRADE_PROPOSE:lea:tools:1');
  const dev=(await get(port,'/api/settlement/development')).development;
  assert.equal(dev.invitations.length,1);
  assert.equal(dev.invitations[0].status,'PENDING');
  assert.equal(dev.invitations[0].traderPresent,false);
  assert.deepEqual(dev.currentExternalFoodMarket,before.currentExternalFoodMarket);
  assert.equal(calls,1);
  assert.equal(proposedService.quota().used,1);
  const proposalId=dev.invitations[0].proposalId;
  const choices=(await get(port,'/api/cognition/choices')).choices;
  assert.ok(choices.some(c=>c.id===`TRADE_VOTE:tim:${proposalId}:YES`));
  assert.ok(choices.some(c=>c.id===`TRADE_VOTE:tim:${proposalId}:NO`));
  const voteRank=rankResidentChoices({actor:(await get(port,'/api/cognition/perceive')).perception.residents.find(r=>r.id==='tim'),
    choices:choices.filter(c=>c.personId==='tim'),world:(await get(port,'/api/cognition/perceive')).perception.world});
  const yes=voteRank.choices.find(c=>c.id===`TRADE_VOTE:tim:${proposalId}:YES`);
  const no=voteRank.choices.find(c=>c.id===`TRADE_VOTE:tim:${proposalId}:NO`);
  assert.equal(yes.priority,no.priority,'the simulator must not dictate how to vote');
  const voter=new MindService({port,token:TOKEN,
   router:mock(options=>{const c=options.find(x=>x.id===`TRADE_VOTE:tim:${proposalId}:NO`);
    assert.ok(c,'resident must have a genuine right to reject');return c.id;}),
   budgetPath:join(dir,'quota-b.json'),dailyDecisions:2});
  // The model alternates residents; pick Tim's turn without any world mutation.
  voter.lastWorldId=(await get(port,'/api/cognition/perceive')).perception.worldId;
  voter.lastPersonId='mia';
  const voted=await voter.step();assert.equal(voted.accepted,true,JSON.stringify(voted));
  const rejected=(await get(port,'/api/settlement/development')).development;
  assert.equal(rejected.invitations[0].status,'REJECTED');
  assert.equal(rejected.traders.find(t=>t.category==='tools').traderPresent,false);
  assert.equal(rejected.buildPermission,'NONE');
  assert.ok(!((await get(port,'/api/cognition/choices')).choices.some(c=>c.kind==='TRADE_VOTE'&&c.proposalId===proposalId)));
  const state=a=>a.world.snapshot();const beforeReopen=state(app);
  assert.ok(app.world.verify().stateHash);await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});port=await app.start();
  assert.deepEqual((await get(port,'/api/settlement/development')).development,rejected);
  assert.deepEqual(state(app),beforeReopen);assert.ok(app.world.verify().stateHash);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true})}
});

test('a supplier option that disappeared during inference cannot be committed again',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p13-stale-'));
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{
  const port=await app.start();
  const service=new MindService({port,token:TOKEN,budgetPath:join(dir,'quota.json'),router:mock(choices=>{
   const chosen=choices.find(c=>c.id==='TRADE_PROPOSE:lea:tools:1');
   assert.ok(chosen);
   const submitted={actorId:'tim',expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:'trade-propose-other-resident-1234',category:'tools',attempt:1};
   const {action}=describeTradeInvitation(submitted,app.world);
   app.world.npc(submitted.actorId).submit({idempotencyKey:submitted.idempotencyKey,
    expectedVersion:submitted.expectedVersion,action});
   return chosen.id;
  })});
  const result=await service.step();
  assert.equal(result.accepted,false);
  assert.equal(result.reason,'MIND_HOST_409_TRADE_CHOICE_UNAVAILABLE');
  const {development}=await get(port,'/api/settlement/development');
  assert.equal(development.invitations.length,1);
  assert.equal(development.invitations[0].proposerId,'tim');
  assert.equal(service.quota().used,1);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('invalid model choice or offline mind does not invent a contact or vote',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p13-invalid-'));
 const app=createSandboxServer({port:0,token:TOKEN,layoutRevision:'P07'});
 try{const port=await app.start();const before=(await get(port,'/api/settlement/development')).development;
  const service=new MindService({port,token:TOKEN,
   router:mock(()=> 'TRADE_PROPOSE:lea:unlisted:1'),budgetPath:join(dir,'quota.json')});
  const result=await service.step();assert.equal(result.accepted,false);
  const afterRejected=(await get(port,'/api/settlement/development')).development;
  assert.deepEqual({...afterRejected,worldVersion:before.worldVersion},before,
   'rejected choice may journal cognition, but must not create supplier state');
  const disabled=new MindService({port,token:TOKEN,router:null,enabled:false});
  assert.equal((await disabled.step()).source,'disabled');
  assert.deepEqual({...((await get(port,'/api/settlement/development')).development),worldVersion:before.worldVersion},before);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true})}
});
