import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {initialDomainState,prepareDomainAction,applyDomainEvent,validateDomainSeed} from '../dist/core/domain-v2.js';
import {assertFounderAction,assertFounderEvent,applyFounderMandate,founderHasMandate} from '../dist/core/domain-founder-authority.js';
const legacySeed=()=>makeHouseSeed(17,'delivery_delay',4,3,'P07');
const optedSeed=()=>({...legacySeed(),founderAuthorityVersion:1});
const mandate=(actorId,scope,expiresAt)=>({type:'FOUNDER_MANDATE_SET',actorId,scope,expiresAt});
const setup=world=>{
 const ver=()=>world.frame().worldVersion;
 world.openLife({idempotencyKey:'life-open-initialize',expectedVersion:ver()});
 world.householdControl({idempotencyKey:'household-control-open-initialize',expectedVersion:ver(),action:{type:'HOUSEHOLD_OPEN'}});
 world.livelihoodControl({idempotencyKey:'livelihood-control-open-initialize',expectedVersion:ver(),action:{type:'LIVELIHOOD_OPEN'}});
};
test('genesis roster is exact and never derived from later population or role',()=>{
 const seed=optedSeed(),s=initialDomainState(seed),ids=seed.people.map(p=>p.id).sort();
 assert.deepEqual(s.founderAuthority.founderIds,ids);
 assert.throws(()=>validateDomainSeed({...seed,founderAuthorityVersion:3}),{code:'INVALID_FOUNDER_SEED'});
 s.people.newcomer={id:'newcomer',kind:'NPC',name:'New',contextId:'home'};
 s.governance={leaderId:'newcomer'};
 assert.throws(()=>prepareDomainAction(s,mandate('newcomer','PROCUREMENT',s.simMinute+30)),{code:'FOUNDER_REQUIRED'});
 assert.throws(()=>prepareDomainAction(s,mandate('world','PROCUREMENT',s.simMinute+30)),{code:'FOUNDER_REQUIRED'});
 assert.deepEqual(s.founderAuthority.founderIds,ids);
});
test('direct, replay and world paths enforce scope, expiry, and revocation; local work remains unguarded',()=>{
 const s=initialDomainState(optedSeed()),id=s.founderAuthority.founderIds[0],now=s.simMinute;
 const cases=['HOUSEHOLD_ORDER','COTTAGE_ORDER','TOOL_ORDER','TOOL_COMMUNITY_ORDER','FURNISH_ORDER','WATER_CATCHMENT_ORDER'];
 for(const type of cases)assert.throws(()=>assertFounderAction(s,type,id),{code:'FOUNDER_MANDATE_REQUIRED'});
 assert.throws(()=>prepareDomainAction(s,mandate(id,'PROCUREMENT',now+4321)),{code:'FOUNDER_MANDATE_INVALID'});
 const event=prepareDomainAction(s,mandate(id,'PROCUREMENT',now+10));
 applyFounderMandate(s,id,event.payload);
 for(const type of cases)assert.doesNotThrow(()=>assertFounderAction(s,type,id));
 assert.throws(()=>assertFounderAction(s,'LIVELIHOOD_ACCEPT',id),{code:'FOUNDER_MANDATE_REQUIRED'});
 for(const type of ['CONSTRUCTION_REGISTER','CONSTRUCTION_ORDER','MAP_EXPAND','HIRE_OFFICE_NPC','ECONOMY_INVEST_CAPITAL'])assert.throws(()=>assertFounderAction(s,type,'world'),{code:'FOUNDER_APPROVAL_REQUIRED'});
 for(const type of ['MARKET_BUY','MARKET_ACCEPT_EMPLOYMENT','GARDEN_ASSIGN','CONSTRUCTION_VOLUNTEER','HOUSEHOLD_DELIVER','LIVELIHOOD_OBSERVE_V2'])assert.doesNotThrow(()=>assertFounderAction(s,type,'newcomer'));
 assert.throws(()=>assertFounderEvent(s,'HouseholdOrderedV1','newcomer',{}),{code:'FOUNDER_REQUIRED'});
 assert.throws(()=>assertFounderEvent(s,'ConstructionMaterialsOrderedV1',null,{}),{code:'FOUNDER_APPROVAL_REQUIRED'});
 assert.throws(()=>assertFounderEvent(s,'ToolMaintenanceV1',null,{action:{type:'TOOL_ORDER',actorId:'world'}}),{code:'FOUNDER_REQUIRED'});
 s.simMinute=now+10;assert.equal(founderHasMandate(s,id,'PROCUREMENT'),false);
 applyFounderMandate(s,id,{scope:'PROCUREMENT',expiresAt:null});assert.deepEqual(s.founderAuthority.mandates,{});
});
test('forged legacy authorization event is rejected by the real reducer on opted-in world',()=>{
 const s=initialDomainState(optedSeed());s.version=1;
 const e={schemaVersion:2,rulesetVersion:2,worldId:s.worldId,seq:2,eventId:`${s.worldId}:2`,simMinute:s.simMinute,actorId:s.founderAuthority.founderIds[0],affectedIds:[],authorizationRef:null,causationId:'forged',recordedAt:new Date(0).toISOString(),type:'HouseholdOrderedV1',visibility:'INTERNAL',payload:{}};
 assert.throws(()=>applyDomainEvent(s,e),{code:'FOUNDER_MANDATE_REQUIRED'});
});
test('real SQLite: consent, order reservation, revoke, cancel, idempotency and cold reopen',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-founder-authority-'));const db=join(dir,'world.sqlite'),seed=optedSeed();let core=createLivingCore({databaseFile:db});
 try{
  let w=core.createWorld(seed);setup(w);const ids=w.founderAuthorityState().founderIds,id=ids[0],other=ids[1],now=w.frame().simMinute??seed.simMinute;
  const submit=(who,action,key)=>w.npc(who).submit({action,idempotencyKey:key,expectedVersion:w.frame().worldVersion});
  const order={type:'HOUSEHOLD_ORDER',actorId:id,food:'bread',quantity:12};
  assert.throws(()=>submit(id,order,'founder-denied-1'),{code:'FOUNDER_MANDATE_REQUIRED'});
  assert.throws(()=>submit(other,mandate(id,'PROCUREMENT',now+60),'founder-spoof-1'),{code:'POLICY_DENIED'});
  submit(id,mandate(id,'PROCUREMENT',now+60),'founder-mandate-1');
  const receipt=submit(id,order,'founder-order-1');
  const pending=w.householdState().pending;assert.equal(pending.quantity,12);assert.equal(w.householdState().reservedCents,2700);
  assert.equal(submit(id,order,'founder-order-1').duplicate,true);assert.equal(w.householdState().reservedCents,2700);
  submit(id,mandate(id,'PROCUREMENT',null),'founder-revoke-1');
  assert.throws(()=>submit(id,order,'founder-denied-2'),{code:'FOUNDER_MANDATE_REQUIRED'});
  w.householdControl({idempotencyKey:'household-control-cancel-founder',expectedVersion:w.frame().worldVersion,action:{type:'HOUSEHOLD_CANCEL'}});
  assert.equal(w.householdState().balanceCents,60000);assert.equal(w.householdState().reservedCents,0);
  const verification=w.verify(),authority=w.founderAuthorityState();authority.founderIds.push('fake');assert.equal(w.founderAuthorityState().founderIds.length,6);
  core.close();core=createLivingCore({databaseFile:db});w=core.createWorld(seed);
  assert.deepEqual(w.verify(),verification);assert.deepEqual(w.founderAuthorityState(),{ruleVersion:1,founderIds:ids,mandates:{}});
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
test('legacy journal still uses original state schema and can reopen',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-founder-legacy-'));const db=join(dir,'world.sqlite'),seed=legacySeed();let core=createLivingCore({databaseFile:db});
 try{
  let w=core.createWorld(seed);setup(w);assert.equal(w.founderAuthorityState(),null);
  const id=seed.people[0].id;w.npc(id).submit({idempotencyKey:'legacy-order-1',expectedVersion:w.frame().worldVersion,action:{type:'HOUSEHOLD_ORDER',actorId:id,food:'bread',quantity:12}});
  const verified=w.verify();core.close();core=createLivingCore({databaseFile:db});w=core.createWorld(seed);assert.deepEqual(w.verify(),verified);assert.equal(w.founderAuthorityState(),null);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
test('an already authorized import survives revocation and delivers exactly once after actual elapsed time',()=>{
 const seed=optedSeed(),core=createLivingCore();
 try{
  const w=core.createWorld(seed);setup(w);
  const id=w.founderAuthorityState().founderIds[0],now=w.frame().simMinute;
  const submit=(action,key)=>w.npc(id).submit({action,idempotencyKey:key,expectedVersion:w.frame().worldVersion});
  submit(mandate(id,'PROCUREMENT',now+20),'founder-delivery-mandate');
  const before=w.lifeState().supply.remaining.bread;
  submit({type:'HOUSEHOLD_ORDER',actorId:id,food:'bread',quantity:12},'founder-delivery-order');
  submit(mandate(id,'PROCUREMENT',null),'founder-delivery-revoke');
  const delivery=()=>w.householdControl({idempotencyKey:'household-control-founder-delivery',expectedVersion:w.frame().worldVersion,action:{type:'HOUSEHOLD_DELIVER'}});
  assert.throws(delivery,{code:'HOUSEHOLD_DELIVERY_NOT_DUE'});
  w.advance({idempotencyKey:'founder-delivery-advance',minutes:90,expectedVersion:w.frame().worldVersion},{includeSnapshot:false});
  delivery();assert.equal(w.householdState().spentCents,2700);assert.equal(w.householdState().reservedCents,0);
  assert.equal(w.lifeState().supply.remaining.bread,before+12);
  assert.equal(delivery().duplicate,true);assert.equal(w.lifeState().supply.remaining.bread,before+12);
  assert.ok(w.verify().stateHash);
 }finally{core.close();}
});
