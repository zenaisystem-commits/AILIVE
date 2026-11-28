import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {checkOperationalPorts} from './check-operational-ports.mjs';
const root=resolve(import.meta.dirname,'..');
const policy=readFileSync(join(root,'architecture/policies/operational-port-scopes.json'),'utf8');
const put=(r,n,s)=>{const p=join(r,n);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,s);};
function temp(testCase){
 const r=mkdtempSync(join(tmpdir(),'alw-operational-'));
 try{
  put(r,'architecture/policies/operational-port-scopes.json',policy);
  put(r,'simulation/sandbox-web/server.mjs',`import {createMarketPort,createConstructionPort,createSupplierPort,createCivicGreenPort,createCottagePort,createVisitorPort,createWaterPort,createCatchmentPort,createPropertyPort,createFoodSupplyPort} from './operational-world-ports.mjs';
const marketPort=createMarketPort(world); const constructionPort=createConstructionPort(world); const supplierPort=createSupplierPort(world);
const civicGreenPort=createCivicGreenPort(world); const cottagePort=createCottagePort(world); const visitorPort=createVisitorPort(world);
const waterPort=createWaterPort(world); const catchmentPort=createCatchmentPort(world); const propertyPort=createPropertyPort(world); const foodSupplyPort=createFoodSupplyPort(world);
dispatchWater(waterPort); dispatchCatchmentDecision(catchmentPort); dispatchWaterCatchment(catchmentPort); dispatchProperty(propertyPort); dispatchFoodSupply(foodSupplyPort);
const residentMealPort=createResidentMealPort(world); const foodNeedsPort=createFoodNeedsPort(world); const cookingPort=createCookingPort(world); const socialFoodPort=createSocialFoodPort(world); const foodAidPort=createFoodAidPort(world); const socialFoodSubmit=createFoodSoftSubmit(socialFoodPort); const foodAidSubmit=createFoodSoftSubmit(foodAidPort); dispatchResidentFood(residentMealPort); dispatchCookingProgress(cookingPort); dispatchFoodNeeds(foodNeedsPort); dispatchSocialFood(socialFoodPort,socialFoodSubmit); dispatchFoodAid(foodAidPort,foodAidSubmit); const livelihoodPort=createLivelihoodPort(world); const livelihoodOffersPort=createLivelihoodOffersPort(world); const gardenPort=createGardenPort(world); const gardenExportPort=createGardenExportPort(world); const maintenancePort=createMaintenancePort(world); const workContinuationPort=createWorkContinuationPort(world); const workshopPort=createWorkshopPort(world); dispatchLivelihood(livelihoodPort); refreshLivelihoodOffers(livelihoodOffersPort); dispatchGarden(gardenPort); dispatchGardenExport(gardenExportPort); dispatchMaintenance(maintenancePort); dispatchWorkContinuations(workContinuationPort); dispatchWorkshopInitiatives(workshopPort); const furnishingPort=createFurnishingPort(world); const furnishingUsePort=createFurnishingUsePort(world); const residencyDiscussionPort=createResidencyDiscussionPort(world); const residencyDecisionPort=createResidencyDecisionPort(world); dispatchFurnishings(furnishingPort); dispatchFurnishingUses(furnishingUsePort); dispatchResidencyDiscussion(residencyDiscussionPort); dispatchResidencyDecisions(residencyDecisionPort); dispatchLocalMarket(marketPort); dispatchConstruction(constructionPort); dispatchSupplierResponses(supplierPort); dispatchCivicGreen(civicGreenPort); dispatchCottageSupply(cottagePort); dispatchExternalInvitation(visitorPort); dispatchVisitorHostApproach(visitorPort); dispatchVisitorPeerContact(visitorPort);`);
  put(r,'simulation/sandbox-web/local-market-policy.mjs','export function dispatchLocalMarket(world){world.frame();world.npc("mia");}');
  put(r,'simulation/sandbox-web/construction-policy.mjs','export function dispatchConstruction(world){world.frame();world.constructionControl({});}');
  put(r,'simulation/sandbox-web/settlement-development.mjs','export function dispatchSupplierResponses(world){world.frame();world.respondSupplier({});}');
  put(r,'simulation/sandbox-web/civic-green-policy.mjs','export function dispatchCivicGreen(world){world.frame();}');
  put(r,'simulation/sandbox-web/cottage-policy.mjs','export function dispatchCottageSupply(world){world.cottageControl({});}');
  put(r,'simulation/sandbox-web/external-visitor-policy.mjs','export function dispatchExternalInvitation(world){world.frame();}\nexport function dispatchVisitorHostApproach(world){world.frame();}\nexport function dispatchVisitorPeerContact(world){world.frame();}');
  put(r,'simulation/sandbox-web/house-supply-policy.mjs','export function dispatchWater(w){w.waterControl({});}\nexport function dispatchCatchmentDecision(world){world.frame();}\nexport function dispatchWaterCatchment(w){w.frame();}\nexport function dispatchProperty(w){w.propertyState();}');
  put(r,'simulation/sandbox-web/food-supply-policy.mjs','export function dispatchFoodSupply(world){world.lifeState();}');
  put(r,'simulation/sandbox-web/resident-food-policy.mjs',"export function dispatchResidentFood(world){world.frame();}\nexport function dispatchCookingProgress(world){world.frame();}");
  put(r,'simulation/sandbox-web/need-decisions.mjs',"export function dispatchFoodNeeds(world){world.frame();}");
  put(r,'simulation/sandbox-web/social-food-dispatch.mjs',"export function dispatchSocialFood(world){world.frame();}");
  put(r,'simulation/sandbox-web/food-aid-policy.mjs',"export function dispatchFoodAid(world){world.frame();}");
  put(r,'simulation/sandbox-web/livelihood-policy.mjs',"export function dispatchLivelihood(world){world.frame();}\nexport function refreshLivelihoodOffers(world){world.frame();}");
  put(r,'simulation/sandbox-web/garden-policy.mjs',"export function dispatchGarden(world){world.frame();}\nexport function dispatchGardenExport(world){world.frame();}");
  put(r,'simulation/sandbox-web/maintenance-policy.mjs',"export function dispatchMaintenance(world){world.frame();}");
  put(r,'simulation/sandbox-web/work-continuation-policy.mjs',"export function dispatchWorkContinuations(world){world.frame();}");
  put(r,'simulation/sandbox-web/workshop-initiative-policy.mjs',"export function dispatchWorkshopInitiatives(world){world.frame();}");
  put(r,'simulation/sandbox-web/furnishing-policy.mjs',"export function dispatchFurnishings(world){world.frame();}\nexport function dispatchFurnishingUses(world){world.frame();}");
  put(r,'simulation/sandbox-web/residency-prospect-policy.mjs',"export function dispatchResidencyDiscussion(world){world.frame();}\nexport function dispatchResidencyDecisions(world){world.frame();}");
  testCase(r);
 }finally{rmSync(r,{recursive:true,force:true});}
}
test('real operational dispatcher wiring passes',()=>assert.deepEqual(checkOperationalPorts(root).errors,[]));
test('cross-branch mutation is rejected by source check',()=>temp(r=>{
 put(r,'simulation/sandbox-web/local-market-policy.mjs','export function dispatchLocalMarket(world){world.constructionControl({});}');
 assert.ok(checkOperationalPorts(r).errors.includes('OPERATIONAL_ILLEGAL_ACCESS: market -> constructionControl'));
}));
test('unbounded raw world dispatcher call is rejected',()=>temp(r=>{
 const host=readFileSync(join(r,'simulation/sandbox-web/server.mjs'),'utf8').replace('dispatchConstruction(constructionPort)','dispatchConstruction(world)');
 put(r,'simulation/sandbox-web/server.mjs',host);
 assert.ok(checkOperationalPorts(r).errors.includes('OPERATIONAL_HOST_BYPASS: construction'));
}));
test('file edits cannot silently expand operational policy',()=>temp(r=>{
 const v=JSON.parse(policy);v.ports.supplier.controlCommands.push('CONSTRUCTION_COMPLETE');
 put(r,'architecture/policies/operational-port-scopes.json',JSON.stringify(v));
 assert.ok(checkOperationalPorts(r).errors.includes('OPERATIONAL_POLICY_INVALID'));
}));

