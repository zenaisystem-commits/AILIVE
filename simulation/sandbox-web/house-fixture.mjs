/** Single running AI Living World world, built from one canonical map source. */
import {createDomainSeedV3} from '../index.mjs';
import {HOUSE_RESIDENTS,HOUSE_ZONES} from './house-residents.mjs';
import {houseLayout} from './layout-registry.mjs';
export const WORLD_ID='ai-living-world-main';
export const HOUSE_SCENARIOS=Object.freeze([
 {id:'everyday',name:'Alltag',description:'Die Bewohner entscheiden selbst, was sie brauchen und unternehmen.'},
 {id:'delivery_delay',name:'Verspätete Lieferung',description:'Ein Einkauf verspätet sich. Bei Hunger kann man nebenstehende Bewohner um Essen bitten.'},
 {id:'gathering',name:'Besuch und Gemeinschaft',description:'Begegnungen sind möglich, nicht erzwungen.'},
 {id:'difficult_talk',name:'Spannungen',description:'Konflikte können sich aus Beziehungen ergeben.'},
 {id:'work_dispute',name:'Unterschiedliche Wünsche',description:'Jeder kann eigene Interessen verfolgen.'}
]);
export function makeHouseSeed(personalitySeed=17,scenarioId='everyday',navigationVersion=4,memoryRuleVersion=3,layoutId='P06',autonomyVersion=1,furnishingPhysics=false,taskContinuity=false){
 if(typeof taskContinuity!=='boolean'||taskContinuity&&autonomyVersion!==3)throw new TypeError('INVALID_TASK_CONTINUITY');
 if(![1,2,3].includes(autonomyVersion))throw new TypeError('UNKNOWN_AUTONOMY_VERSION');
 if(autonomyVersion===3&&memoryRuleVersion!==4)throw new TypeError('INCIDENTAL_PERCEPTION_REQUIRES_MEMORY_V4');
 if(![1,3,4].includes(memoryRuleVersion)||memoryRuleVersion===4&&navigationVersion!==4)throw new TypeError('UNKNOWN_MEMORY_RULE_VERSION');
 if(![2,3,4].includes(navigationVersion))throw new TypeError('UNKNOWN_NAVIGATION_VERSION');
 if(!Number.isSafeInteger(personalitySeed)||personalitySeed<0||personalitySeed>1000000)throw new TypeError('INVALID_HOUSE_SEED');
 if(!HOUSE_SCENARIOS.some(s=>s.id===scenarioId))throw new TypeError('INVALID_HOUSE_SCENARIO');
 const edges=Object.fromEntries(HOUSE_ZONES.map(a=>[a.id,HOUSE_ZONES.filter(b=>b.id!==a.id).map(b=>
  [b.id,Math.max(4,Math.min(18,Math.round(Math.hypot(a.cx-b.cx,a.cy-b.cy)/45)))])]));
 const contexts=HOUSE_ZONES.map(z=>({id:z.id,kind:'SPATIAL',connections:edges[z.id].map(([contextId,minutes])=>({contextId,minutes}))}));
 contexts.push({id:'street',kind:'SPATIAL',connections:[]});
 const localSpace=houseLayout(layoutId).makeHouseLocalSpaceConfig(HOUSE_RESIDENTS);
 localSpace.autonomy.schemaVersion=autonomyVersion;
 if(taskContinuity)localSpace.autonomy.taskContinuity=1;
 if(furnishingPhysics){if(layoutId!=='P07')throw Error('FURNISHING_PHYSICS_REQUIRES_P07');localSpace.houseProfile.furnishingPhysics=1;}
 if(scenarioId==='delivery_delay')localSpace.houseProfile.foodDepot.opening={bread:2,apple:2};
 if(navigationVersion===2)localSpace.houseProfile.navigation={schemaVersion:2,policy:'GOAL_AWARE_YIELD_V2'};
 if(navigationVersion===3)localSpace.houseProfile.navigation={schemaVersion:3,policy:'COOPERATIVE_IDLE_YIELD_V3'};
 return createDomainSeedV3({
  worldId:WORLD_ID,simMinute:480,personalitySeed,contexts,
  npcs:HOUSE_RESIDENTS.map(({id,name,contextId})=>({id,name,contextId})),
  localSpace,memory:navigationVersion===4&&memoryRuleVersion>=3?{ruleVersion:memoryRuleVersion}:true,
  socialContacts:{schemaVersion:1,ruleVersion:3,enabled:true,autoRespond:true,
   intervalMinutes:90,durationMinutes:25,responseWindowMinutes:15,cooldownMinutes:90,
   needThreshold:80,minInviteScore:8,minAcceptScore:8,maxRecords:256,
   relationship:{schemaVersion:1,familiarityDecayDays:14,inclinationDecayDays:7,expectationDecayDays:10}},
  homeRecovery:{schemaVersion:1,energyPer30Minutes:8,dayRecoveryPer30Minutes:4,
   stressReliefPer30Minutes:3,seekEnergyBelow:42,resumeEnergyAt:72,
   routines:HOUSE_RESIDENTS.map(p=>({personId:p.id,homeContextId:'home',restLandmarkId:`home-bed-${p.id}`,
    restStartMinute:1320,restEndMinute:420}))}
 });
}
