import {createCookingPort} from './operational-world-ports.mjs';
import {dispatchCookingProgress} from './resident-food-policy.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareGardenAction,applyGardenEvent,unreservedProduce,cookingPhase,GARDEN_COOK_TIMES,GARDEN_RECIPES} from '../dist/core/domain-garden.js';
import {lifeHunger} from '../dist/core/domain-life.js';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}];
function fixture(){
 const s={version:15,simMinute:480,people:{lea:{kind:'NPC',contextId:'cafe'},tim:{kind:'NPC',contextId:'cafe'}},scheduler:{agents:{lea:{transit:null},tim:{transit:null}}},localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:{tile:{x:25,y:5},goal:null},tim:{tile:{x:26,y:5},goal:null}}},life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe',stock:{}},residents:{lea:{hungerBase:95,atMinute:480},tim:{hungerBase:95,atMinute:480}},supply:{task:null}}};
 const issue=a=>{const e=prepareGardenAction(s,a);applyGardenEvent(s,e.type,e.payload);s.version++;return e;};
 issue({type:'GARDEN_OPEN',actorId:'world',trackProduce:true,plots});
 // Explicit stock fixture, not an end-to-end harvest proof.
 Object.assign(s.garden,{produce:{potato:1,spinach:1,carrot:2},stored:4,harvested:4});
 issue({type:'GARDEN_COOK_ENABLE',actorId:'world'});
 const start=(actorId='lea')=>issue({type:'GARDEN_COOK_START',actorId,recipeId:'spinachPotato'});
 const step=()=>issue({type:'GARDEN_COOK_STEP',actorId:'lea'});
 return {s,issue,start,step};
}
test('17 real minutes, two phases, no premature food effect; final receipt consumes exactly two units',()=>{
 const {s,start,step}=fixture();start();assert.equal(cookingPhase(s.garden.cooking.session),'PREPARE');assert.equal(lifeHunger(s,'lea'),95);assert.equal(s.garden.stored,4);assert.throws(step,/GARDEN_COOK_DUPLICATE_MINUTE/);
 for(let i=1;i<=16;i++){s.simMinute++;step();assert.equal(s.garden.stored,4);assert.equal(s.garden.records.length,0);assert.equal(s.garden.cooking.session.workedMinutes,i);if(i===5)assert.equal(cookingPhase(s.garden.cooking.session),'COOK');}
 s.simMinute++;step();assert.equal(s.garden.cooking.session,null);assert.equal(s.garden.stored,2);assert.deepEqual(s.garden.produce,{carrot:2});assert.equal(lifeHunger(s,'lea'),35);assert.equal(s.garden.records[0].recipeId,'spinachPotato');assert.throws(step,/GARDEN_COOK_UNAVAILABLE/);
});
test('competing cook denied, raw eater cannot consume reserved ingredients, legacy shortcut denied',()=>{
 const {s,start,issue}=fixture();start();const before=structuredClone(s);assert.throws(()=>start('tim'),/GARDEN_COOK_UNAVAILABLE/);assert.deepEqual(s,before);assert.deepEqual(unreservedProduce(s.garden),{produce:{carrot:2},stored:2});
 issue({type:'GARDEN_EAT',actorId:'tim'});assert.equal(s.garden.records.at(-1).cropId,'carrot');assert.equal(s.garden.produce.potato,1);assert.throws(()=>issue({type:'GARDEN_COOK_EAT',actorId:'lea',recipeId:'spinachPotato'}),/GARDEN_MEAL_UNAVAILABLE/);
});
test('missing observation or movement cancels and restores availability without consuming stock',()=>{
 for(const moving of [false,true]){const {s,start,step}=fixture();start();s.simMinute+=moving?1:2;if(moving)s.localSpace.positions.lea.tile={x:24,y:5};const e=step();assert.equal(e.payload.reason,'INTERRUPTED');assert.equal(s.garden.cooking.session,null);assert.equal(s.garden.stored,4);assert.equal(unreservedProduce(s.garden).stored,4);}
});
test('all 12 recipe timings positive; raw recipes have no heating phase',()=>{assert.equal(Object.keys(GARDEN_COOK_TIMES).length,12);assert.deepEqual(GARDEN_COOK_TIMES.salad,[6,0]);for(const [prep,cook] of Object.values(GARDEN_COOK_TIMES)){assert.ok(prep>0);assert.ok(cook>=0);}});
test('SQLite activation is journalled once and replay survives cold restart',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-cook-'));let core;try{
 const seed=makeHouseSeed(17,'everyday',4,3,'P07',1,true),databaseFile=join(dir,'world.sqlite');core=createLivingCore({databaseFile});let w=core.createWorld(seed);let n=0;const req=prefix=>({idempotencyKey:`${prefix}-cooking-test-${++n}`,expectedVersion:w.frame().worldVersion});
 w.openLife(req('life-open'));w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_COOK_ENABLE'}});assert.deepEqual(w.gardenState().cooking,{session:null});const proof=w.verify();core.close();core=createLivingCore({databaseFile});w=core.createWorld(seed);assert.deepEqual(w.verify(),proof);assert.deepEqual(w.gardenState().cooking,{session:null});assert.throws(()=>w.gardenControl({...req('garden-control'),action:{type:'GARDEN_COOK_ENABLE'}}),/GARDEN_COOK_ENABLE_INVALID/);
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
});