test('all new production dispatch call sites reject raw world',()=>temp(r=>{
 const p='simulation/sandbox-web/server.mjs',host=readFileSync(join(r,p),'utf8');
 for(const [fn,port,branch] of [['dispatchCivicGreen','civicGreenPort','civicGreen'],['dispatchCottageSupply','cottagePort','cottage'],['dispatchExternalInvitation','visitorPort','visitor'],['dispatchVisitorHostApproach','visitorPort','visitor'],['dispatchVisitorPeerContact','visitorPort','visitor']]){
  put(r,p,host.replace(`${fn}(${port})`,`${fn}(world)`));
  assert.ok(checkOperationalPorts(r).errors.includes(`OPERATIONAL_HOST_BYPASS: ${branch}`));
 }
}));

test('an additional aliased or wrong-port invocation cannot evade the wiring guard',()=>temp(r=>{
 const p='simulation/sandbox-web/server.mjs',host=readFileSync(join(r,p),'utf8');
 put(r,p,host+'\ndispatchVisitorPeerContact ( aliasWorld );');
 assert.ok(checkOperationalPorts(r).errors.includes('OPERATIONAL_HOST_BYPASS: visitor'));
}));

test('all five supply host entrypoints reject bypass and w alias is checked',()=>temp(r=>{
 const p='simulation/sandbox-web/server.mjs',host=readFileSync(join(r,p),'utf8');
 assert.deepEqual(checkOperationalPorts(r).errors,[]);
 for(const [fn,branch] of [['dispatchWater','water'],['dispatchCatchmentDecision','catchment'],['dispatchWaterCatchment','catchment'],['dispatchProperty','property'],['dispatchFoodSupply','foodSupply']]){
  put(r,p,host.replace(`${fn}(${branch}Port)`,`${fn}(world)`));
  assert.ok(checkOperationalPorts(r).errors.includes(`OPERATIONAL_HOST_BYPASS: ${branch}`));
 }
 put(r,p,host);
 put(r,'simulation/sandbox-web/house-supply-policy.mjs','export function dispatchWater(w){w.householdControl({});}\nexport function dispatchCatchmentDecision(w){}\nexport function dispatchWaterCatchment(w){}\nexport function dispatchProperty(w){}');
 assert.ok(checkOperationalPorts(r).errors.includes('OPERATIONAL_ILLEGAL_ACCESS: water -> householdControl'));
}));

