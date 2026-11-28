/** DEV68e2 proof: controlled aborted craft stress, timed maintenance and SQLite replay.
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
 world.gardenControl({...command('garden-control-tool'),action:{type:'GARDEN_COOK_ENABLE'}});
 for(const type of ['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE'])world.toolControl({...command('tool-control-equipment'),action:{type}});
 const points=p=>[p,{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];
 const eat=()=>{const f=world.lifeState().fridge;walk(points(f));for(let i=0;i<2;i++){const food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food)break;submit({type:'LIFE_TAKE',food,receiptId:`food-tool-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-tool-eat-${++serial}`});}};
 const station=HOUSE_LAYOUT.points.find(p=>p.id==='house-workbench');const cabinet=world.propertyState().storages['house-cabinet'];
 eat();walk(points(cabinet));for(const itemId of ['tool-start-3','tool-start-5','tool-start-6'])submit({type:'PROPERTY_TAKE',itemId,receiptId:`prop-equipment-proof-${++serial}`});walk([station]);
 const equip=()=>world.propertyState().maintenance.infrastructure.equipment;
 const tick=(n,type)=>{for(let i=0;i<n;i++){advance(1);submit({type});}};
 // Real, deliberately interrupted fabrication work exercises wear without creating outputs.
 for(let i=0;i<6;i++){submit({type:'TOOL_START',kind:'CRAFT',target:'trowel'});tick(10,'TOOL_STEP');submit({type:'TOOL_CANCEL'});assert.equal(equip().condition.workbench,120-10*(i+1));}
 const before=world.propertyState();assert.equal(before.items['tool-start-5'].quantity,1);assert.equal(before.items['tool-start-6'].quantity,1);assert.equal(before.maintenance.receipts.length,0);
 submit({type:'TOOL_EQUIPMENT_START',equipment:'workbench'});assert.equal(equip().job.toolId,'tool-start-3');tick(3,'TOOL_EQUIPMENT_STEP');const mid=world.propertyState(),midProof=world.verify();assert.equal(mid.maintenance.durability['tool-start-3'],37);assert.equal(equip().job.worked,3);assert.equal(equip().condition.workbench,60);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),mid);assert.deepEqual(world.verify(),midProof);
 tick(3,'TOOL_EQUIPMENT_STEP');assert.equal(equip().condition.workbench,120);assert.equal(equip().completed,1);assert.equal(world.propertyState().maintenance.durability['tool-start-3'],34);
 submit({type:'TOOL_START',kind:'CRAFT',target:'trowel'});tick(12,'TOOL_STEP');const final=world.propertyState(),proof=world.verify();assert.equal(equip().condition.workbench,108);assert.equal(final.maintenance.receipts.length,1);assert.equal(final.items[final.maintenance.receipts[0].target].kind,'trowel');
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),final);assert.deepEqual(world.verify(),proof);
 console.log(JSON.stringify({status:'PASS',initial:120,interruptedWorkMinutes:60,beforeMaintenance:60,afterMaintenance:120,afterCraft:108,hammerRemaining:34,completedJobs:equip().completed,midwayJournal:midProof,journal:proof,simMinute:world.frame().simMinute},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
