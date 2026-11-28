import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {WORKSHOP_BLUEPRINT_ID,CONSTRUCTION_BLUEPRINTS,CONSTRUCTION_PARCELS,constructionSite,blueprintById} from '../dist/core/construction-catalog.js';
import {projectWorkCapabilities,verifyWorkRecipes,verifyWorkRecipe,verifyWorkReceipt,
 verifyWorkProjection,builtInWorkRecipes,prepareWorkAction,verifyWorkOutcome} from './work-capabilities.mjs';

const contract=JSON.parse(readFileSync(new URL('../../architecture/contracts/work-capabilities.json',import.meta.url)));
const shopRecipe={id:'workshop:build-stool',source:'workshop',kind:'PRODUCTION',stage:'ASSEMBLE',
 workMinutes:18,waitMinutes:0,inputs:{planks:3,screws:8},outputs:{stools:1}};
const glassRecipe={id:'glasshouse:grow-tomato',source:'glasshouse',kind:'PRODUCTION',stage:'GROW',
 workMinutes:10,waitMinutes:720,inputs:{seeds:1,water:2},outputs:{tomatoes:5}};
const transferRecipe={id:'workshop:deliver-stool',source:'workshop',kind:'TRANSFER',stage:'DELIVER',
 workMinutes:0,waitMinutes:0,inputs:{stools:1},outputs:{stools:1}};

function ledger({worldVersion,simMinute,stocks,receipts=[]}){
 return {worldVersion,simMinute,stocks,receipts};
}
function makeReceipt(recipe,{minute=1200,worldVersion=51,actorId='mia',startedAt=1160,confirmedWorkMinutes=18}={}){
 return {id:`receipt-${recipe.id.replaceAll(':','-')}-${worldVersion}`,recipeId:recipe.id,
  actorId,worldVersion,minute,startedAt,confirmedWorkMinutes};
}

 test('work registry is a descriptor, not a new authority or job store',()=>{
 assert.equal(contract.schemaVersion,1);
 assert.equal(contract.migration,'READ_ONLY_SHADOW_WITH_EXISTING_DOMAIN_EVENTS');
 assert.deepEqual(Object.keys(contract.sources).sort(),['construction','garden','livelihood','workshop']);
 assert.ok(Object.values(contract.sources).every(x=>x.authority.startsWith('domain-')));
 });

test('all existing recipes and unknown additional workshop/glasshouse recipes use the same schema',()=>{
 const recipes=[...builtInWorkRecipes(),shopRecipe,glassRecipe,transferRecipe];
 assert.equal(verifyWorkRecipes(recipes).recipeCount,recipes.length);
 assert.equal(verifyWorkRecipe(shopRecipe).stage,'ASSEMBLE');
 assert.equal(verifyWorkRecipe(glassRecipe).outputTypes,1);
 assert.throws(()=>verifyWorkRecipes([...recipes,shopRecipe]),/WORK_CATALOG/);
 assert.throws(()=>verifyWorkRecipe({...shopRecipe,workMinutes:-5}),/WORK_RECIPE/);
 assert.throws(()=>verifyWorkRecipe({...shopRecipe,outputs:{stools:0}}),/WORK_RECIPE/);
 assert.throws(()=>verifyWorkRecipe({...transferRecipe,outputs:{stools:2}}),/WORK_RECIPE/);
});

for(const revision of ['P06','P07']){
 test(`${revision}: real garden plots and paid commissions use the shared work view`,async()=>{
  const app=createSandboxServer({port:0,layoutRevision:revision});
  try{
   const before=app.world.verify();
   const work=projectWorkCapabilities(app.world);
   assert.equal(work.contractVersion,1);
   assert.equal(work.worldVersion,app.world.frame().worldVersion);
   assert.ok(work.sites.some(s=>s.source==='garden'));
   assert.ok(work.offers.some(o=>o.source==='garden'&&o.stage==='PLANT'));
   assert.ok(work.offers.some(o=>o.source==='livelihood'&&o.stage==='COMMISSION'));
   assert.equal(work.orders.length,0);
   assert.equal(verifyWorkProjection(work).siteCount,work.sites.length);
   assert.deepEqual(app.world.verify(),before,'projection cannot alter the canonical journal');
  }finally{await app.stop();}
 });
}

