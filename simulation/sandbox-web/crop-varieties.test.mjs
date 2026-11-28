import test from 'node:test';
import assert from 'node:assert/strict';
import {GARDEN_RECIPES,GARDEN_RECIPES_V1,GARDEN_COOK_TIMES,chooseGardenRecipe,availableGardenRecipes,gardenRecipeRelief,GARDEN_CROPS,PRODUCE_RELIEF_V1,selectGardenCrop,gardenCrop,gardenCropId,prepareGardenAction,applyGardenEvent,validateGarden} from '../dist/core/domain-garden.js';
import {projectGardenCycleEvidence} from './garden-cycle-evidence.mjs';
import {builtInWorkRecipes} from './work-capabilities.mjs';
import {cropStage} from '../../render/crop-art.mjs';
const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'A'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'B'}];
function fixture(){return {version:15,simMinute:480,people:{lea:{id:'lea',kind:'NPC',contextId:'park'}},scheduler:{agents:{lea:{transit:null}}},localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:{tile:{x:16,y:39},goal:null}}},life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe'},residents:{lea:{hungerBase:50,atMinute:480,inventory:{bread:0,apple:0}}},supply:{task:null}}};}
const act=(s,type,extras={},actorId='lea')=>{const e=prepareGardenAction(s,{type,actorId,...extras});applyGardenEvent(s,e.type,e.payload);s.version++;validateGarden(s);return e;};
const time=(s,t)=>{s.simMinute=t;s.life.residents.lea.atMinute=t;s.life.residents.lea.hungerBase=50;};
const work=(s,n)=>{act(s,'GARDEN_STEP');for(let i=0;i<n;i++){time(s,s.simMinute+1);act(s,'GARDEN_STEP');}};
test('all six original crops complete physical planting, care, harvest and delivery, with correct journal identity and quantities',()=>{
 const s=fixture();act(s,'GARDEN_OPEN',{plots},'world');const done=[];
 for(let round=0;round<3;round++)for(const p of s.garden.plots){
  s.localSpace.positions.lea.tile={x:p.x,y:p.y};s.people.lea.contextId='park';const id=gardenCropId(p),crop=gardenCrop(p);done.push(id);
  act(s,'GARDEN_ASSIGN',{plotId:p.id});work(s,crop.work.PLANT);const planted=p.plantedAt;
  time(s,planted+crop.tendDelay-1);assert.throws(()=>act(s,'GARDEN_ASSIGN',{plotId:p.id}),/GARDEN_WORK_NOT_READY/);
  time(s,planted+crop.tendDelay);act(s,'GARDEN_ASSIGN',{plotId:p.id});work(s,crop.work.TEND);
  time(s,planted+crop.growth-1);assert.throws(()=>act(s,'GARDEN_ASSIGN',{plotId:p.id}),/GARDEN_WORK_NOT_READY/);
  time(s,planted+crop.growth);act(s,'GARDEN_ASSIGN',{plotId:p.id});work(s,crop.work.HARVEST);assert.equal(s.garden.job.carried,crop.yield);
  s.localSpace.positions.lea.tile={x:25,y:5};s.people.lea.contextId='cafe';act(s,'GARDEN_STEP');assert.equal(s.garden.records.at(-1).cropId,id);
 }
 assert.deepEqual(new Set(done),new Set(['lettuce','radish','carrot','tomato','potato','pepper']));assert.equal(s.garden.harvested,33);assert.equal(s.garden.stored,33);assert.equal(s.garden.seeds,0);
 const evidence=projectGardenCycleEvidence(s.garden,s.simMinute);assert.equal(evidence.completedCycles,6);assert.equal(evidence.cycles.reduce((n,c)=>n+c.yieldUnits,0),33);
});
test('work catalog matches actual crop requirements',()=>{const recipes=builtInWorkRecipes({varieties:true});for(const [id,c] of Object.entries(GARDEN_CROPS)){assert.equal(recipes.find(r=>r.id===`garden:${id}:harvest`).outputs.vegetables,c.yield);assert.equal(recipes.find(r=>r.id===`garden:${id}:tend`).workMinutes,c.work.TEND);}});
test('visual stages use confirmed plot state, not the wall clock',()=>{assert.equal(cropStage({plantedAt:null,ripe:false,progress:0}),'empty');assert.equal(cropStage({plantedAt:1,progress:.1}),'sprout');assert.equal(cropStage({plantedAt:1,progress:.3}),'young');assert.equal(cropStage({plantedAt:1,progress:.8}),'growing');assert.equal(cropStage({plantedAt:1,progress:1,ripe:true}),'ripe');});
const adaptivePlots=plots.map(p=>({...p,cropCycle:'adaptive'}));
test('adaptive selection favors fast crops under shortage and larger yields with reserves',()=>{
 const s=fixture();act(s,'GARDEN_OPEN',{plots:adaptivePlots},'world');const [a,b]=s.garden.plots;
 const urgent=selectGardenCrop(a,[a,b],0),normal=selectGardenCrop(a,[a,b],30);
 assert.ok(GARDEN_CROPS[urgent].growth<GARDEN_CROPS[normal].growth);
 assert.ok(GARDEN_CROPS[normal].yield>GARDEN_CROPS[urgent].yield);
 b.selectedCrop=urgent;assert.notEqual(selectGardenCrop(a,[a,b],0),urgent);
});
test('adaptive assignment locks variety and conserves harvest through delivery',()=>{
 const s=fixture();s.life.fridge.stock={bread:15,apple:15};act(s,'GARDEN_OPEN',{plots:adaptivePlots},'world');
 const p=s.garden.plots[0];const before=structuredClone(s);const e=act(s,'GARDEN_ASSIGN',{plotId:p.id});
 const id=p.selectedCrop,crop=GARDEN_CROPS[id];assert.equal(e.payload.job.selectedCrop,id);assert.equal(gardenCropId(p),id);
 assert.deepEqual(e,prepareGardenAction(before,{type:'GARDEN_ASSIGN',actorId:'lea',plotId:p.id}));
 s.life.fridge.stock={bread:0,apple:0};work(s,crop.work.PLANT);assert.equal(s.garden.records.at(-1).cropId,id);
 const planted=p.plantedAt;time(s,planted+crop.tendDelay);act(s,'GARDEN_ASSIGN',{plotId:p.id});work(s,crop.work.TEND);
 time(s,planted+crop.growth);act(s,'GARDEN_ASSIGN',{plotId:p.id});work(s,crop.work.HARVEST);
 assert.equal(s.garden.job.carried,crop.yield);assert.equal(gardenCropId(p,true),id);
 s.localSpace.positions.lea.tile={x:25,y:5};s.people.lea.contextId='cafe';act(s,'GARDEN_STEP');
 assert.equal(s.garden.records.at(-1).cropId,id);assert.equal(s.garden.stored,crop.yield);assert.equal(s.garden.seeds,5);
 assert.equal(projectGardenCycleEvidence(s.garden,s.simMinute).cycles[0].yieldUnits,crop.yield);
 s.localSpace.positions.lea.tile={x:p.x,y:p.y};s.people.lea.contextId='park';act(s,'GARDEN_ASSIGN',{plotId:p.id});assert.notEqual(p.selectedCrop,id);
});
test('unknown selected crop is rejected',()=>{
 const s=fixture();act(s,'GARDEN_OPEN',{plots:adaptivePlots},'world');act(s,'GARDEN_ASSIGN',{plotId:plots[0].id});
 s.garden.plots[0].selectedCrop='unregistered';assert.throws(()=>validateGarden(s),/GARDEN_JOB_INVALID|GARDEN_PLOT_INVALID/);
});

