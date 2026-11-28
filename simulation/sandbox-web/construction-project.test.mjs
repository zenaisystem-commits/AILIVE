import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {constructionVisual,buildingWorker} from '../../render/world-fx.mjs';
import {listConstructionChoices} from './construction-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {previewRoute} from './route-preview.mjs';
import {projectWorkCapabilities} from './work-capabilities.mjs';
import {YARD_SHED_BLUEPRINT_V1,yardShedProposalId} from '../dist/core/domain-construction.js';

const TOKEN='p2d-first-construction-project-token-123456';
async function api(port,path,body){
 const r=await fetch(`http://127.0.0.1:${port}${path}`,{headers:{Authorization:`Bearer ${TOKEN}`,'content-type':'application/json',Connection:'close'},
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json()};
}
async function advance(app,_port,minutes){app.advance(minutes);}
function npcAction(app,actorId,action,idempotencyKey){
 const f=app.world.frame();return app.world.npc(actorId).submit({idempotencyKey,expectedVersion:f.worldVersion,action:{...action,actorId}});
}
async function waitFor(app,port,predicate,maxMinutes=240,stepMinutes=1){
 for(let elapsed=0;elapsed<=maxMinutes;elapsed+=stepMinutes){
  const value=await predicate();if(value)return value;
  if(elapsed<maxMinutes)await advance(app,port,Math.min(stepMinutes,maxMinutes-elapsed));
 }
 return null;
}

test('one approved courtyard tool shed is bought, delivered, built by a resident, used as storage and survives cold reopen',
 {timeout:900000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p2d-construction-')),databaseFile=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,layoutRevision:'P06',autoTickMs:0});
  let port=await app.start();
  const residents=app.world.frame().residents.map(x=>x.id);
  assert.equal(residents.length,6);assert.equal(app.world.propertyState().profileId,'house-at-courtyard-property-v1');
  assert.equal(app.world.constructionState(),null,'no construction ledger or structure is seeded for free');

  // The existing supplier system is used unchanged: a building invitation needs
  // unanimous consent, an eligible resident initiates search, and the supplier
  // returns a real deterministic response only after 45 simulated minutes.
  let quote=null;
  for(let attempt=1;attempt<=3&&!quote;attempt++){
   const proposed=await api(port,'/api/settlement/traders/propose',{actorId:'lea',category:'building',attempt,
    expectedVersion:app.world.frame().worldVersion,idempotencyKey:`trade-propose-p2d-${attempt}-123456`});
   assert.equal(proposed.status,200,JSON.stringify(proposed.data));
   for(let i=0;i<residents.length;i++){
    const vote=await api(port,'/api/settlement/traders/vote',{actorId:residents[i],proposalId:proposed.data.proposalId,vote:'YES',
     expectedVersion:app.world.frame().worldVersion,idempotencyKey:`trade-vote-p2d-${attempt}-${i}-123456`});
    assert.equal(vote.status,200,JSON.stringify(vote.data));
   }
   // Test injects the resident's explicit search decision through the same
   // canonical NPC command. The optional Mind choice filter is not the subject
   // of this construction acceptance test.
   const searchFrame=app.world.frame();
   app.world.npc('lea').submit({idempotencyKey:`trade-search-p2d-${attempt}-123456`,expectedVersion:searchFrame.worldVersion,
    action:{type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'lea',proposalId:proposed.data.proposalId}});
   app.advance(45);
   const response=app.world.communityConsentState().supplierResponses[proposed.data.proposalId];
   if(response?.outcome==='QUOTED')quote={proposalId:proposed.data.proposalId,...response.quote};
  }
  assert.ok(quote,'existing building supplier must return a quote within the first three deterministic attempts');
  assert.equal(quote.item,'planks');assert.equal(quote.unitPriceCents,1200);assert.ok(quote.maximumUnits>=12);

  // A separate, specific build proposal exposes the actual site, recipe and cost.
  const buildProposal=await api(port,'/api/settlement/construction/propose',{actorId:'lea',supplierProposalId:quote.proposalId,
   expectedVersion:app.world.frame().worldVersion,idempotencyKey:'construction-propose-p2d-shed-123456'});
  assert.equal(buildProposal.status,200,JSON.stringify(buildProposal.data));
  const proposalId=yardShedProposalId(quote.proposalId);
  assert.equal(buildProposal.data.proposalId,proposalId);
  const choices=(await api(port,'/api/cognition/choices')).data.choices;
  assert.ok(choices.some(c=>c.kind==='CONSTRUCTION_VOTE'&&c.proposalId===proposalId&&c.vote==='YES'));
  assert.ok(choices.some(c=>c.kind==='CONSTRUCTION_VOTE'&&c.proposalId===proposalId&&c.vote==='NO'));
  for(let i=0;i<residents.length;i++){
   const vote=await api(port,'/api/settlement/construction/vote',{actorId:residents[i],proposalId,vote:'YES',
    expectedVersion:app.world.frame().worldVersion,idempotencyKey:`construction-vote-p2d-${i}-123456`});
   assert.equal(vote.status,200,JSON.stringify(vote.data));
  }
  const layout=houseLayout('P06').HOUSE_LAYOUT;
  app.advance(1); // register approved project
  const accountedCash=()=>{
   const h=app.world.householdState();
   return h.balanceCents+h.reservedCents+h.spentCents-app.world.livelihoodState().earnedCents;
  };
  const beforeOrder=accountedCash();
  app.advance(1); // place the binding order
  let project=app.world.constructionState().project;
  assert.equal(project.status,'ORDERED');assert.equal(project.materials.planks,12);
  assert.equal(project.costCents,14400);assert.equal(accountedCash(),beforeOrder-14400);
  assert.equal(app.world.householdState().projectReservedCents,14400);
  const duplicateOrder=()=>app.world.constructionControl({idempotencyKey:'construction-control-order-duplicate-123456',
   expectedVersion:app.world.frame().worldVersion,action:{type:'CONSTRUCTION_ORDER',actorId:'world',projectId:project.id}});
  assert.throws(duplicateOrder,/CONSTRUCTION_ORDER_UNAVAILABLE/);
  assert.equal(app.world.householdState().projectReservedCents,14400,'a second order must not reserve funds twice');

  app.advance(project.deliverAt-app.world.frame().simMinute);
  project=app.world.constructionState().project;
  assert.equal(project.status,'MATERIALS_READY');assert.equal(app.world.constructionState().materialStock.planks,12);
  assert.equal(app.world.householdState().projectReservedCents,0);
  assert.equal(app.world.householdState().projectSpentCents,14400);
  assert.equal((await api(port,'/api/state')).data.world.localLayout.structures.length,0);

  const offers=()=>listConstructionChoices(app.world,layout).filter(c=>c.kind==='CONSTRUCTION_VOLUNTEER'&&c.projectId===project.id);
  const volunteer=await waitFor(app,port,()=>offers()[0],90);
  assert.ok(volunteer,'a free resident must be able to volunteer without being assigned by the build policy');
  assert.ok((await api(port,'/api/cognition/choices')).data.choices.some(c=>c.id===volunteer.id));
  const accepted=await api(port,'/api/settlement/construction/volunteer',{actorId:volunteer.personId,projectId:project.id,
   expectedVersion:app.world.frame().worldVersion,idempotencyKey:'construction-volunteer-p2d-shed-123456'});
  assert.equal(accepted.status,200,JSON.stringify(accepted.data));
  assert.equal(app.world.constructionState().project.workMinutes,0);

  let firstWorkMinute=null,pausedForNeed=false,resumes=0,lastVisualProgress=0;
  const observedBuildStages=new Set();
  const workFinished=await waitFor(app,port,()=>{
   const p=app.world.constructionState().project;
   const visual=constructionVisual({...p,requiredWorkMinutes:YARD_SHED_BLUEPRINT_V1.workMinutes});
   if(visual){assert.ok(visual.progress>=lastVisualProgress);lastVisualProgress=visual.progress;observedBuildStages.add(visual.stage);}
   if(p.status==='WORKING'){
    const actor=app.world.frame().residents.find(r=>r.id===p.workerId);
    assert.deepEqual(actor.localTile,p.site.workTile);
    assert.equal(actor.localGoal,null);
    assert.equal(buildingWorker(p,actor,false),true);
    firstWorkMinute??=app.world.frame().simMinute;
   }
   if(p.status==='PAUSED'){
    assert.equal(p.workerId,null);
    assert.equal(app.world.frame().residents.some(r=>buildingWorker(p,r,false)),false);
    pausedForNeed||=['FOOD','CARE','REST'].includes(p.pauseReason);
    const replacement=offers().sort((a,b)=>a.steps-b.steps)[0];
    if(replacement)npcAction(app,replacement.personId,{type:'CONSTRUCTION_VOLUNTEER',projectId:p.id},`construction-volunteer-p2d-resume-${++resumes}`);
   }
   return p.status==='COMPLETED'?p:null;
  },1440);
  assert.ok(['materials','foundation','floor','frame','walls','finishing'].every(stage=>observedBuildStages.has(stage)),`Missing visual stages: ${[...observedBuildStages]}`);
  assert.equal(constructionVisual({...workFinished,requiredWorkMinutes:YARD_SHED_BLUEPRINT_V1.workMinutes}),null);
  assert.ok(workFinished,`construction did not finish: ${JSON.stringify(app.world.constructionState()?.project)}`);
  assert.ok(Number.isInteger(firstWorkMinute),'construction began on the real work tile');
  assert.ok(pausedForNeed&&resumes>0,'a need paused construction and a resident volunteered to resume it');
  assert.ok(workFinished.completedAt-firstWorkMinute>180);
  assert.equal(workFinished.workMinutes,YARD_SHED_BLUEPRINT_V1.workMinutes);
  assert.equal(Object.values(workFinished.crew).reduce((a,b)=>a+b,0),180);
  assert.equal(app.world.constructionState().materialStock.planks,0);
  assert.ok(app.world.constructionState().structures['yard-shed-1']);
  const confirmedWork=projectWorkCapabilities(app.world);
  assert.ok(confirmedWork.receipts.some(r=>r.source==='construction'&&r.phase==='COMPLETED'&&
   r.actorId===workFinished.workerId&&r.minute===workFinished.completedAt),
   'generic production contract sees real, completed construction evidence');
  assert.ok(!confirmedWork.orders.some(o=>o.source==='construction'),
   'completed construction cannot remain as a phantom active work order');
  assert.ok(app.world.propertyState().storages['yard-shed-storage']);
  assert.ok(YARD_SHED_BLUEPRINT_V1.wallTiles.every(t=>app.world.localSpaceState().config.blocked.some(b=>b.x===t.x&&b.y===t.y)));
  assert.equal((await api(port,'/api/state')).data.world.house.courtyard.status,'TOOL_SHED_BUILT');
  assert.equal((await api(port,'/api/state')).data.world.localLayout.structures[0].id,'yard-shed-1');

  // Use the newly built storage through the existing property contract: take a
  // communal candle item from the cabinet, walk to the shed, and store it there.
  const worker=workFinished.workerId;
  const cabinet=layout.cabinet.access;
  const shed=app.world.propertyState().storages['yard-shed-storage'];
  const publicLayout=(await api(port,'/api/state')).data.world.localLayout;
  const at=(a,target)=>a.localTile?.x===target.x&&a.localTile?.y===target.y&&!a.localGoal;
  const move=async(target,key)=>{
   const preview=await waitFor(app,port,()=>{
    const frame=app.world.frame(),actor=frame.residents.find(r=>r.id===worker);
    if(actor.localGoal||actor.transit||actor.activity!=='WAIT'||app.world.constructionWorkerBlock(worker)==='CARE')return null;
    const route=previewRoute({snapshot:frame,layout:publicLayout,personId:worker,target});
    return ['REACHABLE','AT_TARGET'].includes(route.status)?route:null;
   },120);
   assert.ok(preview,`no route to ${JSON.stringify(target)}`);
   if(preview.status==='REACHABLE')npcAction(app,worker,{type:'MOVE_LOCAL',x:target.x,y:target.y},key);
   assert.ok(await waitFor(app,port,()=>at(app.world.frame().residents.find(r=>r.id===worker),target),180),`did not arrive at ${JSON.stringify(target)}`);
  };
  await move(cabinet,'p2d-move-worker-cabinet-123456');
  npcAction(app,worker,{type:'PROPERTY_TAKE',itemId:'candles',receiptId:'prop-p2d-candle-take-001'},'p2d-take-candles-123456');
  assert.equal(app.world.propertyState().items.candles.location.kind,'CARRIED');
  const structure=app.world.constructionState().structures['yard-shed-1'];
  await move(workFinished.site.workTile,'p2d-move-worker-entry-123456');
  npcAction(app,worker,{type:'USE_LOCAL_DOOR',doorId:structure.doorId,open:false},'p2d-close-shed-123456');
  assert.throws(()=>npcAction(app,worker,{type:'MOVE_LOCAL',x:shed.x,y:shed.y},'p2d-enter-closed-shed'),/Local destination unreachable/);
  assert.throws(()=>npcAction(app,worker,{type:'PROPERTY_STORE',itemId:'candles',storageId:shed.id,receiptId:'prop-p2d-outside'},'p2d-store-outside'),/PROPERTY_NOT_AT_STORAGE/);
  npcAction(app,worker,{type:'USE_LOCAL_DOOR',doorId:structure.doorId,open:true},'p2d-open-shed-123456');
  await move(shed,'p2d-move-worker-shed-123456');
  npcAction(app,worker,{type:'PROPERTY_STORE',itemId:'candles',storageId:shed.id,receiptId:'prop-p2d-candle-store-001'},'p2d-store-candles-123456');
  assert.deepEqual(app.world.propertyState().items.candles.location,{kind:'STORAGE',id:'yard-shed-storage'});
  assert.deepEqual(app.world.propertyState().items.candles.owner,{kind:'COMMUNITY',id:null});

  const snapshot=app.world.snapshot(),proof=app.world.verify(),construction=app.world.constructionState(),property=app.world.propertyState();
  assert.ok(proof.stateHash);await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,layoutRevision:'P06',autoTickMs:0});port=await app.start();
  assert.deepEqual(app.world.snapshot(),snapshot);
  assert.deepEqual(app.world.verify(),proof);
  assert.deepEqual(app.world.constructionState(),construction);
  assert.deepEqual(app.world.propertyState(),property);
  assert.equal((await api(port,'/api/state')).data.world.localLayout.structures[0].label,'Werkzeugschuppen');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