test('food dispatcher first arguments and both callback bindings are fail-closed',()=>temp(r=>{
 const p='simulation/sandbox-web/server.mjs',host=readFileSync(join(r,p),'utf8');
 for(const [fn,branch] of [['dispatchResidentFood','residentMeal'],['dispatchCookingProgress','cooking'],['dispatchFoodNeeds','foodNeeds'],['dispatchSocialFood','socialFood'],['dispatchFoodAid','foodAid']]){
  put(r,p,host.replace(`${fn}(${branch}Port`,`${fn}(world`));
  assert.ok(checkOperationalPorts(r).errors.includes(`OPERATIONAL_HOST_BYPASS: ${branch}`));
 }
 for(const branch of ['socialFood','foodAid']){
  for(const changed of [host.replace(`${branch}Port,${branch}Submit`,`${branch}Port,submitSoft`),host.replace(`${branch}Port,${branch}Submit`,`${branch}Port,${branch}SubmitUnsafe`),host.replace(`createFoodSoftSubmit(${branch}Port)`,`createFoodSoftSubmit(world)`)]){
   put(r,p,changed);assert.ok(checkOperationalPorts(r).errors.includes(`OPERATIONAL_CALLBACK_BYPASS: ${branch}`));
  }
 }
}));

test('all seven work dispatcher bindings reject a raw world argument',()=>temp(r=>{
 const p='simulation/sandbox-web/server.mjs',host=readFileSync(join(r,p),'utf8');
 for(const [fn,branch] of [['dispatchLivelihood','livelihood'],['refreshLivelihoodOffers','livelihoodOffers'],['dispatchGarden','garden'],['dispatchGardenExport','gardenExport'],['dispatchMaintenance','maintenance'],['dispatchWorkContinuations','workContinuation'],['dispatchWorkshopInitiatives','workshop']]){
  put(r,p,host.replace(`${fn}(${branch}Port`,`${fn}(world`));
  assert.ok(checkOperationalPorts(r).errors.includes(`OPERATIONAL_HOST_BYPASS: ${branch}`));
 }
}));

test('all four furnishing and residency dispatchers reject a raw world argument',()=>temp(r=>{
 const p='simulation/sandbox-web/server.mjs',host=readFileSync(join(r,p),'utf8');
 for(const [fn,branch] of [['dispatchFurnishings','furnishing'],['dispatchFurnishingUses','furnishingUse'],['dispatchResidencyDiscussion','residencyDiscussion'],['dispatchResidencyDecisions','residencyDecision']]){
  put(r,p,host.replace(`${fn}(${branch}Port`,`${fn}(world`));
  assert.ok(checkOperationalPorts(r).errors.includes(`OPERATIONAL_HOST_BYPASS: ${branch}`));
 }
}));


test('direct resident-method calls must be allowed by the actor read contract',()=>temp(r=>{
 const p='simulation/sandbox-web/maintenance-policy.mjs';
 put(r,p,'export function dispatchMaintenance(w){w.npc(actor.id).personality();w.npc(actor.id).submit({});}');
 assert.deepEqual(checkOperationalPorts(r).errors,[]);
 put(r,p,'export function dispatchMaintenance(w){w.npc(actor.id).recall({});}');
 assert.ok(checkOperationalPorts(r).errors.includes('OPERATIONAL_ILLEGAL_ACTOR_ACCESS: maintenance -> recall'));
}));