function produceCycle(s,plot){
 s.people.lea.contextId='park';s.localSpace.positions.lea.tile={x:plot.x,y:plot.y};time(s,s.simMinute);
 act(s,'GARDEN_ASSIGN',{plotId:plot.id});const id=plot.selectedCrop,crop=GARDEN_CROPS[id];work(s,crop.work.PLANT);
 time(s,plot.plantedAt+crop.tendDelay);act(s,'GARDEN_ASSIGN',{plotId:plot.id});work(s,crop.work.TEND);
 time(s,plot.plantedAt+crop.growth);act(s,'GARDEN_ASSIGN',{plotId:plot.id});work(s,crop.work.HARVEST);
 const previous=s.garden.produce[id]??0;assert.equal(s.garden.job.carried,crop.yield);
 s.people.lea.contextId='cafe';s.localSpace.positions.lea.tile={x:25,y:5};act(s,'GARDEN_STEP');assert.equal(s.garden.produce[id],previous+crop.yield);return id;
}
test('typed produce is conserved through meals, seed saving and repeated history archival',()=>{
 const s=fixture();s.life.fridge.stock={bread:15,apple:15};act(s,'GARDEN_OPEN',{plots:adaptivePlots,trackProduce:true},'world');
 let archived=0;const types=new Set();
 for(let i=0;i<24;i++){
  if(!s.garden.seeds){const e=act(s,'GARDEN_SAVE_SEED');assert.ok(e.payload.record.cropId);}
  types.add(produceCycle(s,s.garden.plots[i%2]));
  const before=structuredClone(s);const meal=act(s,'GARDEN_EAT');const id=meal.payload.record.cropId;
  assert.ok(id);assert.equal(meal.payload.hunger,Math.max(0,50-PRODUCE_RELIEF_V1[id]));assert.equal(s.garden.produce[id]??0,before.garden.produce[id]-1);assert.equal(s.garden.stored,before.garden.stored-1);
  assert.deepEqual(meal,prepareGardenAction(before,{type:'GARDEN_EAT',actorId:'lea'}));
  if(s.garden.records.length>=384){act(s,'GARDEN_ARCHIVE',{},'world');archived++;}
 }
 assert.ok(archived>=1);assert.ok(types.size>=3);assert.equal(s.garden.consumed,24);
 assert.equal(Object.values(s.garden.produce).reduce((a,b)=>a+b,0),s.garden.stored);
 const bad=structuredClone(s);const keys=Object.keys(bad.garden.produce);bad.garden.produce[keys[0]]++;bad.garden.produce[keys[1]]--;assert.throws(()=>validateGarden(bad),/GARDEN_PRODUCE/);
});
test('legacy garden never acquires typed stock on replay; typed stock requires adaptive plots',()=>{
 const s=fixture();assert.throws(()=>act(s,'GARDEN_OPEN',{plots,trackProduce:true},'world'),/GARDEN_PRODUCE_REQUIRES_ADAPTIVE/);
 act(s,'GARDEN_OPEN',{plots:adaptivePlots},'world');assert.equal(s.garden.produce,undefined);
});

