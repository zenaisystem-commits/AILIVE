import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {describeTradeInvitation,projectSettlementDevelopment} from './settlement-development.mjs';

function submit(world,id,action,key){return world.npc(id).submit({expectedVersion:world.frame().worldVersion,
 idempotencyKey:`community-archive-${key}-unique`,action:{...action,actorId:id}});}

test('real SQLite world archives rejected proposals, protects IDs, preserves trade attempts after reopen', {timeout:60_000},()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-community-history-'));const databaseFile=join(dir,'world.sqlite');
 let core;
 try{
  core=createLivingCore({databaseFile});const world=core.createWorld(makeHouseSeed(17,'everyday',4,3,'P07'));
  const trade=describeTradeInvitation({actorId:'mia',expectedVersion:world.frame().worldVersion,
   idempotencyKey:'trade-propose-archive-first-2026',category:'food',attempt:1},world);
  submit(world,'mia',trade.action,'trade-1');
  submit(world,'lea',{type:'COMMUNITY_VOTE',proposalId:trade.proposalId,vote:'NO'},'trade-reject');
  for(let i=1;i<40;i++){
   const proposalId=`zzcommunity-rejected-${String(i).padStart(5,'0')}`;
   submit(world,'mia',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary:`Abgelehnter Vorschlag Nummer ${i}`},`proposal-${i}`);
   submit(world,'lea',{type:'COMMUNITY_VOTE',proposalId,vote:'NO'},`reject-${i}`);
   if(i===23||i===39)world.communityControl({expectedVersion:world.frame().worldVersion,
    idempotencyKey:`community-control-archive-${i}-verified`,action:{type:'COMMUNITY_ARCHIVE'}});
  }
  const consent=world.communityConsentState();
  assert.equal(consent.archived.count,32);
  assert.equal(Object.keys(consent.proposals).length,8);
  assert.ok(consent.archived.ids.includes(trade.proposalId));
  assert.equal(consent.archived.lastTrade.food.attempt,1);
  assert.throws(()=>submit(world,'mia',trade.action,'reuse-trade-id'),e=>e.code==='COMMUNITY_PROPOSAL_EXISTS_OR_LIMIT');
  const next=describeTradeInvitation({actorId:'mia',expectedVersion:world.frame().worldVersion,
   idempotencyKey:'trade-propose-archive-second-2026',category:'food',attempt:2},world);
  assert.equal(next.action.summary,'Haendlerkontakt|v1|food|2');
  const projected=projectSettlementDevelopment(world);
  assert.equal(projected.traders.find(t=>t.category==='food').nextAttempt,2);
  const proof=world.verify();core.close();core=null;
  core=createLivingCore({databaseFile});const restarted=core.world('ai-living-world-main',{domainContractVersion:2});
  assert.deepEqual(restarted.verify(),proof);
  assert.equal(restarted.communityConsentState().archived.count,32);
 }finally{if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});

test('trusted community compaction cannot remove pending or approved proposals',()=>{
 const core=createLivingCore({databaseFile:':memory:'});
 try{
  const world=core.createWorld(makeHouseSeed(17,'everyday',4,3,'P07'));
  for(let i=0;i<24;i++)submit(world,'mia',{type:'COMMUNITY_PROPOSE',proposalId:`community-pending-${String(i).padStart(5,'0')}`,
   areaId:'courtyard-commons',summary:`Offene Gemeinschaftsvorlage ${i}`},`pending-${i}`);
  const before=world.verify();
  assert.throws(()=>world.communityControl({expectedVersion:world.frame().worldVersion,
   idempotencyKey:'community-control-pending-denied-2026',action:{type:'COMMUNITY_ARCHIVE'}}),e=>e.code==='COMMUNITY_ARCHIVE_NOT_READY');
  assert.deepEqual(world.verify(),before);
 }finally{core.close();}
});


test('a rejected generic proposal with a forged trade summary cannot advance the trader attempt',()=>{
 const core=createLivingCore({databaseFile:':memory:'});
 try{
  const world=core.createWorld(makeHouseSeed(17,'everyday',4,3,'P07'));
  const fakeId='aaforged-trade-category-history';
  submit(world,'mia',{type:'COMMUNITY_PROPOSE',proposalId:fakeId,
   areaId:'courtyard-commons',summary:'Haendlerkontakt|v1|food|16'},'forged-trade');
  submit(world,'lea',{type:'COMMUNITY_VOTE',proposalId:fakeId,vote:'NO'},'forged-reject');
  for(let i=0;i<23;i++){
   const proposalId=`zzrejected-generic-${String(i).padStart(4,'0')}`;
   submit(world,'mia',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',
    summary:`Rejection ${i}`},`generic-${i}`);
   submit(world,'lea',{type:'COMMUNITY_VOTE',proposalId,vote:'NO'},`generic-rejected-${i}`);
  }
  world.communityControl({expectedVersion:world.frame().worldVersion,
   idempotencyKey:'community-control-fake-trade-archive-2026',action:{type:'COMMUNITY_ARCHIVE'}});
  assert.ok(world.communityConsentState().archived.ids.includes(fakeId));
  const candidate=describeTradeInvitation({actorId:'mia',expectedVersion:world.frame().worldVersion,
   idempotencyKey:'trade-propose-archive-after-forged-2026',category:'food',attempt:1},world);
  assert.equal(candidate.action.summary,'Haendlerkontakt|v1|food|1');
  assert.equal(projectSettlementDevelopment(world).traders.find(t=>t.category==='food').nextAttempt,1);
 }finally{core.close();}
});