test('each of the 12 timed recipes completes exactly once and consumes only declared ingredients',()=>{
 for(const [recipeId,r] of Object.entries(GARDEN_RECIPES)){const {s,issue,step}=fixture();s.garden.produce=Object.fromEntries(r.ingredients.map(c=>[c,2]));s.garden.stored=r.ingredients.length*2;s.garden.harvested=s.garden.stored;issue({type:'GARDEN_COOK_START',actorId:'lea',recipeId});const total=GARDEN_COOK_TIMES[recipeId].reduce((a,b)=>a+b,0);for(let i=0;i<total;i++){s.simMinute++;step();}assert.deepEqual(s.garden.produce,Object.fromEntries(r.ingredients.map(c=>[c,1])));assert.equal(s.garden.consumed,r.ingredients.length);assert.equal(s.garden.records.length,1);}
});

function equipmentFixture(){const f=fixture();f.s.property={maintenance:{infrastructure:{equipment:{schemaVersion:1,condition:{workbench:120,stove:120},job:null,completed:0}}}};return {...f,e:f.s.property.maintenance.infrastructure.equipment};}
test('DEV68e2 only heating minutes wear the stove, including final receipt; cold recipes remain possible when broken',()=>{
 const {s,issue,start,step,e}=equipmentFixture();start();for(let i=0;i<5;i++){s.simMinute++;step();}assert.equal(e.condition.stove,120);for(let i=0;i<12;i++){s.simMinute++;step();}assert.equal(e.condition.stove,108);assert.equal(e.condition.workbench,120);assert.equal(s.garden.cooking.session,null);
 e.condition.stove=0;s.life.residents.lea.hungerBase=95;s.life.residents.lea.atMinute=s.simMinute;const ingredients=GARDEN_RECIPES.salad.ingredients;s.garden.produce=Object.fromEntries([...ingredients,'potato','spinach'].map(k=>[k,2]));s.garden.stored=Object.values(s.garden.produce).reduce((a,b)=>a+b,0);assert.throws(start,/GARDEN_COOK_UNAVAILABLE/);issue({type:'GARDEN_COOK_START',actorId:'lea',recipeId:'salad'});for(let i=0;i<6;i++){s.simMinute++;step();}assert.equal(e.condition.stove,0);assert.equal(s.garden.records.at(-1).recipeId,'salad');
});
test('DEV68e2 heating wear persists on interruption and stove maintenance excludes recipes but not raw food',()=>{
 const {s,issue,start,step,e}=equipmentFixture();start();for(let i=0;i<7;i++){s.simMinute++;step();}assert.equal(e.condition.stove,118);issue({type:'GARDEN_COOK_CANCEL',actorId:'lea'});assert.equal(e.condition.stove,118);assert.equal(s.garden.stored,4);e.job={actorId:'lea',equipment:'stove'};assert.throws(()=>start('tim'),/GARDEN_COOK_UNAVAILABLE/);issue({type:'GARDEN_EAT',actorId:'tim'});assert.equal(s.garden.stored,3);
});

test('RC13 cooking dispatcher uses the scoped port and canonical timed recipe rules',()=>{
 const {s,start,issue}=fixture();start();
 const world={frame:()=>({worldVersion:s.version,simMinute:s.simMinute,residents:[{id:'lea'},{id:'tim'}]}),gardenState:()=>s.garden,npc:id=>({submit:envelope=>{assert.equal(envelope.expectedVersion,s.version);assert.equal(envelope.action.actorId,id);return issue(envelope.action);}})};
 const port=createCookingPort(world);
 assert.equal(dispatchCookingProgress(port),null);
 for(let i=1;i<=17;i++){s.simMinute++;assert.ok(dispatchCookingProgress(port));assert.equal(dispatchCookingProgress(port),null);}
 assert.equal(s.garden.cooking.session,null);assert.equal(s.garden.records.length,1);assert.equal(s.garden.stored,2);assert.equal(lifeHunger(s,'lea'),35);
});
