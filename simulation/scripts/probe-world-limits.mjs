/** Read-only to production: creates a fresh in-memory fixture, no database, no API.
 * Known limitations are reported explicitly, not counted as passed features. */
import {initialDomainState} from '../dist/core/domain-v2.js';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {UNIT_PRICES_CENTS} from '../dist/core/domain-household.js';
import {prepareFurnishingAction,applyFurnishingEvent,projectFurnishings,validateFurnishings} from '../dist/core/domain-furnishings.js';
import {localPath} from '../dist/core/domain-local-space.js';
import {GARDEN_CROPS,GARDEN_RECIPES_V1,GARDEN_RECIPES,availableGardenRecipes,prepareGardenAction,applyGardenEvent,gardenJobs,gardenFreeSeeds} from '../dist/core/domain-garden.js';
import {animationView} from '../sandbox-web/animation-view.mjs';
const report={schemaVersion:1,scope:'isolated-in-memory-domain-fixtures',probes:[]};
const add=(id,status,evidence,next)=>report.probes.push({id,status,evidence,next});
// Exhaustive ingredient combinations, each available crop supplies two portions.
const crops=Object.keys(GARDEN_CROPS);let old=0,expanded=0;
for(let mask=0;mask<2**crops.length;mask++){
 const produce=Object.fromEntries(crops.filter((_,i)=>mask&(1<<i)).map(c=>[c,2]));
 const stored=Object.values(produce).reduce((a,b)=>a+b,0);
 const a=availableGardenRecipes({produce,stored},95);
 if(a.some(id=>Object.hasOwn(GARDEN_RECIPES_V1,id)))old++;
 if(a.length)expanded++;
}
add('recipe-coverage',expanded>old?'CONFIRMED':'REGRESSION',{combinations:2**crops.length,old,expanded,recipes:Object.keys(GARDEN_RECIPES).length},'Measure actual harvest variety; combinations are not empirical frequency.');
const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07',1,true));
s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
s.localMarket={wallets:{lea:{balanceCents:5000},mia:{balanceCents:5000}}};
const room=projectFurnishings(s).rooms.find(r=>r.ownerId==='lea');
const tile=room.spotsByFootprint['2x2'][0];
if(!tile)throw Error('Fixture needs a free 2x2 footprint');
const issue=a=>{const e=prepareFurnishingAction(s,a);applyFurnishingEvent(s,e.type,e.payload);s.version++;validateFurnishings(s);return e;};
const place=(actorId,t,contextId)=>{s.people[actorId].contextId=contextId;s.localSpace.positions[actorId]={contextId,tile:t,goal:null};s.scheduler.agents[actorId]={activity:'WAIT',transit:null,updatedAt:s.simMinute,needs:{energy:70,social:50,stress:30}};};
const order=issue({type:'FURNISH_ORDER',actorId:'lea',productId:'loft-full-bed',roomId:room.id,tile,proposalId:null}).payload.order;
s.simMinute=order.dueAt;issue({type:'FURNISH_DELIVER',actorId:'world',orderId:order.id});
place('lea',projectFurnishings(s).pickup,'park');issue({type:'FURNISH_COLLECT',actorId:'lea',orderId:order.id});
const access=projectFurnishings(s).orders[0].accessTiles[0];
place('lea',access,'home');issue({type:'FURNISH_PLACE',actorId:'lea',orderId:order.id});
const product=projectFurnishings(s).products.find(p=>p.id===order.productId);
const target={x:tile.x+1,y:tile.y};
const path=localPath(s,'lea',target);
add('furniture-physical-collision',path===null&&product.blocking===true?'CONFIRMED':'REGRESSION',{productId:product.id,status:'PLACED',footprint:product.footprint,blocking:product.blocking,pathIntoFootprint:path},'Physical private-room footprint and access confirmed; general public geometry remains open.');
issue({type:'FURNISH_USE_RESERVE',actorId:'lea',orderId:order.id,tile:access});
issue({type:'FURNISH_USE_START',actorId:'lea',orderId:order.id});
const energyBefore=s.scheduler.agents.lea.needs.energy;
for(let i=0;i<25;i++){s.simMinute++;issue({type:'FURNISH_USE_OBSERVE',actorId:'world',orderId:order.id});}
const use=projectFurnishings(s).orders[0].lastUse;
add('furniture-use',product.affordanceActive&&use?.outcome==='COMPLETED'&&use.minutes===25&&s.scheduler.agents.lea.needs.energy>energyBefore?'CONFIRMED':'REGRESSION',{productId:product.id,receipt:use,energyBefore,energyAfter:s.scheduler.agents.lea.needs.energy},'Extend the private, exclusive use contract to shared slots, storage and resource-bearing stations.');
// Separate fixture with valid garden config and two residents at distinct plots.
const g={version:15,simMinute:480,people:{lea:{kind:'NPC',contextId:'park'},tim:{kind:'NPC',contextId:'park'}},scheduler:{agents:{lea:{transit:null},tim:{transit:null}}},localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:{tile:{x:16,y:39},goal:null},tim:{tile:{x:63,y:39},goal:null}}},life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe',stock:{}},residents:{lea:{hungerBase:50,atMinute:480},tim:{hungerBase:50,atMinute:480}},supply:{task:null}}};
const gardenAct=a=>{const e=prepareGardenAction(g,a);applyGardenEvent(g,e.type,e.payload);g.version++;return e;};
gardenAct({type:'GARDEN_OPEN',actorId:'world',trackProduce:true,plots:[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}]});
gardenAct({type:'GARDEN_ADVANCED_ENABLE',actorId:'world'});
gardenAct({type:'GARDEN_ASSIGN',actorId:'lea',plotId:'y-garden-1'});let second=null;
try{gardenAct({type:'GARDEN_ASSIGN',actorId:'tim',plotId:'y-garden-2'});}catch(e){second=e.code;}
const jobs=gardenJobs(g.garden);add('parallel-garden-work',!second&&jobs.length===2?'CONFIRMED':'REGRESSION',{secondResidentResult:second??'ACCEPTED',plots:g.garden.plots.length,jobs:jobs.map(j=>({actorId:j.actorId,plotId:j.plotId}))},'Two per-bed leases; full cycle covered by advanced-garden.test.mjs; autonomous multi-day test open.');
add('typed-seed-stock',jobs.every(j=>j.seedKind==='typed'&&g.garden.advanced.seedStock[j.selectedCrop]>0)&&new Set(jobs.map(j=>j.selectedCrop)).size===2?'CONFIRMED':'REGRESSION',{seedCount:g.garden.seeds,freeSeeds:gardenFreeSeeds(g.garden),typed:g.garden.advanced.seedStock,selected:jobs.map(j=>j.selectedCrop)},'Typed lots reserve and consume the selected species. Legacy generic pool and seed purchasing remain open.');
// Race fixture: both residents at the fridge, exactly one valid recipe batch and two reserve units.
g.garden.advanced.jobs=[];g.garden.produce={tomato:1,onion:1,carrot:2};g.garden.stored=4;
for(const id of ['lea','tim']){g.people[id].contextId='cafe';g.localSpace.positions[id].tile={x:25,y:5};g.life.residents[id].hungerBase=95;}
gardenAct({type:'GARDEN_COOK_ENABLE',actorId:'world'});
gardenAct({type:'GARDEN_COOK_START',actorId:'lea',recipeId:'tomatoOnion'});
const before=JSON.stringify(g);let conflict=null;try{gardenAct({type:'GARDEN_COOK_START',actorId:'tim',recipeId:'tomatoOnion'});}catch(e){conflict=e.code;}
add('competing-meal-ingredients',conflict==='GARDEN_COOK_UNAVAILABLE'&&before===JSON.stringify(g)&&g.garden.stored===4?'CONFIRMED':'REGRESSION',{secondResidentResult:conflict,remaining:g.garden.stored,unchangedAfterDenial:before===JSON.stringify(g)},'One kitchen slot; separate finished meal inventory remains open.');
let premature=false;
for(let i=1;i<=4;i++){g.simMinute++;gardenAct({type:'GARDEN_COOK_STEP',actorId:'lea'});if(i<4&&g.garden.records.length)premature=true;}
add('cooking-duration',!premature&&g.garden.records.at(-1)?.type==='ATE'&&g.garden.stored===2&&!g.garden.cooking.session?'CONFIRMED':'REGRESSION',{recipeId:g.garden.records.at(-1)?.recipeId,minutes:4,premature,remaining:g.garden.stored},'Timed preparation and immediate consumption confirmed in a fixture. Separate serving, storage and equipment remain open.');
const visual=animationView({frame:{worldVersion:1,simMinute:480,residents:[{id:'lea',localTile:{x:1,y:1}}]},audit:{version:1,actors:{lea:{}}},layout:{},property:{items:{t:{kind:'toolbox',quantity:1,location:{kind:'CARRIED',id:'lea'}}}}});
add('real-object-visual',visual.lea.carry==='property-toolbox'?'CONFIRMED':'REGRESSION',{carry:visual.lea.carry},'Project future use poses only from confirmed actions.');
console.log(JSON.stringify(report,null,2));
if(report.probes.some(p=>p.status==='REGRESSION'||p.status==='REVIEW'))process.exitCode=1;
