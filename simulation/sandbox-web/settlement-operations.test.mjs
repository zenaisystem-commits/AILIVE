import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {projectSettlementOperations,projectRoleEvidence} from './settlement-operations.mjs';
import {GROCERY_BLUEPRINT_ID,MARKET_BLUEPRINT_ID,blueprintById,constructionSite,constructionProposal,buildingMarketSite} from '../dist/core/construction-catalog.js';
import {prepareConstructionAction} from '../dist/core/domain-construction.js';
import {openBuildingMarket} from '../dist/core/domain-local-market.js';
import {availableConstructionParcels} from './construction-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {constructionNeeds} from './settlement-needs.mjs';
import {marketRestockEvidence,marketRestockRequests} from "./local-market-policy.mjs";

test('the canonical grocery has real cost, larger stock, reachable internal anchors and one staff slot',()=>{
 const r=blueprintById(GROCERY_BLUEPRINT_ID),s=constructionSite(r,{x:2,y:35});
 assert.equal(r.costCents,21600);assert.equal(r.materials.planks,18);assert.equal(r.workMinutes,240);
 const b={id:'shop',blueprintId:r.id,footprint:s};const site=buildingMarketSite(b);
 assert.equal(site.stockCapacity,16);assert.equal(buildingMarketSite({...b,blueprintId:MARKET_BLUEPRINT_ID}).stockCapacity,8);
 for(const p of [site.seller,site.counter,site.delivery])assert.ok(!s.wallTiles.some(t=>t.x===p.x&&t.y===p.y));
 const state={};openBuildingMarket(state,b);assert.deepEqual(state.localMarket.stalls.shop.stock,{bread:0,apple:0});
 assert.deepEqual(state.localMarket.wallets,{});
});
test('a grocery satisfies the existing retail construction need without an automatic duplicate stall',()=>{
 const history=[['PICKED_UP','apple',550],['DELIVERED','apple',590],['PICKED_UP','bread',610],['DELIVERED','bread',660]].map(([kind,food,minute])=>({kind,food,minute,actorId:'lea'}));
 const life={supply:{history}};
 assert.ok(constructionNeeds(null,null,null,670,life).some(n=>n.blueprintId===MARKET_BLUEPRINT_ID));
 assert.ok(!constructionNeeds(null,null,{structures:{shop:{blueprintId:GROCERY_BLUEPRINT_ID}}},670,life).some(n=>n.blueprintId===MARKET_BLUEPRINT_ID));
});
test('the real Alpha read endpoint reports actual commissions without fabricating jobs or buildings',async()=>{
 const token='operations-read-only-test-token';const app=createSandboxServer({databaseFile:':memory:',port:0,token,layoutRevision:'P07',autoTickMs:0});
 try{
  const port=await app.start();const world=app.world,before=world.verify();
  const response=await fetch(`http://127.0.0.1:${port}/api/settlement/operations`,{headers:{Authorization:`Bearer ${token}`,Connection:'close'}});
  assert.equal(response.status,200);const {operations:o}=await response.json();
  assert.equal(o.worldVersion,world.frame().worldVersion);assert.deepEqual(o.facilities,[]);
  assert.equal(o.labor.residentCount,6);assert.equal(o.labor.formalEmployment,'CONSENT_FUNDED_RETAIL_SHIFTS');
  assert.equal(o.labor.commissions.availableOffers,world.livelihoodState().availableOffers);
  assert.equal(o.labor.commissions.concurrentOrderLimit,1);assert.equal(o.labor.retail.staffSlots,0);
  const parcels=availableConstructionParcels(houseLayout('P07').HOUSE_LAYOUT,world.constructionState(),blueprintById(GROCERY_BLUEPRINT_ID),world);
  assert.ok(!parcels.some(p=>p.id==='brunnenweg'));assert.ok(parcels.some(p=>p.id==='osthof'));
  assert.deepEqual(o.civic.city,{surveyedDistricts:0,builtSurveyedParcels:0,activeSurveyedProjects:0});
  assert.equal(o.civic.leadership,null);
  const denied=await fetch(`http://127.0.0.1:${port}/api/settlement/operations`,{headers:{Connection:'close'}});
  assert.equal(denied.status,401);
  assert.deepEqual(world.verify(),before);
 }finally{await app.stop();}
});
test('two retail buildings expose separate stock and shift capacity, not new employment contracts',()=>{
 const buildings=Object.fromEntries([[MARKET_BLUEPRINT_ID,'stall'],[GROCERY_BLUEPRINT_ID,'shop']].map(([blueprintId,id],i)=>[id,{id,blueprintId,label:id,footprint:{x:2+i*10,y:35},storage:{id:`${id}-store`}}]));
 const state={construction:{structures:buildings},simMinute:600};
 for(const b of Object.values(buildings))openBuildingMarket(state,b);
 state.localMarket.stalls.stall.stock.bread=2;state.localMarket.stalls.stall.shift={personId:'lea',acceptedAt:590,openedAt:595};
 const world={frame:()=>({worldVersion:10,simMinute:600,residents:[{id:'lea'}]}),constructionState:()=>state.construction,localMarketState:()=>state.localMarket,
  livelihoodState:()=>null,marketSellerPresent:id=>id==='stall',propertyState:()=>({storages:{'stall-store':{},'shop-store':{}}})};
 const o=projectSettlementOperations(world);assert.equal(o.facilities.length,2);
 assert.equal(o.labor.retail.staffSlots,2);assert.equal(o.labor.retail.assignedStaff,1);assert.equal(o.labor.retail.openBusinesses,1);
 assert.equal(o.labor.retail.voluntaryShiftOpportunities,null);
 assert.equal(o.facilities.find(b=>b.id==='shop').services.find(s=>s.kind==='FOOD_RETAIL').status,'EMPTY');
 assert.equal(o.facilities.find(b=>b.id==='stall').services.find(s=>s.kind==='FOOD_RETAIL').staffingStatus,'SHIFT_ASSIGNED');
 assert.ok(!JSON.stringify(o).includes('"lea"'));
});

 test('new grocery cannot reserve a canonical well even when the UI is bypassed',()=>{
 const recipe=blueprintById(GROCERY_BLUEPRINT_ID),supplier='trade-0123456789abcdef01234567';
 const proposal=constructionProposal(recipe,'brunnenweg',supplier);
 const state={people:{lea:{}},property:{},household:{},life:{schemaVersion:2,supply:{depot:{x:10,y:37}}},
  water:{config:{well:{x:32,y:38},tank:{x:57,y:5}}},
  communityConsent:{proposals:{[proposal.proposalId]:{id:proposal.proposalId,summary:proposal.summary,areaId:'courtyard-commons',status:'APPROVED',electorate:['lea'],votes:{lea:'YES'}}}},
  localSpace:{config:{schemaVersion:9,autonomy:{},zones:[]}}};
 assert.throws(()=>prepareConstructionAction(state,{type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId:proposal.proposalId}),/CONSTRUCTION_SUPPLY_STATION_COLLISION/);
});

