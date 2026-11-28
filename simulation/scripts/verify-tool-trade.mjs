/** DEV68d proof: earned tool purchase, delivery, physical pickup and loan/restart.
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
 world.toolControl({...command('tool-control-diagnostics'),action:{type:'TOOL_DIAGNOSTICS_ENABLE'}});
 world.toolControl({...command('tool-control-manufacturing'),action:{type:'TOOL_MANUFACTURING_ENABLE'}});
 const station=HOUSE_LAYOUT.points.find(p=>p.id==='house-workbench');
 const buy=kind=>{walk([chooseWorkDeskApproach({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId}).tile]);submit({type:'TOOL_ORDER',kind});const o=world.propertyState().maintenance.orders.at(-1);while(world.frame().simMinute<o.due)advance(Math.min(60,o.due-world.frame().simMinute));world.toolControl({...command('tool-control-deliver'),action:{type:'TOOL_DELIVER'}});eat();walk(points(world.lifeState().supply.depot));submit({type:'TOOL_COLLECT',itemId:o.id});return o.id;};
 const trowel=buy('trowel');assert.equal(world.furnishingState({includeSpots:false}).budgets[actorId],150);
 world.toolControl({...command('tool-control-trade'),action:{type:'TOOL_TRADE_ENABLE'}});
 // Both actors eat and physically meet at the kitchen; the owner keeps the tool in hand.
 actorId='tim';eat();actorId='lea';eat();
 const meet=()=>{actorId='lea';const other=world.frame().residents.find(r=>r.id==='tim');if(!other.localTile||other.localGoal)throw Error('TIM_NOT_STATIONARY');walk(points(other.localTile));};
 meet();submit({type:'TOOL_OFFER',itemId:trowel,recipientId:'tim',kind:'LOAN',price:0,duration:60});const contract=world.propertyState().maintenance.trade.contracts.at(-1);
 actorId='tim';submit({type:'TOOL_ACCEPT',contractId:contract.id});let property=world.propertyState();assert.equal(property.items[trowel].owner.id,'lea');assert.equal(property.items[trowel].location.id,'tim');
 const activeProof=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),property);assert.deepEqual(world.verify(),activeProof);
 submit({type:'TOOL_RETURN',contractId:contract.id});property=world.propertyState();assert.equal(property.items[trowel].owner.id,'lea');assert.equal(property.items[trowel].location.id,'lea');assert.equal(property.maintenance.trade.contracts.at(-1).status,'RETURNED');
 const proof=world.verify();core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.propertyState(),property);assert.deepEqual(world.verify(),proof);
 console.log(JSON.stringify({status:'PASS',product:trowel,contract:property.maintenance.trade.contracts.at(-1),activeJournal:activeProof,journal:proof,simMinute:world.frame().simMinute},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
