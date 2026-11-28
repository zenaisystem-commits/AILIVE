import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {GROCERY_BLUEPRINT_ID,blueprintById} from '../dist/core/construction-catalog.js';
import {describeConstructionProposal,listConstructionChoices} from './construction-policy.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';
import {houseLayout} from './layout-registry.mjs';
import {projectSettlementOperations} from './settlement-operations.mjs';

// Controlled consent and volunteer decisions, real canonical construction and work.
test('grocery: paid materials, actual work, stockless opening, operational view and cold restart',{timeout:240000},async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-grocery-'));const config={databaseFile:join(root,'world.sqlite'),port:0,layoutRevision:'P07',autoTickMs:0,autoDevelopment:false,enableNeedDecisions:true};
 const layout=houseLayout('P07').HOUSE_LAYOUT;const recipe=blueprintById(GROCERY_BLUEPRINT_ID);
 let app=createSandboxServer(config),sequence=0;
 try{
  const w=app.world;
  const cmd=prefix=>({idempotencyKey:`${prefix}-grocery-${++sequence}`,expectedVersion:w.frame().worldVersion});
  const submit=(action,c=cmd('grocery-action'))=>w.npc(action.actorId).submit({...c,action});
  const approve=proposalId=>{for(const r of w.frame().residents)submit({type:'COMMUNITY_VOTE',actorId:r.id,proposalId,vote:'YES'});};
  let quote=null;
  for(let attempt=1;attempt<=5&&!quote;attempt++){
   const c=cmd('trade-propose'),invitation=describeTradeInvitation({...c,actorId:'lea',category:'building',attempt},w);
   submit(invitation.action,c);approve(invitation.proposalId);
   submit({type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'lea',proposalId:invitation.proposalId});app.advance(45);
   if(w.communityConsentState().supplierResponses[invitation.proposalId]?.outcome==='QUOTED')quote=invitation.proposalId;
  }
  assert.ok(quote);const c=cmd('construction-propose');
  const build=describeConstructionProposal({...c,actorId:'lea',supplierProposalId:quote,blueprintId:recipe.id,parcelId:'osthof'},w,layout);
  submit(build.action,c);assert.equal(w.constructionState(),null);approve(build.proposalId);app.advance(2);
  let p=w.constructionState().project;assert.equal(p.status,'ORDERED');assert.equal(p.costCents,21600);
  assert.equal(w.householdState().projectReservedCents,21600);
  app.advance(p.deliverAt-w.frame().simMinute);assert.equal(w.constructionState().materialStock.planks,18);
  for(let elapsed=0;elapsed<1500;elapsed++){
   p=w.constructionState().project;
   if(p.status==='COMPLETED')break;
   if(elapsed%100===0)console.error('GROCERY progress',elapsed,p.status,p.workMinutes);
   if(!p.workerId&&['MATERIALS_READY','PAUSED'].includes(p.status)){
    const volunteer=listConstructionChoices(w,layout).filter(x=>x.kind==='CONSTRUCTION_VOLUNTEER').sort((a,b)=>a.steps-b.steps)[0];
    if(volunteer)submit({type:'CONSTRUCTION_VOLUNTEER',actorId:volunteer.personId,projectId:p.id},cmd('construction-volunteer'));
   }
   app.advance(1);
  }
  p=w.constructionState().project;assert.equal(p.status,'COMPLETED',JSON.stringify(p));assert.equal(p.workMinutes,240);
  assert.equal(w.constructionState().materialStock.planks,0);assert.equal(w.householdState().projectSpentCents,21600);
  const [b]=Object.values(w.constructionState().structures);assert.equal(b.blueprintId,recipe.id);
  assert.deepEqual(w.localMarketState().stalls[b.id].stock,{bread:0,apple:0});
  assert.ok(w.propertyState().storages[b.storage.id]);
  const before=projectSettlementOperations(w);assert.equal(before.facilities[0].services.find(x=>x.kind==='FOOD_RETAIL').capacityPerFood,16);
  const verified=w.verify();console.error('GROCERY completed',w.frame().simMinute,JSON.stringify({structure:b.id,workMinutes:p.workMinutes,version:w.frame().worldVersion,hash:verified.stateHash}));
  await app.stop();app=createSandboxServer(config);
  assert.deepEqual(app.world.verify(),verified);assert.deepEqual(projectSettlementOperations(app.world),before);
 }finally{await app.stop();rmSync(root,{recursive:true,force:true});}
});