test('garden and livelihood jobs remain distinct; a current assignment is not a successful receipt',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const world=app.world;
  let v=world.frame().worldVersion;
  world.npc('lea').submit({expectedVersion:v,idempotencyKey:'work-p12-garden-assign-0001',
   action:{type:'GARDEN_ASSIGN',actorId:'lea',plotId:'y-garden-1'}});
  let view=projectWorkCapabilities(world);
  const assigned=view.orders.find(o=>o.source==='garden');
  assert.equal(assigned?.phase,'PLANT');
  assert.equal(assigned?.creditedMinutes,0);
  assert.equal(view.receipts.some(r=>r.source==='garden'),false);
  assert.equal(view.offers.find(o=>o.siteId==='garden:y-garden-2').status,'RESERVED');
  v=world.frame().worldVersion;
  world.npc('tim').submit({expectedVersion:v,idempotencyKey:'work-p12-commission-accept-0001',
   action:{type:'LIVELIHOOD_ACCEPT',actorId:'tim'}});
  view=projectWorkCapabilities(world);
  assert.equal(view.orders.length,2);
  assert.equal(view.orders.find(o=>o.source==='livelihood').requiredMinutes,25);
  assert.equal(view.receipts.length,0,'accepted work is not a completed action');
  assert.ok(world.verify().ok!==false);
 }finally{await app.stop();}
});

test('confirmed workshop stage verifies exact consumed materials, actual outputs, time and unique receipt',()=>{
 const before=ledger({worldVersion:50,simMinute:1150,stocks:{planks:12,screws:25,stools:0}});
 const receipt=makeReceipt(shopRecipe);
 const after=ledger({worldVersion:51,simMinute:1200,
  stocks:{planks:9,screws:17,stools:1},receipts:[receipt]});
 assert.equal(verifyWorkReceipt({recipe:shopRecipe,before,after,receipt}).verified,true);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after:{...after,stocks:{...after.stocks,stools:2}},receipt}),/WORK_ACCOUNTING/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after:{...after,stocks:{...after.stocks,screws:18}},receipt}),/WORK_ACCOUNTING/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after:{...after,stocks:{...after.stocks,coins:3}},receipt}),/WORK_ACCOUNTING/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after:{...after,receipts:[]},receipt}),/WORK_RECEIPT/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after:{...after,receipts:[receipt,receipt]},receipt}),/WORK_RECEIPT/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after,receipt:{...receipt,confirmedWorkMinutes:17}}),/WORK_RECEIPT/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before,after,receipt:{...receipt,worldVersion:50}}),/WORK_RECEIPT/);
 assert.throws(()=>verifyWorkReceipt({recipe:shopRecipe,before:{...before,receipts:[receipt]},after,receipt}),/WORK_RECEIPT/);
});

