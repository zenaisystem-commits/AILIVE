/** Read-only compatibility gate. Runs BEFORE opening the writable WorldStore.
 * Full canonical seed comparison, not just a revision string or untrusted hash.
 * An explicit different layout NEVER migrates, repositions or resets a saved world.
 */
import {existsSync} from 'node:fs';
import {inspectWorldMetadata} from '../adapters/world-metadata.mjs';
import {canonical} from '../dist/core/canonical.js';
import {makeHouseSeed,WORLD_ID} from './house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from './settlement-layout.mjs';
import {houseLayout,HOUSE_LAYOUTS} from './layout-registry.mjs';

export function selectHouseRuntime(databaseFile,personalitySeed=17,scenarioId='everyday',requestedLayout,requestedMemoryRule,requestedAutonomyVersion,furnishingPhysics=false,taskContinuity=false,basketSupply=false,scarcity=false,infrastructure=false){
 if(typeof infrastructure!=='boolean'||infrastructure&&(!basketSupply||scarcity||scenarioId!=='everyday'))throw new TypeError('INVALID_INFRASTRUCTURE_SEED');
 if(typeof scarcity!=='boolean'||scarcity&&(!basketSupply||scenarioId!=='everyday'))throw new TypeError('INVALID_SCARCITY_SEED');
 const applyResearch=seed=>{
  if(scarcity)seed.localSpace.houseProfile.foodDepot.opening={bread:2,apple:2};
  if(infrastructure){
   // Fixed open-air service anchor, not a new building or runtime relocation.
   const c=seed.localSpace,d=c.houseProfile.foodDepot,site={x:46,y:37};
   const protectedTiles=[...HOUSE_LAYOUT.points,...HOUSE_LAYOUT.doors,HOUSE_WATER_CONFIG.well,{x:49,y:36}];
   const same=(a,b)=>a.x===b.x&&a.y===b.y;
   const yard=t=>c.zones.some(r=>r.contextId==='park'&&t.x>=r.x&&t.x<r.x+r.w&&t.y>=r.y&&t.y<r.y+r.h);
   const clear=t=>yard(t)&&!c.blocked.some(p=>same(p,t))&&!protectedTiles.some(p=>same(p,t))&&!HOUSE_LAYOUT.furniture.some(f=>t.x>=f.x&&t.x<f.x+f.w&&t.y>=f.y&&t.y<f.y+f.h);
   // Require the anchor plus its complete interaction neighbourhood to be clear.
   if(!Array.from({length:9},(_,i)=>({x:site.x+i%3-1,y:site.y+Math.floor(i/3)-1})).every(clear))throw Error('INFRASTRUCTURE_SITE_NOT_CLEAR');
   Object.assign(d,site);
  }
  return seed;
 };
 if(requestedAutonomyVersion!==undefined&&![1,2,3].includes(requestedAutonomyVersion))throw new TypeError('UNKNOWN_AUTONOMY_VERSION');
 if(typeof taskContinuity!=='boolean')throw new TypeError('INVALID_TASK_CONTINUITY');
 if(typeof basketSupply!=='boolean'||basketSupply&&(!taskContinuity||requestedLayout!=='P07'||requestedMemoryRule!==4||requestedAutonomyVersion!==3||!furnishingPhysics))throw new TypeError('INVALID_BASKET_RESEARCH_SEED');
 if(requestedLayout!==undefined)houseLayout(requestedLayout);
 if(requestedMemoryRule!==undefined&&![3,4].includes(requestedMemoryRule))throw new TypeError('UNKNOWN_MEMORY_RULE_VERSION');
 const fresh=()=>{const layoutId=requestedLayout??'P06',seed=makeHouseSeed(personalitySeed,scenarioId,4,requestedMemoryRule??3,layoutId,requestedAutonomyVersion??1,furnishingPhysics,taskContinuity);if(basketSupply)seed.localSpace.autonomy.basketSupply=1;return {seed:applyResearch(seed),layoutId,module:houseLayout(layoutId),resumed:false};};
 if(databaseFile===':memory:'||!existsSync(databaseFile))return fresh();
 const {seedJson}=inspectWorldMetadata(databaseFile,WORLD_ID,{requireSeed:true});
 // The seed decides the rule on resume. The new-world default never upgrades
 // an old journal or its profile marker; canonical comparison remains strict.
 const savedAutonomy=JSON.parse(seedJson).localSpace?.autonomy,savedContinuity=savedAutonomy?.taskContinuity;
 if(savedAutonomy?.basketSupply!==(basketSupply?1:undefined))throw Error('WORLD_SEED_MISMATCH: basket research seed does not match');
 if(savedContinuity!==undefined&&savedContinuity!==1)throw new Error('WORLD_SEED_MISMATCH: unsupported task continuity');
 for(const layoutId of Object.keys(HOUSE_LAYOUTS))for(const [nav,mem] of [[4,4],[4,3],[4,1],[3,3],[2,3]])for(const auto of (mem===4?[1,2,3]:[1,2]))for(const physics of (layoutId==='P07'?[false,true]:[false])){
   if(savedContinuity===1&&auto!==3)continue;
   const seed=makeHouseSeed(personalitySeed,scenarioId,nav,mem,layoutId,auto,physics,savedContinuity===1);
   if(basketSupply){if(layoutId!=='P07'||mem!==4||auto!==3||!physics||savedContinuity!==1)continue;seed.localSpace.autonomy.basketSupply=1;}
   if(seedJson!==canonical(applyResearch(seed)))continue;
   if(requestedLayout&&requestedLayout!==layoutId)throw new Error('LAYOUT_TRANSITION_REQUIRES_APPROVAL: topology migration is blocked; saved world unchanged');
   if(requestedMemoryRule!==undefined&&seed.memory?.ruleVersion!==requestedMemoryRule)throw new Error('MEMORY_RULE_TRANSITION_REQUIRES_APPROVAL: saved world unchanged');
   if(requestedAutonomyVersion!==undefined&&auto!==requestedAutonomyVersion)throw new Error('AUTONOMY_TRANSITION_REQUIRES_APPROVAL: saved world unchanged');
   return {seed,layoutId,module:houseLayout(layoutId),resumed:true};
 }
 throw new Error('WORLD_SEED_MISMATCH: unsupported journal; no migration attempted');
}

export function selectCanonicalHouseSeed(databaseFile,personalitySeed,scenarioId,requestedLayout){
 return selectHouseRuntime(databaseFile,personalitySeed,scenarioId,requestedLayout).seed;
}
