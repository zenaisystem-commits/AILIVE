/** DEV68e3c proof: controlled door wear, maintenance and SQLite replay.
 * Isolated temporary SQLite file; no external services or production data. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from '../sandbox-web/settlement-layout.mjs';
import {chooseWorkDeskApproach} from '../sandbox-web/livelihood-workstation.mjs';
import {previewRoute} from '../sandbox-web/route-preview.mjs';
const dir=mkdtempSync(join(tmpdir(),'alw-tool-proof-')),databaseFile=join(dir,'world.sqlite');
const seed=makeHouseSeed(17,'everyday',4,3,'P07',1,true);let actorId='lea';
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
 const eat=()=>{const f=world.lifeState().fridge;walk(points(f));for(let i=0;i<3&&world.lifeState().hunger[actorId]>35;i++){let food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food){const supply=world.lifeState().supply;food=Object.keys(supply.remaining).find(k=>supply.remaining[k]>0);if(!food)throw Error('FIXTURE_FOOD_EXHAUSTED');submit({type:'LIFE_SUPPLY_ASSIGN',food});walk([supply.depot]);submit({type:'LIFE_SUPPLY_PICKUP'});walk(points(f));submit({type:'LIFE_SUPPLY_DEPOSIT'});}submit({type:'LIFE_TAKE',food,receiptId:`food-tool-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-tool-eat-${++serial}`});}};
 const cabinet=world.propertyState().storages['house-cabinet'];
 const equip=()=>world.propertyState().maintenance.infrastructure.equipment;
 const door=HOUSE_LAYOUT.doors.find(d=>d.id==='front-door'),key='door:'+door.id;
 const nearDoor=()=>walk(points(door).slice(1));
 const care=()=>{
 for(const kind of ['TOILET','SHOWER']){const rooms=world.careState().careRooms.filter(r=>r.fixtures[kind]);let chosen;for(const r of rooms){try{submit({type:'CARE_RESERVE',kind,roomId:r.id});chosen=r;break;}catch(e){if(e.code!=='CARE_BATH_OCCUPIED')throw e;}}assert.ok(chosen);walk([chosen.fixtures[kind]]);submit({type:'CARE_START',kind});for(let i=0;i<(kind==='TOILET'?3:6);i++){advance(1);world.observeCare({...command('house-care-community'),personId:actorId});}submit({type:'CARE_FINISH'});}
 };
 const tick=n=>{for(let i=0;i<n;i++){advance(1);submit({type:'TOOL_EQUIPMENT_STEP'});}};
 const wear=()=>{nearDoor();for(let i=0;i<60;i++)submit({type:'USE_LOCAL_DOOR',doorId:door.id,open:!world.frame().localDoors[door.id]});assert.equal(equip().condition[key],60);};
 eat();walk(points(cabinet));submit({type:'PROPERTY_TAKE',itemId:'tool-start-4',receiptId:`prop-door-proof-${++serial}`});
 for(const itemId of ['tool-start-7','tool-start-8']){walk(points(cabinet));submit({type:'PROPERTY_TAKE',itemId,receiptId:`prop-door-proof-${++serial}`});wear();care();eat();nearDoor();submit({type:'TOOL_EQUIPMENT_START',equipment:key});tick(6);assert.equal(equip().condition[key],120);}
 wear();const proposalId='maintenance-kit-proof';submit({type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary:'Wartungsmaterial|v1|repairkit|1'});
 for(const id of world.communityConsentState().proposals[proposalId].electorate){actorId=id;submit({type:'COMMUNITY_VOTE',proposalId,vote:'YES'});}
 actorId='lea';assert.equal(world.communityConsentState().proposals[proposalId].status,'APPROVED');care();eat();const approach=chooseWorkDeskApproach({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId});walk([approach.tile]);const balance=world.householdState().balanceCents;submit({type:'TOOL_COMMUNITY_ORDER',proposalId});const order=world.propertyState().maintenance.orders.at(-1);assert.equal(world.householdState().balanceCents,balance-250);assert.equal(order.fund,'COMMUNITY');
 const mid=world.propertyState(),midProof=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),mid);assert.deepEqual(world.verify(),midProof);
 advance(90);world.toolControl({...command('tool-control-delivery-proof'),action:{type:'TOOL_DELIVER'}});assert.equal(world.propertyState().items[order.id].owner.kind,'COMMUNITY');
 actorId='tim';care();eat();const depot=world.lifeState().supply.depot;walk([depot]);submit({type:'TOOL_COLLECT',itemId:order.id});assert.equal(world.propertyState().items[order.id].location.id,'tim');
 // Repair by a resident other than the proposer. Manual alternative is available.
 care();
 eat();nearDoor();submit({type:'TOOL_EQUIPMENT_START',equipment:key});assert.equal(equip().job.materialId,order.id);tick(equip().job.toolId?6:12);assert.equal(equip().condition[key],120);assert.equal(world.propertyState().items[order.id].quantity,0);assert.equal(equip().doorRepairs.at(-1).actorId,'tim');
 const final=world.propertyState(),proof=world.verify(),funds=world.householdState();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),final);assert.deepEqual(world.householdState(),funds);assert.deepEqual(world.verify(),proof);
 console.log(JSON.stringify({status:'PASS',proposalId,votes:world.communityConsentState().proposals[proposalId].votes,priceCents:250,balanceBefore:balance,balanceAfter:balance-250,orderId:order.id,orderedBy:'lea',collectedBy:'tim',repairedBy:'tim',door:door.id,condition:120,materialConsumed:1,midwayJournal:midProof,journal:proof},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