test('recipes consume real ingredients atomically, preserve reserves, replay and survive archival',()=>{
 const s=fixture();s.life.fridge.stock={bread:15,apple:15};act(s,'GARDEN_OPEN',{plots:adaptivePlots,trackProduce:true},'world');
 let cooked=0,units=0,archiveCount=0;const ids=new Set();
 for(let i=0;i<36;i++){
  if(!s.garden.seeds){time(s,s.simMinute);act(s,'GARDEN_SAVE_SEED');}
  produceCycle(s,s.garden.plots[i%2]);
  s.life.residents.lea.hungerBase=95;
  const recipeId=availableGardenRecipes(s.garden,95)[0];
  if(recipeId){
   const before=structuredClone(s),ingredients=GARDEN_RECIPES[recipeId].ingredients;
   const e=act(s,'GARDEN_COOK_EAT',{recipeId});
   assert.deepEqual(e,prepareGardenAction(before,{type:'GARDEN_COOK_EAT',actorId:'lea',recipeId}));
   assert.equal(e.payload.hunger,95-gardenRecipeRelief(recipeId));assert.equal(s.garden.stored,before.garden.stored-ingredients.length);
   for(const crop of Object.keys(GARDEN_CROPS))assert.equal(s.garden.produce[crop]??0,(before.garden.produce[crop]??0)-(ingredients.includes(crop)?1:0));
   const corrupted=structuredClone(s);corrupted.garden.records.at(-1).quantity=1;assert.throws(()=>validateGarden(corrupted),/GARDEN_RECIPE/);
   cooked++;units+=ingredients.length;ids.add(recipeId);
  }
  if(s.garden.records.length>=384){act(s,'GARDEN_ARCHIVE',{},'world');archiveCount++;}
 }
 assert.ok(cooked>3);assert.ok(ids.size>=1);assert.ok(archiveCount>0);assert.ok(s.garden.archived.cookedExtra>0);assert.equal(s.garden.consumed,units);
});
test('all twelve recipes have bounded deterministic ingredient requirements and no invented food',()=>{
 for(const [id,r] of Object.entries(GARDEN_RECIPES)){
  const produce=Object.fromEntries(r.ingredients.map(c=>[c,2]));const stored=Object.values(produce).reduce((a,b)=>a+b,0);
  assert.ok(availableGardenRecipes({produce,stored},95).includes(id));
  assert.equal(gardenRecipeRelief(id),r.ingredients.reduce((n,c)=>n+PRODUCE_RELIEF_V1[c],0));
  assert.ok(!availableGardenRecipes({produce,stored},64).includes(id));
  assert.ok(!availableGardenRecipes({produce,stored:r.ingredients.length+1},95).includes(id));
  delete produce[r.ingredients[0]];assert.ok(!availableGardenRecipes({produce,stored},95).includes(id));
 }
 assert.deepEqual(availableGardenRecipes({stored:99},95),[]);
});
test('invalid recipe and absent stock do not mutate the world',()=>{
 const s=fixture();act(s,'GARDEN_OPEN',{plots:adaptivePlots,trackProduce:true},'world');s.people.lea.contextId='cafe';s.localSpace.positions.lea.tile={x:25,y:5};s.life.residents.lea.hungerBase=95;
 const before=structuredClone(s);for(const recipeId of ['salad','__proto__','not-a-recipe'])assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_COOK_EAT',actorId:'lea',recipeId}),/GARDEN_MEAL_UNAVAILABLE/);assert.deepEqual(s,before);
});

