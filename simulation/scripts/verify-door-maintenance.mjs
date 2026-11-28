/** DEV68e3c proof: controlled door wear, maintenance and SQLite replay.
 * Isolated temporary SQLite file; no external services or production data. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from '../sandbox-web/settlement-layout.mjs';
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
 for(const type of ['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE','TOOL_PUMP_ENABLE','TOOL_COMPUTER_ENABLE','TOOL_DOORS_ENABLE'])world.toolControl({...command('tool-control-equipment'),action:{type}});
 const points=p=>[p,{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];
 const eat=()=>{const f=world.lifeState().fridge;walk(points(f));for(let i=0;i<2;i++){const food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food)break;submit({type:'LIFE_TAKE',food,receiptId:`food-tool-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-tool-eat-${++serial}`});}};
 const cabinet=world.propertyState().storages['house-cabinet'];
 const equip=()=>world.propertyState().maintenance.infrastructure.equipment;
 const door=HOUSE_LAYOUT.doors.find(d=>d.id==='front-door'),key='door:'+door.id;
 const nearDoor=()=>walk(points(door).slice(1));
 eat();walk(points(cabinet));submit({type:'PROPERTY_TAKE',itemId:'tool-start-4',receiptId:`prop-door-proof-${++serial}`});submit({type:'PROPERTY_TAKE',itemId:'tool-start-7',receiptId:`prop-door-proof-${++serial}`});nearDoor();
 for(let i=0;i<60;i++){submit({type:'USE_LOCAL_DOOR',doorId:door.id,open:i%2===1});advance(1);}
 assert.equal(equip().condition[key],60);assert.equal(world.frame().localDoors[door.id],true);
 for(const kind of ['TOILET','SHOWER']){
  const rooms=world.careState().careRooms.filter(r=>r.fixtures[kind]);let chosen;
  for(const r of rooms){try{submit({type:'CARE_RESERVE',kind,roomId:r.id});chosen=r;break;}catch(e){if(e.code!=='CARE_BATH_OCCUPIED')throw e;}}
  assert.ok(chosen);walk([chosen.fixtures[kind]]);submit({type:'CARE_START',kind});
  for(let i=0;i<(kind==='TOILET'?3:6);i++){advance(1);world.observeCare({...command('house-care-computer'),personId:actorId});}submit({type:'CARE_FINISH'});
 }
 eat();nearDoor();submit({type:'TOOL_EQUIPMENT_START',equipment:key});assert.equal(equip().job.toolId,'tool-start-4');assert.equal(equip().job.materialId,'tool-start-7');
 const tick=n=>{for(let i=0;i<n;i++){advance(1);submit({type:'TOOL_EQUIPMENT_STEP'});}};
 tick(3);const mid=world.propertyState(),midProof=world.verify();assert.equal(equip().condition[key],60);assert.equal(mid.items['tool-start-7'].quantity,1);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),mid);assert.deepEqual(world.verify(),midProof);
 tick(3);assert.equal(equip().condition[key],120);assert.equal(world.propertyState().maintenance.durability['tool-start-4'],34);assert.equal(world.propertyState().items['tool-start-7'].quantity,0);assert.equal(equip().doorRepairs.length,1);
 submit({type:'USE_LOCAL_DOOR',doorId:door.id,open:false});submit({type:'USE_LOCAL_DOOR',doorId:door.id,open:true});assert.equal(equip().condition[key],118);
 const final=world.propertyState(),doors=world.frame().localDoors,proof=world.verify();
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),final);assert.deepEqual(world.frame().localDoors,doors);assert.deepEqual(world.verify(),proof);
 console.log(JSON.stringify({status:'PASS',door:door.id,registeredDoors:Object.keys(equip().condition).filter(k=>k.startsWith('door:')).length,initial:120,confirmedChanges:60,beforeMaintenance:60,afterMaintenance:120,afterTwoChanges:118,driverRemaining:34,materialConsumed:1,midwayJournal:midProof,journal:proof,simMinute:world.frame().simMinute},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
