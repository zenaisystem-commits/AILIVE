import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastTaskWindow} from './task-feasibility.mjs';
import {forecastPriority,preferFeasibleVolunteers,allowsPredictiveDetour,supplyForecast,deferCareConflictedCollection} from './predictive-supply-policy.mjs';
import {dispatchFoodSupply,supplyStationApproach} from './food-supply-policy.mjs';
import {validBasketResearch} from './alpha-home-profile.mjs';
import {basketResearchDir,basketResearchManifest,isBasketResearchDir,prepareBasketResearchSave,rejectAlphaSaveInLegacyLauncher} from './alpha-home-save.mjs';
import {mkdtempSync,rmSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
const base={hunger:30,bladder:10,hygiene:95,energy:85,stress:10,recoveryRequired:false,mealAvailable:true,collection:70,delivery:80,leaseRemaining:120};
const safe=forecastTaskWindow(base),risk=forecastTaskWindow({...base,bladder:72}),late=forecastTaskWindow({...base,collection:120}),unknown=forecastTaskWindow({});
const rows=[{id:'a',forecast:risk},{id:'b',forecast:safe},{id:'c',forecast:late}];
test('known feasible candidate preferred without excluding any volunteer',()=>{assert.deepEqual(preferFeasibleVolunteers(rows).map(r=>r.id),['b','a','c']);assert.deepEqual(rows.map(r=>r.id),['a','b','c']);});
test('emergency preserves previous ranking',()=>assert.equal(preferFeasibleVolunteers(rows,{emergency:true}),rows));
test('unknown evidence retains existing order instead of claiming safety',()=>{const r=[...rows,{id:'d',forecast:unknown}];assert.equal(preferFeasibleVolunteers(r),r);assert.equal(forecastPriority(unknown),null);});
test('ties preserve deterministic baseline ranking',()=>{const r=[{id:'z',forecast:safe},{id:'a',forecast:safe}];assert.deepEqual(preferFeasibleVolunteers(r),r);});
test('all risky volunteers remain available',()=>assert.equal(preferFeasibleVolunteers([{forecast:risk},{forecast:late}]).length,2));
test('detour cannot increase known risk, unknown uses direct route',()=>{assert.equal(allowsPredictiveDetour(safe,risk),false);assert.equal(allowsPredictiveDetour(risk,safe),true);assert.equal(allowsPredictiveDetour(safe,unknown),false);assert.equal(allowsPredictiveDetour(unknown,safe),false);assert.equal(allowsPredictiveDetour(safe,risk,{emergency:true}),true);});
test('return horizon is included',()=>{const normal=forecastTaskWindow({...base,bladder:59,collection:40,delivery:40}),basket=forecastTaskWindow({...base,bladder:59,collection:40,delivery:40,returnCost:150});assert.equal(allowsPredictiveDetour(normal,basket),false);});
function fixture({empty=false,unknownNeed=false}={}){
 const snapshot={worldVersion:1,simMinute:600,localDoors:{},residents:[{id:'a',contextId:'park',localTile:{x:25,y:3},localGoal:null},{id:'b',contextId:'park',localTile:{x:7,y:3},localGoal:null}]};
 const layout={width:32,height:9,regions:[{contextId:'park',x:0,y:0,w:32,h:9}],obstacles:[],doors:[]};
 const life={schemaVersion:2,simMinute:600,hunger:{a:30,b:30},residents:{a:{inventory:{}},b:{inventory:{}}},fridge:{x:3,y:4,contextId:'park',stock:{bread:empty?0:3,apple:empty?0:5}},supply:{depot:{x:28,y:4,contextId:'park'},remaining:{bread:50,apple:50},task:null,history:[]}};
 const care={needs:{a:{bladder:72,hygiene:95},b:{bladder:10,hygiene:95}}},activity={actors:{a:{energy:85,stress:10,recoveryRequired:false},b:{energy:85,stress:10,recoveryRequired:false}}};if(unknownNeed)delete activity.actors.b.energy;
 const actions=[];const world={frame:()=>snapshot,lifeState:()=>life,careState:()=>care,waterState:()=>null,gardenState:()=>({stored:0,plots:[]}),propertyState:()=>null,livelihoodState:()=>null,activityAuditState:()=>activity,localSpaceState:()=>({config:{autonomy:{taskContinuity:1,basketSupply:1}}}),npc:()=>({submit:({action})=>actions.push(action)})};
 return {world,layout,snapshot,life,care,activity,actions};
}
for(const [label,opts,gate,wanted] of [['old pilot',{},false,'a'],['new pilot',{},true,'b'],['emergency',{empty:true},true,'a'],['unknown',{unknownNeed:true},true,'a']])test(`dispatcher ${label}`,()=>{const f=fixture(opts);dispatchFoodSupply(f.world,f.layout,null,{adaptive:true,basketPilot:true,basketAcquisitionPilot:true,predictivePilot:gate});assert.equal(f.actions.find(x=>x.type==='LIFE_SUPPLY_ASSIGN')?.actorId,wanted);});
test('prediction flag alone is not an activation gate',()=>{const f=fixture();dispatchFoodSupply(f.world,f.layout,null,{adaptive:true,predictivePilot:true});assert.equal(f.actions[0].actorId,'a');});
test('world route projections remain read only',()=>{const f=fixture(),before=structuredClone(f.snapshot),plan=supplyStationApproach({snapshot:f.snapshot,layout:f.layout,personId:'a',station:f.life.supply.depot,care:f.care});const r=supplyForecast({...f,personId:'a',stationApproach:supplyStationApproach,collectionPlan:plan});assert.ok(r.flags.includes('BLADDER_DELIVERY_RISK'));assert.deepEqual(f.snapshot,before);});
test('predictive profile isolated and legacy launcher rejected',()=>{const root=mkdtempSync(join(tmpdir(),'predictive-profile-'));try{assert.equal(validBasketResearch(73,'PREDICTIVE'),true);assert.equal(validBasketResearch(1,'PREDICTIVE'),false);const old=prepareBasketResearchSave(root,73,'PILOT'),next=prepareBasketResearchSave(root,73,'PREDICTIVE');assert.notEqual(old.db,next.db);assert.ok(isBasketResearchDir(dirname(next.db)));assert.equal(basketResearchManifest(73,'PREDICTIVE').mode,'PREDICTIVE');assert.throws(()=>rejectAlphaSaveInLegacyLauncher(next.db),/ALPHA_SAVE_REQUIRES/);copyFileSync(join(dirname(old.db),'alpha-home-profile.json'),join(dirname(next.db),'alpha-home-profile.json'));assert.throws(()=>prepareBasketResearchSave(root,73,'PREDICTIVE'),/ALPHA_PROFILE_MISMATCH/);}finally{rmSync(root,{recursive:true,force:true});}});
test('selection evidence reports original eligibility and actual chosen order without changing commands',()=>{const f=fixture(),g=fixture(),seen=[];f.snapshot.residents.push({id:'c',localGoal:{x:1,y:1},localTile:{x:2,y:2}});g.snapshot.residents.push({id:'c',localGoal:{x:1,y:1},localTile:{x:2,y:2}});const opts={adaptive:true,basketPilot:true,basketAcquisitionPilot:true,predictivePilot:true};dispatchFoodSupply(f.world,f.layout,null,opts);dispatchFoodSupply(g.world,g.layout,null,{...opts,selectionObserver:r=>seen.push(r)});assert.deepEqual(f.actions,g.actions);assert.equal(seen.length,1);assert.deepEqual(seen[0].baseline,['a','b']);assert.deepEqual(seen[0].ordered.map(x=>x.id),['b','a']);assert.deepEqual(seen[0].exclusions,[{id:'c',reason:'MOVEMENT_OR_NO_TILE'}]);assert.equal(seen[0].selected,'b');assert.deepEqual(seen[0].attempted,['b']);});
test('selection evidence records no eligible actor',()=>{const f=fixture(),seen=[];for(const a of f.snapshot.residents)a.localGoal={x:1,y:1};dispatchFoodSupply(f.world,f.layout,null,{adaptive:true,selectionObserver:r=>seen.push(r)});assert.equal(seen[0].selected,null);assert.equal(seen[0].exclusions.length,2);assert.deepEqual(f.actions,[]);});

const careOptions={minute:601,kitchenUnits:2};
test('care-window deferral needs a known nominal care crossing for every volunteer',()=>{
 assert.equal(deferCareConflictedCollection([{forecast:risk}],careOptions),true);
 for(const r of [[],[{forecast:safe}],[{forecast:risk},{forecast:safe}],[{forecast:risk},{forecast:unknown}]])assert.equal(deferCareConflictedCollection(r,careOptions),false);
});
test('care-window deferral protects last kitchen units and allows fixed fallback boundary',()=>{
 for(const opts of [{minute:600,kitchenUnits:2},{minute:601,kitchenUnits:1},{minute:601,kitchenUnits:0},{minute:undefined,kitchenUnits:2}])assert.equal(deferCareConflictedCollection([{forecast:risk}],opts),false);
});
test('care-window dispatcher defers conflicted collection only in pilot and emits honest evidence',()=>{
 const f=fixture();f.snapshot.worldVersion=1;f.snapshot.simMinute=f.life.simMinute=601;f.snapshot.residents[1].localGoal={x:1,y:1};const seen=[];
 const opts={adaptive:true,basketPilot:true,basketAcquisitionPilot:true,predictivePilot:true,careWindowPilot:true,selectionObserver:r=>seen.push(r)};
 // Extend the short route so threshold crossing is nominal even at unknown drift phase.
 f.care.needs.a.bladder=72;f.snapshot.residents[0].localTile={x:4,y:3};
 dispatchFoodSupply(f.world,f.layout,null,opts);assert.equal(f.actions.length,0);assert.equal(seen[0].deferred,'CARE_WINDOW');assert.deepEqual(seen[0].attempted,[]);
 dispatchFoodSupply(f.world,f.layout,null,{...opts,careWindowPilot:false});assert.equal(f.actions[0].type,'LIFE_SUPPLY_ASSIGN');
});
test('care-window dispatcher never defers emergency or last kitchen unit',()=>{
 for(const units of [0,1]){const f=fixture({empty:true});f.life.fridge.stock.apple=units;f.life.simMinute=f.snapshot.simMinute=601;f.snapshot.residents[1].localGoal={x:1,y:1};f.snapshot.residents[0].localTile={x:4,y:3};dispatchFoodSupply(f.world,f.layout,null,{adaptive:true,basketPilot:true,basketAcquisitionPilot:true,predictivePilot:true,careWindowPilot:true});assert.equal(f.actions[0].type,'LIFE_SUPPLY_ASSIGN');}
});