test('growth waiting periods and material transfers use same receipt model without free goods',()=>{
 const growth=makeReceipt(glassRecipe,{minute:2200,startedAt:1200,confirmedWorkMinutes:10,worldVersion:42});
 const base=ledger({worldVersion:41,simMinute:1600,stocks:{seeds:3,water:4,tomatoes:0}});
 const later=ledger({worldVersion:42,simMinute:2200,stocks:{seeds:2,water:2,tomatoes:5},receipts:[growth]});
 assert.equal(verifyWorkReceipt({recipe:glassRecipe,before:base,after:later,receipt:growth}).verified,true);
 assert.throws(()=>verifyWorkReceipt({recipe:glassRecipe,before:base,after:later,
  receipt:{...growth,startedAt:2000}}),/WORK_RECEIPT/);
 const delivery=makeReceipt(transferRecipe,{minute:2300,startedAt:2300,
  worldVersion:43,confirmedWorkMinutes:0});
 const taken=ledger({worldVersion:42,simMinute:2290,stocks:{stools:1}});
 const stored=ledger({worldVersion:43,simMinute:2300,stocks:{stools:1},receipts:[delivery]});
 assert.equal(verifyWorkReceipt({recipe:transferRecipe,before:taken,after:stored,receipt:delivery}).verified,true);
 assert.throws(()=>verifyWorkReceipt({recipe:transferRecipe,before:taken,
  after:{...stored,stocks:{stools:2}},receipt:delivery}),/WORK_ACCOUNTING/);
});

test('new worksite and active workshop order use the generic projection validator',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const view=projectWorkCapabilities(app.world);
  view.recipes.push(shopRecipe);
  view.sites.push({id:'workshop:bench-007',source:'workshop',kind:'WORKSTATION',
   contextId:'west-quarter',x:414,y:238});
  view.offers.push({id:'offer:workshop:bench-007',source:'workshop',siteId:'workshop:bench-007',
   stage:'ASSEMBLE',status:'POTENTIAL',recipeId:shopRecipe.id});
  view.orders.push({id:'workshop:order-19',source:'workshop',siteId:'workshop:bench-007',
   actorId:'mia',phase:'ASSEMBLE',startedAt:view.simMinute,creditedMinutes:7,
   requiredMinutes:18,status:'ACTIVE',carriedQuantity:0});
  assert.equal(verifyWorkProjection(view).activeCount,1);
  view.orders[0].creditedMinutes=19;
  assert.throws(()=>verifyWorkProjection(view),/WORK_ORDER/);
 }finally{await app.stop();}
});

test('actual confirmed work survives SQLite reopening without adding a second ledger',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-work-capabilities-'));
 const databaseFile=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({port:0,layoutRevision:'P07',databaseFile});
  const w=app.world;
  w.npc('lea').submit({expectedVersion:w.frame().worldVersion,
   idempotencyKey:'work-p12-replay-garden-assign',
   action:{type:'GARDEN_ASSIGN',actorId:'lea',plotId:'y-garden-1'}});
  const view=projectWorkCapabilities(w);
  const original=w.verify();
  await app.stop();app=null;
  app=createSandboxServer({port:0,databaseFile});
  assert.deepEqual(app.world.verify(),original);
  assert.deepEqual(projectWorkCapabilities(app.world),view);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});


test('one built workshop advertises a real work station by service capability, not by building name',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const recipe=blueprintById(WORKSHOP_BLUEPRINT_ID);
  const site=constructionSite(recipe,CONSTRUCTION_PARCELS[6]);
  const structure={id:'synthetic-workshop-site-1',blueprintId:recipe.id,
   footprint:{x:site.x,y:site.y,w:site.w,h:site.h}};
  const project={id:'project-town-workshop-1',blueprintId:recipe.id,site,
   status:'COMPLETED',workerId:'tim',completedAt:app.world.frame().simMinute,
   workMinutes:recipe.workMinutes};
  const world={frame:()=>app.world.frame(),gardenState:()=>app.world.gardenState(),
   livelihoodState:()=>app.world.livelihoodState(),constructionState:()=>({
    structures:{[structure.id]:structure},project,previousProjects:{}})};
  const view=projectWorkCapabilities(world);
  const extra=view.sites.find(x=>x.id===`livelihood:${structure.id}`);
  assert.ok(extra&&extra.kind==='WORKSTATION');
  assert.equal(view.offers.find(x=>x.siteId===extra.id).recipeId,'livelihood:commission');
  assert.equal(view.receipts.find(x=>x.id===`construction:${project.id}`).phase,'COMPLETED');
  assert.equal(view.recipes.find(x=>x.id===`construction:${recipe.id}`).workMinutes,recipe.workMinutes);
  assert.equal(verifyWorkProjection(view).receiptCount,1);
 }finally{await app.stop();}
});


