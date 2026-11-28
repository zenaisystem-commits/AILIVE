#!/usr/bin/env node
/** Verify the productive operational dispatchers cannot silently return
 * to an unrestricted WorldStore argument. Complements runtime allowlists.
 */
import {readFileSync,existsSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const POLICY_PORTS_DIGEST='8144eb0dda80464305911963ded66530d396ec3d19969445c0fb223983bf35ae';
const rules=[
 {id:'market',file:'local-market-policy.mjs',fn:'dispatchLocalMarket',port:'marketPort',factory:'createMarketPort',
  allowExtra:['npc']},
 {id:'construction',file:'construction-policy.mjs',fn:'dispatchConstruction',port:'constructionPort',factory:'createConstructionPort',
  allowExtra:['npc','constructionControl']},
 {id:'supplier',file:'settlement-development.mjs',fn:'dispatchSupplierResponses',port:'supplierPort',factory:'createSupplierPort',
  allowExtra:['respondSupplier']},
 {id:'civicGreen',file:'civic-green-policy.mjs',fn:'dispatchCivicGreen',port:'civicGreenPort',factory:'createCivicGreenPort',allowExtra:['npc']},
 {id:'cottage',file:'cottage-policy.mjs',fn:'dispatchCottageSupply',port:'cottagePort',factory:'createCottagePort',allowExtra:['npc','cottageControl']},
 {id:'visitor',file:'external-visitor-policy.mjs',fn:'dispatchExternalInvitation',port:'visitorPort',factory:'createVisitorPort',allowExtra:['npc']},
 {id:'visitor',file:'external-visitor-policy.mjs',fn:'dispatchVisitorHostApproach',port:'visitorPort',factory:'createVisitorPort',allowExtra:['npc']},
 {id:'visitor',file:'external-visitor-policy.mjs',fn:'dispatchVisitorPeerContact',port:'visitorPort',factory:'createVisitorPort',allowExtra:['npc']},
 {id:'water',file:'house-supply-policy.mjs',fn:'dispatchWater',port:'waterPort',factory:'createWaterPort',allowExtra:['npc','waterControl']},
 {id:'catchment',file:'house-supply-policy.mjs',fn:'dispatchCatchmentDecision',port:'catchmentPort',factory:'createCatchmentPort',allowExtra:['npc','waterControl']},
 {id:'catchment',file:'house-supply-policy.mjs',fn:'dispatchWaterCatchment',port:'catchmentPort',factory:'createCatchmentPort',allowExtra:['npc','waterControl']},
 {id:'property',file:'house-supply-policy.mjs',fn:'dispatchProperty',port:'propertyPort',factory:'createPropertyPort',allowExtra:['npc']},
 {id:'foodSupply',file:'food-supply-policy.mjs',fn:'dispatchFoodSupply',port:'foodSupplyPort',factory:'createFoodSupplyPort',allowExtra:['npc']},
 {"id":"residentMeal","file":"resident-food-policy.mjs","fn":"dispatchResidentFood","port":"residentMealPort","factory":"createResidentMealPort","allowExtra":["npc"]},
 {"id":"cooking","file":"resident-food-policy.mjs","fn":"dispatchCookingProgress","port":"cookingPort","factory":"createCookingPort","allowExtra":["npc"]},
 {"id":"foodNeeds","file":"need-decisions.mjs","fn":"dispatchFoodNeeds","port":"foodNeedsPort","factory":"createFoodNeedsPort","allowExtra":["npc"]},
 {"id":"socialFood","file":"social-food-dispatch.mjs","fn":"dispatchSocialFood","port":"socialFoodPort","factory":"createSocialFoodPort","allowExtra":["npc"],"soft":"socialFoodSubmit"},
 {"id":"foodAid","file":"food-aid-policy.mjs","fn":"dispatchFoodAid","port":"foodAidPort","factory":"createFoodAidPort","allowExtra":["npc"],"soft":"foodAidSubmit"},
 {"id":"livelihood","file":"livelihood-policy.mjs","fn":"dispatchLivelihood","port":"livelihoodPort","factory":"createLivelihoodPort","allowExtra":["npc","livelihoodControl"]},
 {"id":"livelihoodOffers","file":"livelihood-policy.mjs","fn":"refreshLivelihoodOffers","port":"livelihoodOffersPort","factory":"createLivelihoodOffersPort","allowExtra":["livelihoodControl"]},
 {"id":"garden","file":"garden-policy.mjs","fn":"dispatchGarden","port":"gardenPort","factory":"createGardenPort","allowExtra":["npc"]},
 {"id":"gardenExport","file":"garden-policy.mjs","fn":"dispatchGardenExport","port":"gardenExportPort","factory":"createGardenExportPort","allowExtra":["npc"]},
 {"id":"maintenance","file":"maintenance-policy.mjs","fn":"dispatchMaintenance","port":"maintenancePort","factory":"createMaintenancePort","allowExtra":["npc","toolControl"]},
 {"id":"workContinuation","file":"work-continuation-policy.mjs","fn":"dispatchWorkContinuations","port":"workContinuationPort","factory":"createWorkContinuationPort","allowExtra":["npc"]},
 {"id":"workshop","file":"workshop-initiative-policy.mjs","fn":"dispatchWorkshopInitiatives","port":"workshopPort","factory":"createWorkshopPort","allowExtra":["npc"]},
 {"id":"furnishing","file":"furnishing-policy.mjs","fn":"dispatchFurnishings","port":"furnishingPort","factory":"createFurnishingPort","allowExtra":["npc","furnishingDelivery"]},
 {"id":"furnishingUse","file":"furnishing-policy.mjs","fn":"dispatchFurnishingUses","port":"furnishingUsePort","factory":"createFurnishingUsePort","allowExtra":["npc","furnishingUseObserve"]},
 {"id":"residencyDiscussion","file":"residency-prospect-policy.mjs","fn":"dispatchResidencyDiscussion","port":"residencyDiscussionPort","factory":"createResidencyDiscussionPort","allowExtra":["npc"]},
 {"id":"residencyDecision","file":"residency-prospect-policy.mjs","fn":"dispatchResidencyDecisions","port":"residencyDecisionPort","factory":"createResidencyDecisionPort","allowExtra":["npc"]}
];
function methodSection(src,fn){
 const marker=`export function ${fn}(`,i=src.indexOf(marker);
 if(i<0)return null;
 const next=src.indexOf('\nexport function ',i+marker.length);
 return src.slice(i,next<0?undefined:next);
}
export function checkOperationalPorts(root=ROOT){
 const errors=[],seen={};
 let rights;
 try{
  const policy=JSON.parse(readFileSync(join(root,'architecture/policies/operational-port-scopes.json'),'utf8'));
  const digest=createHash('sha256').update(JSON.stringify(policy.ports)).digest('hex');
  if(policy.schemaVersion!==1||digest!==POLICY_PORTS_DIGEST||policy.security?.unknownMethods!=='DENY'||
     policy.security?.unknownCommands!=='DENY'||policy.security?.settingsCannotGrantRights!==true||
     policy.security?.canonicalValidation!=='REQUIRED')throw Error('POLICY_INVALID');
  rights=policy.ports;
 }
 catch{return {errors:['OPERATIONAL_POLICY_INVALID'],seen};}
 const server=readFileSync(join(root,'simulation/sandbox-web/server.mjs'),'utf8');
 if(!server.includes('operational-world-ports.mjs'))errors.push('OPERATIONAL_HOST_IMPORT_MISSING');
 for(const spec of rules){
  const srcPath=join(root,'simulation/sandbox-web',spec.file);
  if(!existsSync(srcPath)){errors.push(`OPERATIONAL_LEAF_MISSING: ${spec.id}`);continue;}
  const section=methodSection(readFileSync(srcPath,'utf8'),spec.fn);
  if(!section){errors.push(`OPERATIONAL_DISPATCHER_MISSING: ${spec.id}`);continue;}
  const methods=[...new Set([...section.matchAll(/\b(?:world|w)\s*\?*\.\s*([A-Za-z_$][\w$]*)/g)].map(m=>m[1]))].sort();
  seen[spec.fn]=methods;
  const allowed=new Set([...rights[spec.id].reads,...spec.allowExtra]);
  for(const method of methods)if(!allowed.has(method))errors.push(`OPERATIONAL_ILLEGAL_ACCESS: ${spec.id} -> ${method}`);
  // Direct resident-method calls are a separate contract from world.npc itself.
  // This deliberately checks simple direct calls only; helper aliases and
  // dynamic dispatch still require behavioral coverage through the actual port.
  const actorMethods=[...new Set([...section.matchAll(/\b(?:world|w)\s*\?*\.\s*npc\s*\([^()\n]*\)\s*\?*\.\s*([A-Za-z_$][\w$]*)/g)].map(m=>m[1]))];
  const actorAllowed=new Set([...rights[spec.id].actorReads,...(rights[spec.id].actorCommands.length?['submit']:[])]);
  for(const method of actorMethods)if(!actorAllowed.has(method))errors.push(`OPERATIONAL_ILLEGAL_ACTOR_ACCESS: ${spec.id} -> ${method}`);
  const calls=[...server.matchAll(new RegExp(`\\b${spec.fn}\\s*\\(\\s*([^,)]*)`, 'g'))];
  if(!server.includes(`const ${spec.port}=${spec.factory}(world);`)||!calls.length||
     calls.some(call=>call[1].trim()!==spec.port))errors.push(`OPERATIONAL_HOST_BYPASS: ${spec.id}`);
  if(spec.soft){
   const bound=`const ${spec.soft}=createFoodSoftSubmit(${spec.port});`;
   if(!server.includes(bound)||calls.some(call=>!new RegExp(`^${spec.fn}\\s*\\(\\s*${spec.port}\\s*,\\s*${spec.soft}\\s*(?:,|\\))`).test(server.slice(call.index))))errors.push(`OPERATIONAL_CALLBACK_BYPASS: ${spec.id}`);
  }
 }
 const forbiddenImport=/\b(?:import\s*\{[^}]*\bcreate(?:Market|Construction|Supplier|CivicGreen|Cottage|Visitor|Water|Catchment|Property|FoodSupply)Port\b[^}]*\}\s*from\s*['"]\.\/operational-world-ports\.mjs['"])/g;
 const imports=[...server.matchAll(forbiddenImport)];
 if(!imports.length)errors.push('OPERATIONAL_HOST_FACTORY_MISSING');
 return {errors,seen};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const report=checkOperationalPorts();
 if(report.errors.length){console.error(report.errors.join('\n'));process.exitCode=1;}
 else console.log('Operational ports OK: twenty-nine dispatchers are scoped.');
}