test('new recipes preserve the six historical definitions and diversify repeated meal choices',()=>{
 assert.equal(Object.keys(GARDEN_RECIPES).length,12);
 for(const [id,r] of Object.entries(GARDEN_RECIPES_V1))assert.equal(GARDEN_RECIPES[id],r);
 const stock={tomato:3,onion:3,zucchini:3,pepper:3};
 const g={produce:stock,stored:12,records:[]};
 const first=chooseGardenRecipe(g,95,'lea');assert.ok(first);
 const previous=structuredClone(g);g.records=[{type:'ATE',actorId:'lea',recipeId:first},{type:'ATE',actorId:'lea',recipeId:first}];
 assert.notEqual(chooseGardenRecipe(g,95,'lea'),first);
 assert.equal(chooseGardenRecipe(g,95,'tim'),first);
 assert.deepEqual(g.produce,previous.produce);
});
test('every recipe consumes exactly its declared ingredients; remote or competing consumption is rejected',()=>{
 for(const [recipeId,r] of Object.entries(GARDEN_RECIPES)){
  const s=fixture();act(s,'GARDEN_OPEN',{plots:adaptivePlots,trackProduce:true},'world');
  // Controlled stock injection to exercise every recipe; not a replay-valid harvest fixture.
  s.garden.produce=Object.fromEntries(r.ingredients.map(c=>[c,2]));
  s.garden.stored=r.ingredients.length*2;s.life.residents.lea.hungerBase=95;
  assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_COOK_EAT',actorId:'lea',recipeId}),/GARDEN_MEAL_UNAVAILABLE/);
  s.people.lea.contextId='cafe';s.localSpace.positions.lea.tile={x:25,y:5};
  const before=structuredClone(s.garden.produce),e=prepareGardenAction(s,{type:'GARDEN_COOK_EAT',actorId:'lea',recipeId});
  applyGardenEvent(s,e.type,e.payload);
  assert.equal(s.garden.stored,r.ingredients.length);assert.equal(s.garden.consumed,r.ingredients.length);
  assert.deepEqual(s.garden.produce,Object.fromEntries(Object.entries(before).map(([k,v])=>[k,v-1])));
  assert.equal(s.life.residents.lea.hungerBase,95-gardenRecipeRelief(recipeId));
  const after=structuredClone(s);assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_COOK_EAT',actorId:'lea',recipeId}),/GARDEN_MEAL_UNAVAILABLE/);assert.deepEqual(s,after);
 }
});


test('DEV66: actual planted and delivered crops feed a timed recipe with validated conservation each minute',()=>{
 const s=fixture();s.life.fridge.stock={bread:15,apple:15};act(s,'GARDEN_OPEN',{plots:adaptivePlots,trackProduce:true},'world');
 act(s,'GARDEN_COOK_ENABLE',{},'world');let recipeId;
 for(let i=0;i<6&&!recipeId;i++){produceCycle(s,s.garden.plots[i%2]);recipeId=availableGardenRecipes(s.garden,95)[0];}
 assert.ok(recipeId,'harvest must supply a valid recipe');s.life.residents.lea.hungerBase=95;
 const initial=s.garden.stored,stock=structuredClone(s.garden.produce),ingredients=GARDEN_RECIPES[recipeId].ingredients;
 act(s,'GARDEN_COOK_START',{recipeId});const total=GARDEN_COOK_TIMES[recipeId].reduce((a,b)=>a+b,0);
 for(let i=1;i<=total;i++){s.simMinute++;const prior=structuredClone(s);const event=act(s,'GARDEN_COOK_STEP');assert.deepEqual(event,prepareGardenAction(prior,{type:'GARDEN_COOK_STEP',actorId:'lea'}));if(i<total){assert.equal(s.garden.stored,initial);assert.deepEqual(s.garden.produce,stock);}}
 assert.equal(s.garden.stored,initial-ingredients.length);assert.equal(s.garden.consumed,ingredients.length);assert.equal(s.garden.cooking.session,null);validateGarden(s);
});
