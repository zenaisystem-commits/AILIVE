import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';
import {yardShedProposalId,yardShedProposalSummary} from '../dist/core/domain-construction.js';
import {dispatchConstruction} from './construction-policy.mjs';
import {createConstructionPort} from './operational-world-ports.mjs';

for(const [version,personalitySeed,expectOrder] of [[1,41,true],[2,41,true],[2,17,false]])test(`V${version} seed ${personalitySeed}: ${expectOrder?"autonomous approvals and paid delivery":"insufficient willing founders leaves order pending"}`,{timeout:120000},()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-auto-build-')),databaseFile=join(dir,'world.sqlite');
 const seed={...makeHouseSeed(personalitySeed,'everyday',4,3,'P06'),founderAuthorityVersion:version};
 seed.localSpace.autonomy.intervalMinutes=1440;
 let core=createLivingCore({databaseFile}),w=core.createWorld(seed),seq=0;
 const req=prefix=>({idempotencyKey:`${prefix}-auto-build-${++seq}`,expectedVersion:w.frame().worldVersion});
 const npc=(actorId,action,c=req('npc'))=>w.npc(actorId).submit({...c,action:{...action,actorId}});
 const advance=minutes=>w.advance({...req('advance'),minutes},{includeSnapshot:false});
 const voteAll=proposalId=>{for(const {id} of w.frame().residents)npc(id,{type:'COMMUNITY_VOTE',proposalId,vote:'YES'});};
 try{
  w.openProperty(req('property-open'));
  let quote;
  for(let attempt=1;attempt<=5&&!quote;attempt++){
   const c=req('trade-propose'),inv=describeTradeInvitation({...c,actorId:'lea',category:'building',attempt},w);
   npc('lea',inv.action,c);voteAll(inv.proposalId);npc('lea',{type:'COMMUNITY_SEARCH_SUPPLIER',proposalId:inv.proposalId});advance(45);
   w.respondSupplier({idempotencyKey:`supplier-reply-${inv.proposalId}`,expectedVersion:w.frame().worldVersion,proposalId:inv.proposalId});
   if(w.communityConsentState().supplierResponses[inv.proposalId]?.outcome==='QUOTED')quote=inv.proposalId;
  }
  assert.ok(quote);w.openLife(req('life-open'));w.openCare(req('house-care'));w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});
  const proposalId=yardShedProposalId(quote);
  npc('lea',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary:yardShedProposalSummary(quote)});
  const port=createConstructionPort(w);
  assert.equal(dispatchConstruction(port),null);assert.deepEqual(w.founderAuthorityState().mandates,{});
  voteAll(proposalId);
  const signers=new Set();let registered=false;
  for(let i=0;i<12;i++){
   dispatchConstruction(port);
   const p=w.constructionState()?.project;
   if(p?.status==='APPROVED'){
    registered=true;
    for(const a of w.founderAuthorityState().approvals??[])if(a.commitment.type==='CONSTRUCTION_ORDER')signers.add(a.actorId);
   }
   if(p?.status==='ORDERED')break;
  }
  if(!expectOrder){
   assert.ok(registered);assert.equal(w.constructionState()?.project?.status,'APPROVED');assert.equal(signers.size,1);
   assert.equal(w.householdState().projectReservedCents??0,0);assert.ok(w.verify().stateHash);return;
  }
  assert.ok(registered,JSON.stringify({authority:w.founderAuthorityState(),finance:w.housingBuildFinance(),residents:w.frame().residents.map(a=>({id:a.id,activity:a.activity,goal:a.localGoal,block:w.constructionWorkerBlock(a.id),traits:w.npc(a.id).personality().traits})),care:!!w.careState(),life:!!w.lifeState()}));assert.equal(w.constructionState()?.project?.status,'ORDERED',JSON.stringify({authority:w.founderAuthorityState(),residents:w.frame().residents.map(a=>({id:a.id,block:w.constructionWorkerBlock(a.id),needs:w.careState().needs[a.id],traits:w.npc(a.id).personality().traits,hunger:w.lifeState().hunger[a.id]}))}));
  assert.equal(signers.size,version);assert.equal(w.householdState().projectReservedCents,14400);
  assert.equal(w.founderAuthorityState().approvals,undefined);
  advance(w.constructionState().project.deliverAt-w.frame().simMinute);dispatchConstruction(port);
  assert.equal(w.constructionState().materialStock.planks,12);assert.equal(w.householdState().projectSpentCents,14400);
  const before=w.verify();core.close();core=createLivingCore({databaseFile});w=core.createWorld(seed);assert.deepEqual(w.verify(),before);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
