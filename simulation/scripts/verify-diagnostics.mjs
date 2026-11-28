/** DEV68 proof: earned tool purchase, delivery, physical pickup and timed manufacture.
 * Isolated temporary SQLite file; no external services or production data. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT} from '../sandbox-web/settlement-layout.mjs';
import {chooseWorkDeskApproach,atWorkDesk} from '../sandbox-web/livelihood-workstation.mjs';
import {previewRoute} from '../sandbox-web/route-preview.mjs';
const dir=mkdtempSync(join(tmpdir(),'alw-tool-proof-')),databaseFile=join(dir,'world.sqlite');
const seed=makeHouseSeed(17,'everyday',4,3,'P07',1,true),actorId='lea';
// Controlled fixture: no competing social appointments or elective strolls.
// All commands, work minutes, movements, money and delivery still go through SQLite.
delete seed.socialContacts;delete seed.homeRecovery;seed.localSpace.autonomy.intervalMinutes=1440;
let core,world,serial=0;
const command=(prefix='furnish-physical-proof')=>({expectedVersion:world.frame().worldVersion,idempotencyKey:`${prefix}-maintenance-proof-${++serial}`});
const actor=()=>world.frame().residents.find(r=>r.id===actorId);
const submit=action=>world.npc(actorId).submit({...command(),action:{...action,actorId}});
const advance=n=>world.advance({...command('advance-physical-proof'),minutes:n},{includeSnapshot:false});
const walk=points=>{
 for(let retry=0;retry<24;retry++){
  if(actor().localGoal){advance(10);continue;}
  const candidate=points.map(t=>({t,...previewRoute({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId,target:t})})).filter(r=>r.steps!==null).sort((a,b)=>a.steps-b.steps)[0];
  if(!candidate){advance(5);continue;}
  if(candidate.steps===0)return candidate.t;
  submit({type:'MOVE_LOCAL',...candidate.t});
  advance(Math.min(60,candidate.steps));
  if(!actor().localGoal&&actor().localTile?.x===candidate.t.x&&actor().localTile?.y===candidate.t.y)return candidate.t;
 }
 throw Error('FIXTURE_ROUTE_FAILED: '+JSON.stringify(actor()));
};
try{
 core=createLivingCore({databaseFile});world=core.createWorld(seed);
 world.openProperty(command('property-open-initialize'));world.openLife(command('life-open-initialize'));
 world.householdControl({...command('household-control-tool'),action:{type:'HOUSEHOLD_OPEN'}});
 world.livelihoodControl({...command('livelihood-control-tool'),action:{type:'LIVELIHOOD_OPEN'}});
 const plots=HOUSE_LAYOUT.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park',cropCycle:'adaptive'}));
 world.gardenControl({...command('garden-control-tool'),action:{type:'GARDEN_OPEN',plots,trackProduce:true}});
 world.gardenControl({...command('garden-control-tool'),action:{type:'GARDEN_ADVANCED_ENABLE'}});
 world.toolControl({...command('tool-control-initialize'),action:{type:'TOOL_ENABLE'}});
 const points=p=>[p,{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];
 const eat=()=>{const f=world.lifeState().fridge;walk(points(f));for(let i=0;i<2;i++){const food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food)break;submit({type:'LIFE_TAKE',food,receiptId:`food-tool-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-tool-eat-${++serial}`});}};
 eat();submit({type:'LIVELIHOOD_ACCEPT'});walk([chooseWorkDeskApproach({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId}).tile]);
 for(let i=0;i<25;i++){advance(1);world.livelihoodControl({...command('livelihood-control-tool'),action:{type:'LIVELIHOOD_OBSERVE_V2'}});}
 const beforeBudget=world.furnishingState({includeSpots:false}).budgets[actorId];assert.equal(beforeBudget,800);
 submit({type:'TOOL_ORDER',kind:'trowel'});const o=world.propertyState().maintenance.orders[0];assert.equal(world.furnishingState({includeSpots:false}).budgets[actorId],150);assert.equal(world.propertyState().items[o.id],undefined);
 while(world.frame().simMinute<o.due)advance(Math.min(60,o.due-world.frame().simMinute));
 world.toolControl({...command('tool-control-deliver'),action:{type:'TOOL_DELIVER'}});assert.equal(world.propertyState().items[o.id].location.kind,'GATE');
 eat();walk(points(world.lifeState().supply.depot));submit({type:'TOOL_COLLECT',itemId:o.id});assert.equal(world.propertyState().items[o.id].location.id,actorId);
 const cabinet=world.propertyState().storages['house-cabinet'];walk(points(cabinet));submit({type:'PROPERTY_STORE',itemId:o.id,storageId:cabinet.id,receiptId:`prop-tool-store-${++serial}`});
 for(const id of ['tool-start-5','tool-start-6'])submit({type:'PROPERTY_TAKE',itemId:id,receiptId:`prop-tool-take-${++serial}`});
 const station=HOUSE_LAYOUT.points.find(p=>p.id==='house-workbench');walk([station]);submit({type:'TOOL_START',kind:'CRAFT',target:null});
 for(let i=0;i<5;i++){advance(1);submit({type:'TOOL_STEP'});}const midway=world.propertyState().maintenance,halfway=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState().maintenance,midway);assert.deepEqual(world.verify(),halfway);
 for(let i=0;i<7;i++){advance(1);submit({type:'TOOL_STEP'});}const p=world.propertyState(),r=p.maintenance.receipts.at(-1);assert.equal(p.items[r.target].kind,'trowel');assert.equal(p.items[r.target].location.id,actorId);assert.equal(p.items['tool-start-5'].quantity,0);assert.equal(p.items['tool-start-6'].quantity,0);
 // Activate after the legacy craft; prove mixed old/new journal semantics and real garden wear.
 world.toolControl({...command('tool-control-diagnostics'),action:{type:'TOOL_DIAGNOSTICS_ENABLE'}});
 eat();submit({type:'GARDEN_ASSIGN',plotId:plots[0].id});walk([plots[0]]);submit({type:'GARDEN_STEP'});
 for(let i=0;i<30&&world.gardenState().advanced.jobs.some(j=>j.actorId===actorId);i++){advance(1);submit({type:'GARDEN_STEP'});}
 assert.equal(world.gardenState().advanced.jobs.some(j=>j.actorId===actorId),false);
 const worn=world.propertyState().maintenance.durability[r.target];assert.ok(worn<24&&worn>0);
 eat();walk(points(cabinet));submit({type:'PROPERTY_TAKE',itemId:'tool-start-7',receiptId:`prop-tool-take-${++serial}`});walk([station]);
 submit({type:'TOOL_START',kind:'DIAGNOSE',target:r.target});for(let i=0;i<3;i++){advance(1);submit({type:'TOOL_STEP'});}
 const diagnosis=world.propertyState().maintenance.diagnostics.reports[r.target];assert.equal(diagnosis.code,'CLEAN');
 submit({type:'TOOL_START',kind:'REPAIR',target:r.target});for(let i=0;i<2;i++){advance(1);submit({type:'TOOL_STEP'});}
 const repairMidway=world.propertyState().maintenance,repairProof=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState().maintenance,repairMidway);assert.deepEqual(world.verify(),repairProof);
 for(let i=0;i<3;i++){advance(1);submit({type:'TOOL_STEP'});}
 const finalProperty=world.propertyState();assert.equal(finalProperty.items['tool-start-7'].quantity,0);assert.equal(finalProperty.maintenance.durability[r.target],24);assert.equal(finalProperty.maintenance.diagnostics.reports[r.target],undefined);
 const proof=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),finalProperty);assert.deepEqual(world.verify(),proof);
 console.log(JSON.stringify({status:'PASS',beforeBudget,afterPurchaseBudget:150,purchase:o,craft:r,worn,diagnosis,repaired:finalProperty.maintenance.durability[r.target],repairMidwayJournal:repairProof,halfwayJournal:halfway,journal:proof,simMinute:world.frame().simMinute},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
