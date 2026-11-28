import {createLivelihoodPort,createLivelihoodOffersPort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {chooseWorkDeskApproach,atWorkDesk} from './livelihood-workstation.mjs';
import {dispatchLivelihood,refreshLivelihoodOffers} from './livelihood-policy.mjs';
import {initialDomainState,prepareDomainAction,authorizeDomain} from '../dist/core/domain-v2.js';
import {prepareLivelihoodAction,applyLivelihoodEvent,validateLivelihood} from '../dist/core/domain-livelihood.js';
const seed=()=>({...makeHouseSeed(17,'delivery_delay',4,3,'P07'),founderAuthorityVersion:1});
function setup(w){
 const ver=()=>w.frame().worldVersion;
 w.openLife({idempotencyKey:'life-open-initialize',expectedVersion:ver()});
 w.householdControl({idempotencyKey:'household-control-open-initialize',expectedVersion:ver(),action:{type:'HOUSEHOLD_OPEN'}});
 w.livelihoodControl({idempotencyKey:'livelihood-control-open-initialize',expectedVersion:ver(),action:{type:'LIVELIHOOD_OPEN'}});
 let counter=0;
 return {submit:(actorId,type,extra={},key=`external-work-test-${++counter}`)=>w.npc(actorId).submit({idempotencyKey:key,expectedVersion:ver(),action:{type,actorId,...extra}}),
  host:(type,key=`livelihood-control-external-test-${++counter}`)=>w.livelihoodControl({idempotencyKey:key,expectedVersion:ver(),action:{type}}),
  advance:minutes=>w.advance({idempotencyKey:`external-work-clock-${++counter}`,expectedVersion:ver(),minutes},{includeSnapshot:false})};
}
test('SQLite: independent founder contract and worker claim; physical work pays once, survives resignation and reopen',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-external-work-')),db=join(dir,'world.sqlite');let core=createLivingCore({databaseFile:db});
 try{
  const w=core.createWorld(seed()),{submit,host,advance}=setup(w),founder='lea',worker='sarah';
  assert.throws(()=>submit(worker,'LIVELIHOOD_AUTHORIZE'),{code:'FOUNDER_MANDATE_REQUIRED'});
  assert.throws(()=>submit(worker,'LIVELIHOOD_CLAIM',{authorizationId:'commission-0'}),{code:'LIVELIHOOD_AUTH_REQUIRED'});
  submit(founder,'FOUNDER_MANDATE_SET',{scope:'EXTERNAL_WORK',expiresAt:w.frame().simMinute+60});
  assert.throws(()=>submit(founder,'LIVELIHOOD_ACCEPT'),{code:'LIVELIHOOD_AUTH_REQUIRED'});
  submit(founder,'LIVELIHOOD_AUTHORIZE',{},'external-work-contract-once');
  const auth=w.livelihoodState().authorization;assert.equal(auth.founderId,founder);
  assert.equal(submit(founder,'LIVELIHOOD_AUTHORIZE',{},'external-work-contract-once').duplicate,true);
  assert.throws(()=>submit(founder,'LIVELIHOOD_AUTHORIZE'),{code:'LIVELIHOOD_CANNOT_AUTHORIZE'});
  assert.throws(()=>host('LIVELIHOOD_AUTH_EXPIRE'),{code:'LIVELIHOOD_AUTH_NOT_EXPIRED'});
  assert.equal(w.householdState().balanceCents,60000);assert.equal(w.livelihoodState().active,null);
  submit(founder,'FOUNDER_MANDATE_SET',{scope:'EXTERNAL_WORK',expiresAt:null});
  assert.throws(()=>submit(worker,'LIVELIHOOD_CLAIM',{authorizationId:'commission-0'}),{code:'LIVELIHOOD_AUTH_REQUIRED'});
  submit(worker,'LIVELIHOOD_CLAIM',{authorizationId:auth.id});
  assert.equal(w.livelihoodState().authorization,undefined);assert.equal(w.livelihoodState().availableOffers,5);
  assert.throws(()=>submit(founder,'LIVELIHOOD_CLAIM',{authorizationId:auth.id}),{code:'LIVELIHOOD_AUTH_REQUIRED'});
  const approach=chooseWorkDeskApproach({snapshot:w.frame(),layout:HOUSE_LAYOUT,personId:worker});assert.ok(approach);
  if(approach.steps){submit(worker,'MOVE_LOCAL',approach.tile);advance(approach.steps+2);}
  assert.ok(atWorkDesk(HOUSE_LAYOUT,w.frame().residents.find(r=>r.id===worker)));
  for(let i=0;i<25;i++){advance(1);host('LIVELIHOOD_OBSERVE_V2',`livelihood-control-external-minute-${i}`);}
  const receipt=w.livelihoodState().completed[0];assert.equal(receipt.actorId,worker);assert.deepEqual(receipt.authorization,auth);
  assert.equal(w.livelihoodState().earnedCents,2400);assert.equal(w.householdState().balanceCents,62400);
  assert.equal(host('LIVELIHOOD_OBSERVE_V2','livelihood-control-external-minute-24').duplicate,true);
  assert.equal(w.householdState().balanceCents,62400);
  const before=w.verify();core.close();core=createLivingCore({databaseFile:db});const reopened=core.createWorld(seed());
  assert.deepEqual(reopened.verify(),before);assert.deepEqual(reopened.livelihoodState().completed[0],receipt);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
test('unclaimed contract expires, cannot be claimed or pay; offer can be contracted afresh',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed()),{submit,advance}=setup(w),id='lea';
  submit(id,'FOUNDER_MANDATE_SET',{scope:'EXTERNAL_WORK',expiresAt:w.frame().simMinute+300});
  submit(id,'LIVELIHOOD_AUTHORIZE');const first=w.livelihoodState().authorization;
  advance(180);assert.throws(()=>submit('sarah','LIVELIHOOD_CLAIM',{authorizationId:first.id}),{code:'LIVELIHOOD_AUTH_REQUIRED'});
  refreshLivelihoodOffers(createLivelihoodOffersPort(w));assert.equal(w.livelihoodState().authorization,undefined);assert.equal(w.livelihoodState().availableOffers,6);
  assert.equal(w.livelihoodState().earnedCents,0);submit(id,'LIVELIHOOD_AUTHORIZE');assert.notEqual(w.livelihoodState().authorization.id,first.id);assert.ok(w.verify().stateHash);
 }finally{core.close();}
});
test('domain: later non-founder may claim but may never create external contract; world cannot impersonate',()=>{
 const s=initialDomainState(seed());
 // Synthetic later resident for focused authorization test; not a production admission path.
 s.household={};const worker='newcomer';s.people[worker]={...s.people.sarah,id:worker};
 s.scheduler.agents[worker]=structuredClone(s.scheduler.agents.sarah??{transit:null});
 s.localSpace.positions[worker]=structuredClone(s.localSpace.positions.sarah);
 const apply=a=>{const e=prepareLivelihoodAction(s,a);applyLivelihoodEvent(s,e.type,e.payload);s.version++;return e;};
 apply({type:'LIVELIHOOD_OPEN',actorId:'world'});
 assert.throws(()=>prepareDomainAction(s,{type:'LIVELIHOOD_AUTHORIZE',actorId:worker}),{code:'FOUNDER_REQUIRED'});
 assert.throws(()=>authorizeDomain(s,{type:'LIVELIHOOD_AUTHORIZE',actorId:'lea'},'system'),{code:'POLICY_DENIED'});
 s.founderAuthority.mandates.lea={EXTERNAL_WORK:s.simMinute+60};
 const authorization=apply({type:'LIVELIHOOD_AUTHORIZE',actorId:'lea'}).payload.authorization;
 assert.throws(()=>prepareDomainAction(s,{type:'LIVELIHOOD_ACCEPT',actorId:worker}),{code:'FOUNDER_REQUIRED'});
 const claim={type:'LIVELIHOOD_CLAIM',actorId:worker,authorizationId:authorization.id};
 assert.doesNotThrow(()=>authorizeDomain(s,claim,'npc'));assert.equal(prepareDomainAction(s,claim).type,'LivelihoodClaimedV1');
 apply(claim);validateLivelihood(s);assert.equal(s.livelihood.active.actorId,worker);
});
test('autonomous work dispatcher obtains separate mandate, contract and voluntary work claim in a real world',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed()),{submit}=setup(w);
  submit('lea','FOUNDER_MANDATE_SET',{scope:'PROCUREMENT',expiresAt:w.frame().simMinute+60});
  submit('lea','HOUSEHOLD_ORDER',{food:'bread',quantity:12});
  dispatchLivelihood(createLivelihoodPort(w),HOUSE_LAYOUT);const state=w.founderAuthorityState();
  const founder=state.founderIds.find(id=>state.mandates[id]?.EXTERNAL_WORK>w.frame().simMinute);
  assert.ok(founder,'a willing founder should volunteer in this fixture');assert.equal(w.livelihoodState().authorization,undefined);
  dispatchLivelihood(createLivelihoodPort(w),HOUSE_LAYOUT);assert.equal(w.livelihoodState().authorization.founderId,founder);assert.equal(w.livelihoodState().active,null);
  dispatchLivelihood(createLivelihoodPort(w),HOUSE_LAYOUT);assert.ok(w.livelihoodState().active);assert.equal(w.livelihoodState().active.authorization.founderId,founder);
  assert.equal(w.livelihoodState().earnedCents,0);assert.ok(w.verify().stateHash);
 }finally{core.close();}
});
test('domain: existing market wallet split is conserved for an authorized digital service',()=>{
 const s=initialDomainState(seed());s.household={balanceCents:60000};
 s.localMarket={schemaVersion:1,stalls:{},wallets:{},recentSales:[]};
 const apply=a=>{const e=prepareLivelihoodAction(s,a);applyLivelihoodEvent(s,e.type,e.payload);s.version++;return e;};
 apply({type:'LIVELIHOOD_OPEN',actorId:'world'});
 s.founderAuthority.mandates.lea={EXTERNAL_WORK:s.simMinute+60};
 const auth=apply({type:'LIVELIHOOD_AUTHORIZE',actorId:'lea'}).payload.authorization;
 apply({type:'LIVELIHOOD_CLAIM',actorId:'sarah',authorizationId:auth.id});
 s.people.sarah.contextId='work';Object.assign(s.localSpace.positions.sarah,{contextId:'work',tile:{x:71,y:7},goal:null});
 for(let i=0;i<25;i++){s.simMinute++;apply({type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'});}
 validateLivelihood(s);assert.equal(s.localMarket.wallets.sarah.balanceCents,800);
 assert.equal(s.household.balanceCents,61600);assert.equal(s.livelihood.earnedCents,2400);
});

test('QA7 SQLite: active garden job rejects competing paid claim without changing the journal or consuming the offer',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-work-exclusion-')),db=join(dir,'world.sqlite');
 const config={...makeHouseSeed(17,'everyday',4,3,'P07'),founderAuthorityVersion:1};
 let core=createLivingCore({databaseFile:db});
 try{
  const w=core.createWorld(config),{submit}=setup(w);
  const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park'},{id:'y-garden-2',x:63,y:39,contextId:'park'}];
  w.gardenControl({idempotencyKey:'garden-control-open-qa7',expectedVersion:w.frame().worldVersion,action:{type:'GARDEN_OPEN',plots}});
  submit('lea','GARDEN_ASSIGN',{plotId:plots[0].id});
  assert.equal(w.gardenState().job.actorId,'lea');
  submit('tim','FOUNDER_MANDATE_SET',{scope:'EXTERNAL_WORK',expiresAt:w.frame().simMinute+60});
  submit('tim','LIVELIHOOD_AUTHORIZE');
  const authorizationId=w.livelihoodState().authorization.id,before=w.verify();
  assert.throws(()=>submit('lea','LIVELIHOOD_CLAIM',{authorizationId}),{code:'ACTION_BUSY'});
  assert.deepEqual(w.verify(),before);assert.equal(w.livelihoodState().authorization.id,authorizationId);
  assert.equal(w.livelihoodState().active,null);assert.equal(w.livelihoodState().availableOffers,6);
  assert.equal(w.householdState().balanceCents,60000);
  submit('sarah','LIVELIHOOD_CLAIM',{authorizationId});
  assert.equal(w.livelihoodState().active.actorId,'sarah');assert.equal(w.gardenState().job.actorId,'lea');
  const proof=w.verify();core.close();core=createLivingCore({databaseFile:db});const reopened=core.createWorld(config);
  assert.deepEqual(reopened.verify(),proof);assert.equal(reopened.gardenState().job.actorId,'lea');
  assert.equal(reopened.livelihoodState().active.actorId,'sarah');assert.equal(reopened.householdState().balanceCents,60000);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
