/** DEV68e3 proof: controlled pump wear, maintenance and SQLite replay.
 * Isolated temporary SQLite file; no external services or production data. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from '../sandbox-web/settlement-layout.mjs';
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
 world.openProperty(command('property-open-initialize'));world.openLife(command('life-open-initialize'));world.openCare(command('house-care-initialize'));world.waterControl({...command('water-control-pump'),action:{type:'WATER_OPEN',config:HOUSE_WATER_CONFIG}});
 world.householdControl({...command('household-control-tool'),action:{type:'HOUSEHOLD_OPEN'}});
 world.livelihoodControl({...command('livelihood-control-tool'),action:{type:'LIVELIHOOD_OPEN'}});
 const plots=HOUSE_LAYOUT.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park',cropCycle:'adaptive'}));
 world.gardenControl({...command('garden-control-tool'),action:{type:'GARDEN_OPEN',plots,trackProduce:true}});
 world.gardenControl({...command('garden-control-tool'),action:{type:'GARDEN_ADVANCED_ENABLE'}});
 world.gardenControl({...command('garden-control-tool'),action:{type:'GARDEN_COOK_ENABLE'}});
 for(const type of ['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE','TOOL_PUMP_ENABLE'])world.toolControl({...command('tool-control-equipment'),action:{type}});
 const points=p=>[p,{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];
 const eat=()=>{const f=world.lifeState().fridge;walk(points(f));for(let i=0;i<2;i++){const food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food)break;submit({type:'LIFE_TAKE',food,receiptId:`food-tool-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-tool-eat-${++serial}`});}};
 const cabinet=world.propertyState().storages['house-cabinet'];
 eat();walk(points(cabinet));for(const itemId of ['water-canister','tool-start-4'])submit({type:'PROPERTY_TAKE',itemId,receiptId:`prop-pump-proof-${++serial}`});walk(points(HOUSE_WATER_CONFIG.well));
 const equip=()=>world.propertyState().maintenance.infrastructure.equipment;
 const waterControl=type=>world.waterControl({...command('water-control-pump'),action:{type}});
 const tickPump=n=>{for(let i=0;i<n;i++){advance(1);waterControl('WATER_OBSERVE');}};
 // Deliberate interruptions prove wear even when no water is extracted.
 for(let i=0;i<30;i++){submit({type:'WATER_PLAN'});submit({type:'WATER_STEP'});tickPump(2);submit({type:'WATER_CANCEL'});assert.equal(equip().condition.pump,120-2*(i+1));}
 assert.equal(world.waterState().extracted,0);assert.equal(world.waterState().canisterWater,0);
 // Actual care needs took precedence over repair. Satisfy them via the regular contract.
 for(const kind of ['TOILET','SHOWER']){
  const rooms=world.careState().careRooms.filter(r=>r.fixtures[kind]);let chosen;
  for(const r of rooms){try{submit({type:'CARE_RESERVE',kind,roomId:r.id});chosen=r;break;}catch(e){if(e.code!=='CARE_BATH_OCCUPIED')throw e;}}
  assert.ok(chosen);walk([chosen.fixtures[kind]]);submit({type:'CARE_START',kind});
  for(let i=0;i<(kind==='TOILET'?3:6);i++){advance(1);world.observeCare({...command('house-care-pump'),personId:actorId});}submit({type:'CARE_FINISH'});
 }
 walk(points(HOUSE_WATER_CONFIG.well));submit({type:'TOOL_EQUIPMENT_START',equipment:'pump'});assert.equal(equip().job.toolId,'tool-start-4');
 const tickRepair=n=>{for(let i=0;i<n;i++){advance(1);submit({type:'TOOL_EQUIPMENT_STEP'});}};
 tickRepair(3);const mid=world.propertyState(),midWater=world.waterState(),midProof=world.verify();assert.equal(equip().condition.pump,60);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),mid);assert.deepEqual(world.waterState(),midWater);assert.deepEqual(world.verify(),midProof);
 tickRepair(3);assert.equal(equip().condition.pump,120);assert.equal(world.propertyState().maintenance.durability['tool-start-4'],34);
 submit({type:'WATER_PLAN'});submit({type:'WATER_STEP'});tickPump(HOUSE_WATER_CONFIG.pumpMinutes);submit({type:'WATER_STEP'});
 assert.equal(world.waterState().canisterWater,10);walk(points(HOUSE_WATER_CONFIG.tank));submit({type:'WATER_STEP'});tickPump(HOUSE_WATER_CONFIG.pourMinutes);submit({type:'WATER_STEP'});
 const final=world.propertyState(),finalWater=world.waterState(),proof=world.verify();assert.equal(equip().condition.pump,117);assert.equal(finalWater.extracted,10);assert.equal(finalWater.deposited,6);assert.equal(finalWater.canisterWater,4);assert.equal(finalWater.waterAvailable,50);assert.equal(world.careState().waterRemaining,80);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),final);assert.deepEqual(world.waterState(),finalWater);assert.deepEqual(world.verify(),proof);
 console.log(JSON.stringify({status:'PASS',initial:120,interruptedPumpMinutes:60,beforeMaintenance:60,afterMaintenance:120,afterExtraction:117,driverRemaining:34,extracted:finalWater.extracted,deposited:finalWater.deposited,tank:world.careState().waterRemaining,canister:finalWater.canisterWater,well:finalWater.waterAvailable,midwayJournal:midProof,journal:proof,simMinute:world.frame().simMinute},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