test('urban foundation connects real residents, desks, admission, business and cash without creating offices or taxes',async()=>{
 const token='urban-foundation-read-test';const app=createSandboxServer({databaseFile:':memory:',port:0,token,layoutRevision:'P07',enableGovernance:true,foundingDraw:0,autoTickMs:0});
 try{
  const port=await app.start(),world=app.world,before=world.verify();
  const url=`http://127.0.0.1:${port}/api/settlement/urban-foundation`;
  const denied=await fetch(url,{headers:{Connection:'close'}});assert.equal(denied.status,401);
  const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`,Connection:'close'}});
  assert.equal(response.status,200);const {urbanFoundation:o}=await response.json();
  assert.equal(o.worldVersion,world.frame().worldVersion);assert.equal(o.population.residents,6);
  assert.equal(o.population.foundingResidents,6);assert.equal(o.population.laterResidents,0);
  assert.equal(o.administration.leadership.leaderId,world.governanceState().leaderId);
  assert.equal(o.administration.foundingResidentsWithDesk,6);assert.equal(o.administration.additionalOffices.count,0);
  assert.equal(o.administration.administrativeWorkstations.confirmedCount,null);
  assert.equal(o.economy.fiscal.householdCashCents,world.householdState().balanceCents);
  assert.equal(o.economy.fiscal.municipalSpendableCents,null);assert.equal(o.economy.fiscal.taxes.receiptsCents,null);
  assert.equal(o.administration.foundersAreNotReservedForAdministration,true);
  assert.equal(o.administration.officesAreNotFounderExclusive,true);
  assert.equal(o.livelihoods.residents.length,6);
  assert.ok(o.livelihoods.residents.every(r=>r.administrativeAppointment===null));
  assert.equal(o.livelihoods.garden.plots,world.gardenState().plots.length);
  assert.equal(o.growth.employmentOrBusinessDoesNotGrantAdmission,true);
  assert.deepEqual(o.economy.restock.rows,[]);assert.equal(o.growth.automaticAdmission,false);
  assert.deepEqual(world.verify(),before);
 }finally{await app.stop();}
});

test('restock reasons expose all current gates and preserve the original dispatch contract',()=>{
 const building={id:'shop',blueprintId:GROCERY_BLUEPRINT_ID,footprint:{x:46,y:35}};
 const state={construction:{structures:{shop:building}}};openBuildingMarket(state,building);
 const world={constructionState:()=>state.construction,localMarketState:()=>state.localMarket};
 const life={fridge:{stock:{bread:3,apple:6}},supply:{remaining:{bread:4,apple:0},depot:{x:10,y:37}}};
 let rows=marketRestockEvidence(world,life);
 assert.deepEqual(rows.find(r=>r.food==='bread').reasons,['HOUSEHOLD_RESERVE','NO_FUNDED_CUSTOMER']);
 assert.deepEqual(rows.find(r=>r.food==='apple').reasons,['DEPOT_EMPTY','NO_FUNDED_CUSTOMER']);
 assert.deepEqual(marketRestockRequests(world,life),[]);
 life.fridge.stock.bread=4;state.localMarket.wallets.buyer={balanceCents:225};
 rows=marketRestockEvidence(world,life);assert.equal(rows.find(r=>r.food==='bread').eligible,true);
 assert.deepEqual(marketRestockRequests(world,life),[{food:'bread',marketId:'shop',stock:0,distance:40}]);
 state.localMarket.stalls.shop.stock.bread=3;assert.deepEqual(marketRestockEvidence(world,life).find(r=>r.food==='bread').reasons,['STOCK_ABOVE_REORDER_POINT']);
 assert.deepEqual(marketRestockRequests(world,life),[]);
});

 test('founding and later residents have independent observed activities, no automatic profession or office',()=>{
 const work={orders:[{actorId:'founder',source:'garden',phase:'TEND',siteId:'garden:1'}],receipts:[
 {actorId:'founder',source:'garden',phase:'PICKED',quantity:4},
 {actorId:'founder',source:'garden',phase:'STORED',quantity:4},
 {actorId:'newcomer',source:'workshop',phase:'COMPLETED',quantity:1}]};
 const rows=projectRoleEvidence([{id:'founder'},{id:'newcomer'},{id:'other'}],['founder','other'],work,{wallets:{newcomer:{sales:2}}},'other');
 assert.equal(rows[0].retainedEvidence.harvestUnits,4);assert.equal(rows[0].retainedEvidence.gardenStages,2);
 assert.equal(rows[0].activeTasks[0].source,'garden');assert.equal(rows[1].founder,false);
 assert.equal(rows[1].observedRetailSales,2);assert.equal(rows[1].retainedEvidence.workshopCompletions,1);
 assert.equal(rows[2].currentMandate,'LEADERSHIP');assert.ok(rows.every(r=>r.administrativeAppointment===null));
 assert.equal(rows[2].retainedEvidence.gardenStages,0);
 });
