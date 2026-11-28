import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {dispatchConstruction} from './construction-policy.mjs';
import {applyDomainEvent} from '../dist/core/domain-v2.js';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';
import {yardShedProposalId,yardShedProposalSummary} from '../dist/core/domain-construction.js';
import {assertFounderAction,prepareFounderApproval} from '../dist/core/domain-founder-authority.js';
import {initialDomainState} from '../dist/core/domain-v2.js';
const seed=(version=1)=>({...makeHouseSeed(17,'everyday',4,3,'P06'),founderAuthorityVersion:version});
for(const version of [1,2])test(`canonical construction approval V${version}: consent, expiry, cost cap, revoke, one-time order, strict cold reopen and real delivery`, {timeout:120000},()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-construction-approval-')),databaseFile=join(dir,'world.sqlite');
 let core=createLivingCore({databaseFile}),w=core.createWorld(seed(version)),seq=0;
 const cmd=(prefix='founder-action')=>({idempotencyKey:`${prefix}-approval-test-${++seq}`,expectedVersion:w.frame().worldVersion});
 const npc=(actorId,action,c=cmd())=>w.npc(actorId).submit({...c,action:{...action,actorId}});
 const now=()=>w.frame().simMinute;
 const advance=minutes=>w.advance({...cmd('advance'),minutes},{includeSnapshot:false});
 const control=(action,c=cmd('construction-control'))=>w.constructionControl({...c,action});
 const mandate=(expiresAt)=>npc('lea',{type:'FOUNDER_MANDATE_SET',scope:'PROCUREMENT',expiresAt});
 const approve=(commitment,maxCostCents=14400,expiresAt=now()+30)=>npc('lea',{type:'FOUNDER_CONSTRUCTION_APPROVE',commitment,maxCostCents,expiresAt});
 const voteAll=proposalId=>{for(const {id} of w.frame().residents)npc(id,{type:'COMMUNITY_VOTE',proposalId,vote:'YES'});};
 try{
  w.openLife({idempotencyKey:'life-open-initialize',expectedVersion:w.frame().worldVersion});
  w.openProperty({idempotencyKey:'property-open-initialize',expectedVersion:w.frame().worldVersion});
  w.householdControl({idempotencyKey:'household-control-open-initialize',expectedVersion:w.frame().worldVersion,action:{type:'HOUSEHOLD_OPEN'}});
  let quote;
  for(let attempt=1;attempt<=5&&!quote;attempt++){
   const c=cmd('trade-propose'),inv=describeTradeInvitation({...c,actorId:'lea',category:'building',attempt},w);
   npc('lea',inv.action,c);voteAll(inv.proposalId);
   npc('lea',{type:'COMMUNITY_SEARCH_SUPPLIER',proposalId:inv.proposalId});advance(45);
   w.respondSupplier({idempotencyKey:`supplier-reply-${inv.proposalId}`,expectedVersion:w.frame().worldVersion,proposalId:inv.proposalId});
   if(w.communityConsentState().supplierResponses[inv.proposalId]?.outcome==='QUOTED')quote=inv.proposalId;
  }
  assert.ok(quote);
  const proposalId=yardShedProposalId(quote),register={type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId};
  npc('lea',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary:yardShedProposalSummary(quote)});
  assert.throws(()=>approve(register),{code:'FOUNDER_MANDATE_REQUIRED'});mandate(now()+120);
  assert.throws(()=>approve(register),{code:'CONSTRUCTION_CONSENT_REQUIRED'});voteAll(proposalId);
  assert.throws(()=>control(register),{code:'FOUNDER_APPROVAL_REQUIRED'});
  assert.throws(()=>approve(register,14399),{code:'FOUNDER_APPROVAL_COST_LIMIT'});
  approve(register,14400,now()+1);advance(1);
  assert.throws(()=>control(register),{code:'FOUNDER_APPROVAL_REQUIRED'});
  approve(register);
  assert.throws(()=>approve(register),{code:'FOUNDER_APPROVAL_EXISTS'});
  assert.throws(()=>npc('tim',{type:'FOUNDER_CONSTRUCTION_REVOKE',commitment:register}),{code:'FOUNDER_APPROVAL_INVALID'});
  npc('lea',{type:'FOUNDER_CONSTRUCTION_REVOKE',commitment:register});
  assert.throws(()=>control(register),{code:'FOUNDER_APPROVAL_REQUIRED'});approve(register);
  mandate(null);control(register);assert.equal(w.founderAuthorityState().approvals,undefined);
  const project=w.constructionState().project,order={type:'CONSTRUCTION_ORDER',actorId:'world',projectId:project.id};
  assert.equal(project.status,'APPROVED');assert.equal(w.householdState().projectReservedCents??0,0);
  assert.throws(()=>control(order),{code:'FOUNDER_APPROVAL_REQUIRED'});
  assert.equal(dispatchConstruction(w),null,'normal host tick waits rather than crashing');
  mandate(now()+30);approve(order);mandate(null);
  if(version===1)assert.throws(()=>core.upgradeFounderApprovalPolicy(seed(version).worldId),{code:'FOUNDER_APPROVAL_UPGRADE_PENDING'});
  if(version===2){
   const second=(expiresAt=now()+20)=>npc('tim',{type:'FOUNDER_CONSTRUCTION_APPROVE',commitment:order,maxCostCents:14400,expiresAt});
   assert.throws(()=>control(order),{code:'FOUNDER_APPROVAL_REQUIRED'});
   assert.throws(()=>second(),{code:'FOUNDER_MANDATE_REQUIRED'});
   npc('tim',{type:'FOUNDER_MANDATE_SET',scope:'PROCUREMENT',expiresAt:now()+30});
   second(now()+1);assert.throws(()=>second(),{code:'FOUNDER_APPROVAL_EXISTS'});
   advance(1);assert.throws(()=>control(order),{code:'FOUNDER_APPROVAL_REQUIRED'});
   second();npc('tim',{type:'FOUNDER_CONSTRUCTION_REVOKE',commitment:order});
   assert.equal(w.founderAuthorityState().approvals.length,1);
   assert.throws(()=>control(order),{code:'FOUNDER_APPROVAL_REQUIRED'});
   second();npc('tim',{type:'FOUNDER_MANDATE_SET',scope:'PROCUREMENT',expiresAt:null});
  }
  // Inspect a detached copy only; never edit the canonical database.
  const reader=new DatabaseSync(databaseFile,{readOnly:true});
  let detached;try{detached=JSON.parse(reader.prepare('SELECT state_json FROM worlds').get().state_json);}finally{reader.close();}
  if(version===2){const mixed=structuredClone(detached);mixed.founderAuthority.approvals[1].terms+='tampered';assert.throws(()=>assertFounderAction(mixed,order.type,'world',order),{code:'FOUNDER_APPROVAL_REQUIRED'});}
  const stale=structuredClone(detached);for(const r of stale.founderAuthority.approvals)r.terms+='tampered';
  assert.throws(()=>assertFounderAction(stale,order.type,'world',order),{code:'FOUNDER_APPROVAL_STALE'});
  const forged={schemaVersion:2,rulesetVersion:2,worldId:detached.worldId,seq:detached.version+1,eventId:`${detached.worldId}:${detached.version+1}`,simMinute:detached.simMinute,actorId:null,affectedIds:[],authorizationRef:null,causationId:'construction-control-forged',recordedAt:new Date(0).toISOString(),type:'ConstructionMaterialsOrderedV1',visibility:'PUBLIC',payload:{projectId:project.id,orderedAt:detached.simMinute,deliverAt:detached.simMinute+1,amountCents:1,quantity:12}};
  assert.throws(()=>applyDomainEvent(detached,forged),{code:'INVALID_EVENT'});
  assert.equal(detached.founderAuthority.approvals.length,version);
  const prior=w.verify();core.close();core=createLivingCore({databaseFile});w=core.createWorld(seed(version));
  assert.deepEqual(w.verify(),prior);assert.equal(w.founderAuthorityState().approvals.length,version);
  const c=cmd('construction-control');control(order,c);assert.equal(control(order,c).duplicate,true);
  assert.equal(w.founderAuthorityState().approvals,undefined);assert.equal(w.householdState().projectReservedCents,14400);
  assert.throws(()=>control(order),{code:'FOUNDER_APPROVAL_REQUIRED'});
  advance(w.constructionState().project.deliverAt-now());
  control({type:'CONSTRUCTION_DELIVER',actorId:'world',projectId:project.id});
  assert.equal(w.constructionState().materialStock.planks,12);assert.equal(w.householdState().projectSpentCents,14400);
  assert.equal(w.householdState().projectReservedCents,0);const final=w.verify();
  core.close();core=createLivingCore({databaseFile});w=core.createWorld(seed(version));assert.deepEqual(w.verify(),final);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
test('unsupported world commitments remain closed and nonfounders cannot issue construction approval',()=>{
 const s=initialDomainState(seed());s.people.newcomer={id:'newcomer',kind:'NPC',name:'New',contextId:'home'};
 const commitment={type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId:'build-000000000000000000000000'};
 assert.throws(()=>prepareFounderApproval(s,{type:'FOUNDER_CONSTRUCTION_APPROVE',actorId:'newcomer',commitment,maxCostCents:14400,expiresAt:s.simMinute+10}),{code:'FOUNDER_REQUIRED'});
 for(const type of ['MAP_EXPAND','HIRE_OFFICE_NPC','ECONOMY_INVEST_CAPITAL'])assert.throws(()=>assertFounderAction(s,type,'world',{type,actorId:'world'}),{code:'FOUNDER_APPROVAL_REQUIRED'});
});
