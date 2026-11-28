/** DEV68e3b proof: controlled computer wear, maintenance and SQLite replay.
 * Isolated temporary SQLite file; no external services or production data. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {dispatchMaintenance} from '../sandbox-web/maintenance-policy.mjs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from '../sandbox-web/settlement-layout.mjs';
import {chooseWorkDeskApproach,atWorkDesk} from '../sandbox-web/livelihood-workstation.mjs';
import {previewRoute} from '../sandbox-web/route-preview.mjs';
export function verifyComputerMaintenance({outage=false}={}){
if(typeof outage!=='boolean')throw new TypeError('INVALID_OUTAGE_MODE');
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
 for(const type of ['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE','TOOL_PUMP_ENABLE','TOOL_COMPUTER_ENABLE'])world.toolControl({...command('tool-control-equipment'),action:{type}});
 const points=p=>[p,{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];
 const eat=()=>{const f=world.lifeState().fridge;walk(points(f));for(let i=0;i<2;i++){const food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food)break;submit({type:'LIFE_TAKE',food,receiptId:`food-tool-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-tool-eat-${++serial}`});}};
 const cabinet=world.propertyState().storages['house-cabinet'];
 const equip=()=>world.propertyState().maintenance.infrastructure.equipment;
 const livelihood=type=>world.livelihoodControl({...command('livelihood-control-computer'),action:{type}});
 const desk=()=>{const route=chooseWorkDeskApproach({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId,sharedOnly:true});assert.ok(route);walk([route.tile]);assert.ok(atWorkDesk(HOUSE_LAYOUT,actor()));};
 eat();walk(points(cabinet));submit({type:'PROPERTY_TAKE',itemId:'tool-start-4',receiptId:`prop-computer-proof-${++serial}`});desk();
 const wearMinutes=outage?120:60;
 for(let i=0;i<wearMinutes/10;i++){submit({type:'LIVELIHOOD_ACCEPT'});for(let j=0;j<10;j++){advance(1);livelihood('LIVELIHOOD_OBSERVE_V2');}livelihood('LIVELIHOOD_CANCEL');assert.equal(equip().condition.computer,120-10*(i+1));}
 assert.equal(world.livelihoodState().earnedCents,0);
 let outageEvidence=null;
 if(outage){
  const before=world.verify(),outageMinute=world.frame().simMinute;
  assert.equal(equip().condition.computer,0);
  assert.equal(chooseWorkDeskApproach({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId,sharedAvailable:false}),null);
  assert.throws(()=>submit({type:'TOOL_ORDER',kind:'trowel'}),e=>e.code==='TOOL_ORDER_NOT_AT_COMPUTER');
  assert.deepEqual(world.verify(),before);
  submit({type:'LIVELIHOOD_ACCEPT'});advance(1);const blocked=world.verify();
  assert.throws(()=>livelihood('LIVELIHOOD_OBSERVE_V2'),e=>e.code==='LIVELIHOOD_COMPUTER_UNAVAILABLE');
  assert.deepEqual(world.verify(),blocked);assert.equal(world.livelihoodState().active.creditedMinutes,0);
  livelihood('LIVELIHOOD_CANCEL');assert.equal(world.livelihoodState().earnedCents,0);
  const failedProof=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.verify(),failedProof);assert.equal(equip().condition.computer,0);
  outageEvidence={outageMinute,failedProof,blockedWork:true,blockedOrder:true,noAlternativeDesk:true,unpaidCents:0};
 }
 for(const kind of ['TOILET','SHOWER']){
  const rooms=world.careState().careRooms.filter(r=>r.fixtures[kind]);let chosen;
  for(const r of rooms){try{submit({type:'CARE_RESERVE',kind,roomId:r.id});chosen=r;break;}catch(e){if(e.code!=='CARE_BATH_OCCUPIED')throw e;}}
  assert.ok(chosen);walk([chosen.fixtures[kind]]);submit({type:'CARE_START',kind});
  for(let i=0;i<(kind==='TOILET'?3:6);i++){advance(1);world.observeCare({...command('house-care-computer'),personId:actorId});}submit({type:'CARE_FINISH'});
 }
 eat();desk();
 if(outage){const excluded=world.frame().residents.filter(r=>r.id!==actorId).map(r=>r.id);assert.deepEqual(dispatchMaintenance(world,HOUSE_LAYOUT,excluded),[actorId]);}else submit({type:'TOOL_EQUIPMENT_START',equipment:'computer'});
 assert.equal(equip().job.toolId,'tool-start-4');
 const repairStarted=world.frame().simMinute;
 const tick=n=>{for(let i=0;i<n;i++){advance(1);if(outage)dispatchMaintenance(world,HOUSE_LAYOUT,world.frame().residents.filter(r=>r.id!==actorId).map(r=>r.id));else submit({type:'TOOL_EQUIPMENT_STEP'});}};
 tick(3);const mid=world.propertyState(),midProof=world.verify();assert.equal(equip().condition.computer,120-wearMinutes);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),mid);assert.deepEqual(world.verify(),midProof);
 tick(3);const repairedCondition=outage?60:120;assert.equal(equip().condition.computer,repairedCondition);if(outage)Object.assign(outageEvidence,{repairStarted,repairFinished:world.frame().simMinute,repairMinutes:world.frame().simMinute-repairStarted,unavailableMinutes:world.frame().simMinute-outageEvidence.outageMinute});assert.equal(world.propertyState().maintenance.durability['tool-start-4'],34);
 submit({type:'LIVELIHOOD_ACCEPT'});for(let j=0;j<25;j++){advance(1);livelihood('LIVELIHOOD_OBSERVE_V2');}
 assert.equal(equip().condition.computer,repairedCondition-25);assert.equal(world.livelihoodState().earnedCents,2400);
 submit({type:'TOOL_ORDER',kind:'trowel'});assert.equal(equip().condition.computer,repairedCondition-26);
 const final=world.propertyState(),earnings=world.livelihoodState(),proof=world.verify();
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),final);assert.deepEqual(world.livelihoodState(),earnings);assert.deepEqual(world.verify(),proof);
 return {status:'PASS',initial:120,interruptedWorkMinutes:wearMinutes,beforeMaintenance:120-wearMinutes,afterMaintenance:repairedCondition,afterCommission:repairedCondition-25,afterOrder:repairedCondition-26,driverRemaining:34,earnedCents:earnings.earnedCents,orderPrice:final.maintenance.orders.at(-1).price,midwayJournal:midProof,journal:proof,simMinute:world.frame().simMinute,...(outage?{outage:outageEvidence}: {})};
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.slice(2).some(a=>a!=='--outage')||process.argv.length>3)throw new Error('INVALID_COMPUTER_PROOF_ARGS');
 console.log(JSON.stringify(verifyComputerMaintenance({outage:process.argv.includes('--outage')}),null,2));
}