test('work action port proposes only existing domain commands, no free execution rights',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const w=app.world,before=w.verify();
  const garden=prepareWorkAction(w,{source:'garden',actorId:'lea',operation:'ASSIGN',siteId:'garden:y-garden-1'});
  assert.equal(garden.action.type,'GARDEN_ASSIGN');
  assert.equal(garden.authority,'WORLDSTORE_REVALIDATION_REQUIRED');
  assert.deepEqual(garden.action,{type:'GARDEN_ASSIGN',actorId:'lea',plotId:'y-garden-1'});
  assert.equal(prepareWorkAction(w,{source:'livelihood',actorId:'tim',operation:'ACCEPT'}).action.type,'LIVELIHOOD_ACCEPT');
  assert.throws(()=>prepareWorkAction(w,{source:'construction',actorId:'tim',operation:'VOLUNTEER',siteId:'construction:no-project'}),/WORK_REQUEST/);
  assert.throws(()=>prepareWorkAction(w,{source:'garden',actorId:'ghost',operation:'ASSIGN',siteId:'garden:y-garden-1'}),/WORK_REQUEST/);
  assert.throws(()=>prepareWorkAction(w,{source:'garden',actorId:'lea',operation:'ASSIGN',siteId:'garden:absent'}),/WORK_REQUEST/);
  assert.equal(verifyWorkOutcome(w,{source:'garden',receiptId:'garden:garden-999999',actorId:'lea',phase:'PLANTED'}).status,'NOT_IN_ACTIVE_HISTORY');
  assert.deepEqual(w.verify(),before,'preparation/lookup must not alter world or journal');
 }finally{await app.stop();}
});


for(const blueprint of CONSTRUCTION_BLUEPRINTS){
 test(`${blueprint.id}: same work contract describes material-ready construction on a real parcel`,async()=>{
  const app=createSandboxServer({port:0,layoutRevision:'P07'});
  try{
   const site=constructionSite(blueprint,CONSTRUCTION_PARCELS[0]);
   const p={id:`project-${blueprint.code}-fixture`,blueprintId:blueprint.id,
    status:'MATERIALS_READY',site,workerId:null,workMinutes:0,deliveredAt:470,
    startedAt:null,orderedAt:400,completedAt:null};
   const fake={frame:()=>app.world.frame(),gardenState:()=>app.world.gardenState(),
    livelihoodState:()=>app.world.livelihoodState(),constructionState:()=>({project:p,structures:{}})};
   const v=projectWorkCapabilities(fake);
   const recipe=v.recipes.find(r=>r.id===`construction:${blueprint.id}`);
   assert.deepEqual(recipe.inputs,blueprint.materials);
   assert.equal(recipe.workMinutes,blueprint.workMinutes);
   assert.equal(v.orders.find(o=>o.source==='construction').status,'READY_FOR_WORK');
   assert.equal(v.offers.find(o=>o.siteId===`construction:${p.id}`).status,'POTENTIAL');
   const candidate=prepareWorkAction(fake,{source:'construction',actorId:'tim',
    operation:'VOLUNTEER',siteId:`construction:${p.id}`});
   assert.deepEqual(candidate.action,{type:'CONSTRUCTION_VOLUNTEER',actorId:'tim',projectId:p.id});
   assert.equal(candidate.authority,'WORLDSTORE_REVALIDATION_REQUIRED');
   p.status='ORDERED';
   assert.throws(()=>prepareWorkAction(fake,{source:'construction',actorId:'tim',
    operation:'VOLUNTEER',siteId:`construction:${p.id}`}),/WORK_REQUEST/);
  }finally{await app.stop();}
 });
}
