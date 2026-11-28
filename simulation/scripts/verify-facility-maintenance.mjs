/** DEV68e1 proof: paid sofa, actual wear and hammer repair across SQLite reopen.
 * Isolated temporary SQLite file; no external services or production data. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT} from '../sandbox-web/settlement-layout.mjs';
import {chooseWorkDeskApproach,atWorkDesk} from '../sandbox-web/livelihood-workstation.mjs';
import {dispatchFurnishingUses} from '../sandbox-web/furnishing-policy.mjs';
import {previewRoute} from '../sandbox-web/route-preview.mjs';
const dir=mkdtempSync(join(tmpdir(),'alw-physical-proof-')),databaseFile=join(dir,'world.sqlite');
const seed=makeHouseSeed(17,'everyday',4,3,'P07',1,true),actorId='lea';
// Controlled fixture: no competing social appointments or elective strolls.
// All commands, work minutes, movements, money and delivery still go through SQLite.
delete seed.socialContacts;delete seed.homeRecovery;seed.localSpace.autonomy.intervalMinutes=1440;
let core,world,serial=0;
const command=(prefix='furnish-physical-proof')=>({expectedVersion:world.frame().worldVersion,idempotencyKey:`${prefix}-${++serial}`});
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
 world.openProperty({...command('property-open-initialize')});world.openLife({...command('life-open-initialize')});
 world.householdControl({...command('household-control-physical'),action:{type:'HOUSEHOLD_OPEN'}});
 world.livelihoodControl({...command('livelihood-control-physical'),action:{type:'LIVELIHOOD_OPEN'}});
 const plots=HOUSE_LAYOUT.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park',cropCycle:'adaptive'}));
 world.gardenControl({...command('garden-control-infrastructure'),action:{type:'GARDEN_OPEN',plots,trackProduce:true}});world.gardenControl({...command('garden-control-infrastructure'),action:{type:'GARDEN_ADVANCED_ENABLE'}});
 for(const type of ['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE'])world.toolControl({...command('tool-control-infrastructure'),action:{type}});
 const credit=()=>world.livelihoodControl({...command('livelihood-control-physical'),action:{type:'LIVELIHOOD_OBSERVE_V2'}});
 for(let job=0;job<2;job++){
  if(job){for(let i=0;i<2;i++)advance(60);}
  while(actor().localGoal)advance(10);
  submit({type:'LIVELIHOOD_ACCEPT'});
  const approach=chooseWorkDeskApproach({snapshot:world.frame(),layout:HOUSE_LAYOUT,personId:actorId});assert.ok(approach);
  walk([approach.tile]);assert.ok(atWorkDesk(HOUSE_LAYOUT,actor()));
  for(let i=0;i<25;i++){advance(1);credit();}
 }
 const d=world.furnishingState(),room=d.rooms.find(r=>r.ownerId===actorId),tile=room.spotsByFootprint['2x1'][0];
 assert.equal(d.budgets[actorId],1600);assert.ok(tile);
 submit({type:'FURNISH_ORDER',productId:'loft-full-sofa',roomId:room.id,tile,proposalId:null});
 let o=world.furnishingState().orders[0];while(world.frame().simMinute<o.dueAt)advance(Math.min(60,o.dueAt-world.frame().simMinute));
 world.furnishingDelivery(o.id,world.frame().worldVersion);
 const work=(points,action)=>{for(let i=0;i<12;i++){walk(points);try{submit(action);return;}catch(e){if(!['FURNISHING_PICKUP_REQUIRED','FURNISHING_TARGET_REQUIRED'].includes(e.code))throw e;advance(5);}}throw Error('FIXTURE_FURNISHING_BUSY');};
 const pantry=world.lifeState().fridge;
 walk([{x:pantry.x,y:pantry.y},{x:pantry.x+1,y:pantry.y},{x:pantry.x-1,y:pantry.y},{x:pantry.x,y:pantry.y+1},{x:pantry.x,y:pantry.y-1}]);
 submit({type:'LIFE_TAKE',food:'bread',receiptId:'food-physical-proof-take'});submit({type:'LIFE_EAT',food:'bread',receiptId:'food-physical-proof-eat'});
 const p=d.pickup;work([p,{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y-1},{x:p.x,y:p.y+1}],{type:'FURNISH_COLLECT',orderId:o.id});
 o=world.furnishingState().orders[0];work(o.accessTiles,{type:'FURNISH_PLACE',orderId:o.id});
 const after=world.furnishingState().orders[0];assert.equal(after.status,'PLACED');assert.equal(after.blocking,true);
 assert.ok(world.localSpaceState().config.blocked.some(t=>t.x===tile.x&&t.y===tile.y));
 assert.throws(()=>submit({type:'MOVE_LOCAL',...tile}),/unreachable/i);
 const target=actor().localTile;
 submit({type:'FURNISH_USE_RESERVE',orderId:o.id,tile:target});
 dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});
 assert.equal(world.furnishingUseState()[0].use.startedAt,world.frame().simMinute);
 const initialNeeds=world.furnishingUseState()[0].needs;
 for(let i=0;i<5;i++){advance(1);dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});}
 assert.equal(world.furnishingUseState()[0].use.minutes,5);
 const halfway=world.verify(),saved=world.furnishingUseState()[0].use;
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);
 assert.deepEqual(world.verify(),halfway);assert.deepEqual(world.furnishingUseState()[0].use,saved);
 for(let i=0;i<7;i++){advance(1);dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});}
 const receipt=world.furnishingUseState()[0];assert.equal(receipt.use,null);assert.equal(receipt.lastUse.outcome,'COMPLETED');assert.equal(receipt.lastUse.minutes,12);assert.ok(receipt.needs.energy>initialNeeds.energy);assert.ok(receipt.needs.stress<initialNeeds.stress);
 const eat=()=>{const f=world.lifeState().fridge;walk([f,{x:f.x+1,y:f.y},{x:f.x-1,y:f.y},{x:f.x,y:f.y+1},{x:f.x,y:f.y-1}]);for(let i=0;i<2;i++){const food=Object.keys(world.lifeState().fridge.stock).find(k=>world.lifeState().fridge.stock[k]>0);if(!food)break;submit({type:'LIFE_TAKE',food,receiptId:`food-facility-take-${++serial}`});submit({type:'LIFE_EAT',food,receiptId:`food-facility-eat-${++serial}`});}};
 assert.equal(receipt.condition,108);
 for(let n=1;n<5;n++){advance(60);advance(30);eat();walk(world.furnishingUseState()[0].accessTiles);submit({type:'FURNISH_USE_RESERVE',orderId:o.id,tile:actor().localTile});dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});for(let i=0;i<12;i++){advance(1);dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});}assert.equal(world.furnishingUseState()[0].condition,120-(n+1)*12);}
 const cabinet=world.propertyState().storages['house-cabinet'];walk([cabinet,{x:cabinet.x+1,y:cabinet.y},{x:cabinet.x-1,y:cabinet.y},{x:cabinet.x,y:cabinet.y+1},{x:cabinet.x,y:cabinet.y-1}]);submit({type:'PROPERTY_TAKE',itemId:'tool-start-3',receiptId:'prop-facility-proof-hammer'});
 eat();walk(world.furnishingUseState()[0].accessTiles);submit({type:'FURNISH_USE_REPAIR',orderId:o.id,tile:actor().localTile,hammerId:'tool-start-3'});dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});
 for(let i=0;i<3;i++){advance(1);dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});}
 const active=world.furnishingState().orders[0],activeProof=world.verify();assert.equal(active.use.minutes,3);assert.equal(active.condition,60);assert.equal(world.propertyState().maintenance.durability['tool-start-3'],37);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.verify(),activeProof);assert.deepEqual(world.furnishingState().orders[0],active);
 for(let i=0;i<3;i++){advance(1);dispatchFurnishingUses(world,HOUSE_LAYOUT,{allowNew:false});}
 const finalOrder=world.furnishingState().orders[0],proof=world.verify();assert.equal(finalOrder.condition,120);assert.equal(finalOrder.lastRepair.outcome,'COMPLETED');assert.equal(world.propertyState().maintenance.durability['tool-start-3'],34);
 core.close();core=createLivingCore({databaseFile});world=core.createWorld(seed);assert.deepEqual(world.verify(),proof);assert.deepEqual(world.furnishingState().orders[0],finalOrder);
 console.log(JSON.stringify({status:'PASS',initialCondition:120,usedMinutes:60,beforeRepair:60,afterRepair:finalOrder.condition,hammerRemaining:world.propertyState().maintenance.durability['tool-start-3'],activeJournal:activeProof,journal:proof,order:finalOrder},null,2));
}finally{core?.close();rmSync(dir,{recursive:true,force:true});}
