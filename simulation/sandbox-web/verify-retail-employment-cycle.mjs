import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {GROCERY_BLUEPRINT_ID,blueprintById,buildingMarketSite} from '../dist/core/construction-catalog.js';
import {describeConstructionProposal,listConstructionChoices,layoutWithConstruction} from './construction-policy.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';
import {houseLayout} from './layout-registry.mjs';
import {retailEmploymentSummary} from '../dist/core/local-market-state.js';
import {previewApproach} from './route-preview.mjs';

// Controlled consent and volunteer decisions, real canonical construction and work.
test('retail employment: actual construction, stock, consent, route, payroll and SQLite replay',{timeout:360000},async()=>{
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
  const site=buildingMarketSite(b),builtLayout=layoutWithConstruction(layout,[b]);
  const directAdvance=minutes=>w.advance({idempotencyKey:`employment-clock-${++sequence}`,expectedVersion:w.frame().worldVersion,minutes},{includeSnapshot:false});
  const move= (actorId,target)=>{
   for(let i=0;i<100;i++){
    const frame=w.frame(),actor=frame.residents.find(r=>r.id===actorId);
    if(actor.localTile?.x===target.x&&actor.localTile?.y===target.y&&!actor.localGoal)return;
    if(actor.localGoal){directAdvance(1);continue;}
    const route=previewApproach({snapshot:frame,layout:builtLayout,personId:actorId,target});
    assert.ok(route?.action,`No route for ${actorId} to ${JSON.stringify(target)} at ${JSON.stringify(actor)}`);
    submit({actorId,...route.action});directAdvance(1);
   }
   assert.fail(`Unable to reach ${JSON.stringify(target)}: ${actorId}`);
  };
  console.error('EMPLOYMENT build state',JSON.stringify({minute:w.frame().simMinute,life:w.lifeState().fridge.stock,remaining:w.lifeState().supply.remaining,task:w.lifeState().supply.task,actors:w.frame().residents.map(r=>({id:r.id,tile:r.localTile,goal:r.localGoal,block:w.constructionWorkerBlock(r.id)}))}));
  // Let the existing real supply dispatch deliver stock. No test writes stock.
  for(let i=0;i<800&&!(w.localMarketState().stalls[b.id].stock.bread+w.localMarketState().stalls[b.id].stock.apple);i++){
   if(i%100===0)console.error('EMPLOYMENT stocking',i,w.frame().simMinute,JSON.stringify(w.lifeState().fridge.stock),JSON.stringify(w.lifeState().supply.remaining));
   app.advance(1);
  }
  assert.ok(w.localMarketState().stalls[b.id].stock.bread+w.localMarketState().stalls[b.id].stock.apple,'No actual stock delivered');
  // Find an available worker, with enough time to reach the actual workplace.
  let candidate=null;
  for(let i=0;i<180&&!candidate;i++){
   const f=w.frame();
   if(!w.localMarketState().stalls[b.id].shift)candidate=f.residents.filter(r=>r.localTile&&!r.localGoal&&!r.transit&&r.activity==='WAIT'&&!w.constructionWorkerBlock(r.id)&&!w.workshopWorkerOnDuty(r.id))
    .map(r=>({id:r.id,route:previewApproach({snapshot:f,layout:builtLayout,personId:r.id,target:site.seller})})).filter(r=>r.route&&r.route.steps<45).sort((a,b)=>a.route.steps-b.route.steps)[0];
   if(!candidate)app.advance(1);
  }
  assert.ok(candidate,'No available worker for funded contract');
  const actorId=candidate.id,day=Math.floor(w.frame().simMinute/1440),proposalId='retail-employment-integration';
  submit({type:'COMMUNITY_PROPOSE',actorId,proposalId,areaId:'courtyard-commons',summary:retailEmploymentSummary(b.id,day)});
  assert.equal(w.retailEmploymentOffers().length,0);approve(proposalId);assert.equal(w.retailEmploymentOffers()[0].status,'READY');
  const beforeFunds=w.householdState().balanceCents;
  const previousWage=w.localMarketState().wallets[actorId]?.wageCents??0;
  submit({type:'MARKET_ACCEPT_EMPLOYMENT',actorId,stallId:b.id,proposalId});assert.equal(w.householdState().balanceCents,beforeFunds-1350);
  move(actorId,site.seller);assert.equal(w.localMarketState().stalls[b.id].employment.paidMinutes,0);
  submit({type:'MARKET_START_SHIFT',actorId,stallId:b.id});
  for(let i=0;i<3;i++)directAdvance(1);
  const active=w.localMarketState().stalls[b.id].employment;
  assert.equal(active.paidMinutes,3);assert.equal(w.localMarketState().wallets[actorId].wageCents,previousWage+45);
  const activeProof=w.verify();console.error('EMPLOYMENT active',JSON.stringify({actorId,active,proof:activeProof}));
  // Strict SQLite replay with an active, reserved contract, before settlement.
  await app.stop();app=createSandboxServer(config);const rw=app.world;
  assert.deepEqual(rw.verify(),activeProof);assert.deepEqual(rw.localMarketState().stalls[b.id].employment,active);
  rw.npc(actorId).submit({idempotencyKey:'retail-employment-integration-end',expectedVersion:rw.frame().worldVersion,action:{type:'MARKET_END_SHIFT',actorId,stallId:b.id}});
  assert.equal(rw.householdState().balanceCents,beforeFunds-45);assert.equal(rw.localMarketState().stalls[b.id].employment.reservedCents,0);
  assert.equal(rw.localMarketState().wallets[actorId].wageCents,previousWage+45);
  const final=rw.verify();await app.stop();app=createSandboxServer(config);assert.deepEqual(app.world.verify(),final);
  console.error('EMPLOYMENT proof',JSON.stringify({actorId,paidMinutes:3,wageCents:45,refundedCents:1305,final}));
 }finally{await app.stop();rmSync(root,{recursive:true,force:true});}
});
