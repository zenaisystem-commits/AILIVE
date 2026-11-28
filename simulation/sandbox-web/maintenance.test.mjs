import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState,prepareDomainScheduler} from '../dist/core/domain-v2.js';
import {prepareToolAction,applyToolEvent,validateMaintenance,TOOL_CATALOG,applyToolWear,toolSpent} from '../dist/core/domain-maintenance.js';
import {preparePropertyAction,applyPropertyEvent,validateProperty} from '../dist/core/domain-property.js';
import {prepareGardenAction,applyGardenEvent,validateGarden,gardenActorJob} from '../dist/core/domain-garden.js';
import {prepareHouseholdAction,applyHouseholdEvent,validateHousehold} from '../dist/core/domain-household.js';
import {prepareLifeAction,applyLifeEvent} from '../dist/core/domain-life.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {createLivingCore} from '../index.mjs';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}];
function fixture(){const s=initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',3,true));
 const sched=prepareDomainScheduler(s);s.scheduler=sched.payload.scheduler;s.queue=sched.payload.queue;
 const prop=a=>{const e=preparePropertyAction(s,a);applyPropertyEvent(s,e.type,e.payload);s.version++;validateProperty(s);return e;};
 const garden=a=>{const e=prepareGardenAction(s,a);applyGardenEvent(s,e.type,e.payload);s.version++;validateGarden(s);if(s.property?.maintenance)validateMaintenance(s);return e;};
 const tool=a=>{const e=prepareToolAction(s,a);applyToolEvent(s,e.payload);s.version++;validateProperty(s);validateMaintenance(s);return e;};
 const life=prepareLifeAction(s,{type:'LIFE_OPEN',actorId:'world'});applyLifeEvent(s,life.type,life.payload);s.version++;for(const r of Object.values(s.life.residents)){r.hungerBase=10;r.atMinute=s.simMinute;}
 const h=prepareHouseholdAction(s,{type:'HOUSEHOLD_OPEN',actorId:'world'});applyHouseholdEvent(s,h.type,h.payload);s.version++;
 prop({type:'PROPERTY_OPEN',actorId:'world'});garden({type:'GARDEN_OPEN',actorId:'world',plots,trackProduce:true});garden({type:'GARDEN_ADVANCED_ENABLE',actorId:'world'});tool({type:'TOOL_ENABLE',actorId:'world'});
 const place=(id,t,context)=>{s.people[id].contextId=context;s.localSpace.positions[id]={contextId:context,tile:{x:t.x,y:t.y},goal:null};s.scheduler.agents[id].transit=null;};
 const take=(itemId,actorId='lea')=>{const st=s.property.storages['house-cabinet'];place(actorId,st,st.contextId);return prop({type:'PROPERTY_TAKE',actorId,itemId,receiptId:`prop-tool-test-${s.version}`});};
 const store=(itemId,actorId='lea')=>{const st=s.property.storages['house-cabinet'];place(actorId,st,st.contextId);return prop({type:'PROPERTY_STORE',actorId,itemId,storageId:st.id,receiptId:`prop-tool-test-${s.version}`});};
 const station=()=>{const p=s.localSpace.config.autonomy.landmarks.find(p=>p.id==='house-workbench');place('lea',p,p.contextId);};
 const step=(n)=>{for(let i=0;i<n;i++){s.simMinute++;tool({type:'TOOL_STEP',actorId:'lea'});}};
 return {s,prop,garden,tool,place,take,store,station,step};}
test('finite initial resources; actual gardening uses one tool per observed minute and speeds work; breakage falls back to manual',()=>{const f=fixture(),{s,tool,take,garden,place}=f;assert.throws(()=>tool({type:'TOOL_ENABLE',actorId:'world'}),/TOOL_ENABLE_INVALID/);take('tool-start-0');garden({type:'GARDEN_ASSIGN',actorId:'lea',plotId:plots[0].id});place('lea',plots[0],'park');garden({type:'GARDEN_STEP',actorId:'lea'});assert.equal(s.property.maintenance.durability['tool-start-0'],24);s.simMinute++;let e=garden({type:'GARDEN_STEP',actorId:'lea'});assert.equal(e.payload.wear.remaining,23);assert.equal(gardenActorJob(s.garden,'lea').workedMinutes,2);assert.throws(()=>garden({type:'GARDEN_STEP',actorId:'lea'}),/GARDEN_DUPLICATE_WORK_MINUTE/);
 applyToolWear(s,{id:'tool-start-0',remaining:1});s.simMinute++;garden({type:'GARDEN_STEP',actorId:'lea'});assert.equal(s.property.items['tool-start-0'].condition,'DAMAGED');s.simMinute++;e=garden({type:'GARDEN_STEP',actorId:'lea'});assert.equal(e.payload.wear,undefined);assert.equal(e.payload.record.quantity,1);validateProperty(s);});
test('craft: requires carried components, exclusive station, consecutive minutes, atomic consumption, output in hands',()=>{const {s,tool,take,station,step,prop,place}=fixture();station();assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:null}),/TOOL_MATERIALS_MISSING/);take('tool-start-5');take('tool-start-6');station();tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:null});assert.throws(()=>tool({type:'TOOL_STEP',actorId:'lea'}),/TOOL_STEP_UNAVAILABLE/);assert.throws(()=>prop({type:'PROPERTY_STORE',actorId:'lea',itemId:'tool-start-5',storageId:'house-cabinet',receiptId:'prop-reserved-input'}),/PROPERTY_RESERVED/);assert.throws(()=>tool({type:'TOOL_START',actorId:'tim',kind:'CRAFT',target:null}),/TOOL_START_UNAVAILABLE/);step(5);assert.equal(s.property.items['tool-start-5'].quantity,1);s.simMinute+=2;assert.throws(()=>tool({type:'TOOL_STEP',actorId:'lea'}),/TOOL_STEP_UNAVAILABLE/);tool({type:'TOOL_CANCEL',actorId:'lea'});assert.equal(s.property.items['tool-start-5'].quantity,1);station();tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:null});step(12);const r=s.property.maintenance.receipts.at(-1);assert.equal(s.property.items[r.target].location.id,'lea');assert.equal(s.property.items[r.target].kind,'trowel');assert.equal(s.property.items['tool-start-5'].quantity,0);assert.equal(s.property.items['tool-start-6'].quantity,0);assert.equal(s.property.maintenance.durability[r.target],24);assert.equal(s.property.maintenance.job,null);});
test('repair consumes one matching kit, restores the same tool; private materials cannot be used for community repair',()=>{const {s,tool,take,station,step}=fixture();take('tool-start-0');take('tool-start-7');applyToolWear(s,{id:'tool-start-0',remaining:0});station();tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'});step(8);assert.equal(s.property.maintenance.durability['tool-start-0'],24);assert.equal(s.property.items['tool-start-0'].condition,'GOOD');assert.equal(s.property.items['tool-start-7'].quantity,0);assert.equal(s.property.items['tool-start-8'].quantity,1);assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'}),/TOOL_REPAIR_TARGET/);});
test('SQLite activation survives strict journal replay without duplicate starter stock',()=>{const dir=mkdtempSync(join(tmpdir(),'alw-tool68-'));let c;try{const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true),databaseFile=join(dir,'world.sqlite');c=createLivingCore({databaseFile});let w=c.createWorld(seed);let n=0;const req=prefix=>({idempotencyKey:`${prefix}-maintenance-${++n}`,expectedVersion:w.frame().worldVersion});w.openLife(req('life-open'));w.openProperty(req('property-open'));w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}});w.toolControl({...req('tool-control'),action:{type:'TOOL_ENABLE'}});w.toolControl({...req('tool-control'),action:{type:'TOOL_DIAGNOSTICS_ENABLE'}});w.toolControl({...req('tool-control'),action:{type:'TOOL_MANUFACTURING_ENABLE'}});const before=w.propertyState(),proof=w.verify();c.close();c=createLivingCore({databaseFile});w=c.createWorld(seed);assert.deepEqual(w.propertyState(),before);assert.deepEqual(w.verify(),proof);assert.throws(()=>w.toolControl({...req('tool-control'),action:{type:'TOOL_ENABLE'}}),/TOOL_ENABLE_INVALID/);}finally{c?.close();rmSync(dir,{recursive:true,force:true});}});
test('paid order uses the same discretionary allowance as furniture; finite delivery and owner pickup',async()=>{const {workDeskForRevision}=await import('../dist/core/domain-livelihood.js');const {earnedAllowance}=await import('../dist/core/domain-furnishings.js');const {s,tool,place,prop}=fixture();const desk=workDeskForRevision(s.localSpace.config.houseProfile.layoutRevision);place('lea',{x:desk.x-1,y:desk.y},'work');assert.throws(()=>tool({type:'TOOL_ORDER',actorId:'lea',kind:'trowel'}),/TOOL_FUNDS/);s.livelihood={earnedCents:2400,completed:[{actorId:'lea',completedAt:s.simMinute}]};s.household.balanceCents+=2400;validateHousehold(s);assert.equal(earnedAllowance(s,'lea'),800);const o=tool({type:'TOOL_ORDER',actorId:'lea',kind:'trowel'}).payload.order;assert.equal(toolSpent(s),650);assert.equal(earnedAllowance(s,'lea'),150);validateHousehold(s);assert.equal(s.property.items[o.id],undefined);assert.throws(()=>tool({type:'TOOL_DELIVER',actorId:'world'}),/TOOL_DELIVERY_NOT_DUE/);s.simMinute=o.due;tool({type:'TOOL_DELIVER',actorId:'world'});assert.equal(s.property.items[o.id].location.kind,'GATE');assert.throws(()=>tool({type:'TOOL_DELIVER',actorId:'world'}),/TOOL_DELIVERY_NOT_DUE/);const depot=s.localSpace.config.houseProfile.foodDepot;place('tim',depot,'park');assert.throws(()=>tool({type:'TOOL_COLLECT',actorId:'tim',itemId:o.id}),/TOOL_COLLECT_UNAVAILABLE/);place('lea',depot,'park');tool({type:'TOOL_COLLECT',actorId:'lea',itemId:o.id});assert.equal(s.property.items[o.id].location.id,'lea');assert.equal(s.property.items[o.id].owner.id,'lea');assert.throws(()=>tool({type:'TOOL_COLLECT',actorId:'lea',itemId:o.id}),/TOOL_COLLECT_UNAVAILABLE/);validateHousehold(s);});

test('DEV68b diagnosis is observed, exclusive, invalidated by wear; repair requires the exact matching part',()=>{
 const {s,tool,take,station,step,store}=fixture();tool({type:'TOOL_DIAGNOSTICS_ENABLE',actorId:'world'});assert.throws(()=>tool({type:'TOOL_DIAGNOSTICS_ENABLE',actorId:'world'}),/TOOL_DIAGNOSTICS_INVALID/);
 take('tool-start-0');take('tool-start-7');applyToolWear(s,{id:'tool-start-0',remaining:0});station();
 assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'}),/TOOL_DIAGNOSIS_REQUIRED/);
 tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-0'});step(2);assert.equal(s.property.maintenance.diagnostics.reports['tool-start-0'],undefined);step(1);
 assert.equal(s.property.maintenance.diagnostics.reports['tool-start-0'].code,'REPLACE_BLADE');
 assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-0'}),/TOOL_ALREADY_DIAGNOSED/);
 assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'}),/TOOL_MATERIALS_MISSING/);
 store('tool-start-7');take('tool-start-6');station();tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'});step(5);tool({type:'TOOL_CANCEL',actorId:'lea'});assert.equal(s.property.items['tool-start-6'].quantity,1);assert.equal(s.property.maintenance.durability['tool-start-0'],0);
 tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'});step(12);assert.equal(s.property.maintenance.durability['tool-start-0'],22);assert.equal(s.property.maintenance.diagnostics.fatigue['tool-start-0'],2);assert.equal(s.property.items['tool-start-6'].quantity,0);assert.equal(s.property.maintenance.diagnostics.reports['tool-start-0'],undefined);
 applyToolWear(s,{id:'tool-start-0',remaining:6});tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-0'});step(3);assert.equal(s.property.maintenance.diagnostics.reports['tool-start-0'].code,'CLEAN');applyToolWear(s,{id:'tool-start-0',remaining:5});assert.equal(s.property.maintenance.diagnostics.reports['tool-start-0'],undefined);validateMaintenance(s);
});
test('DEV68b preventive maintenance consumes supplies, repairs only part of wear; screwdriver at zero is irreparable',()=>{
 const {s,tool,take,station,step,store}=fixture();tool({type:'TOOL_DIAGNOSTICS_ENABLE',actorId:'world'});take('tool-start-0');take('tool-start-7');station();applyToolWear(s,{id:'tool-start-0',remaining:4});tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-0'});step(3);tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-0'});step(5);assert.equal(s.property.maintenance.durability['tool-start-0'],16);assert.equal(s.property.items['tool-start-7'].quantity,0);assert.deepEqual(s.property.maintenance.diagnostics.fatigue,{});store('tool-start-0');take('tool-start-4');station();applyToolWear(s,{id:'tool-start-4',remaining:0});tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-4'});step(3);assert.equal(s.property.maintenance.diagnostics.reports['tool-start-4'].code,'IRREPARABLE');assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'REPAIR',target:'tool-start-4'}),/TOOL_IRREPARABLE/);
});
test('DEV68b procedure selection distinguishes lubrication, sharpening and replacement; legacy catalogue prices unchanged',async()=>{
 const {repairProcedure}=await import('../dist/core/domain-maintenance.js');assert.equal(repairProcedure('pruners',18,30).material,'oil');assert.equal(repairProcedure('pruners',9,30).material,'abrasive');assert.equal(repairProcedure('pruners',0,30).material,'prunerblade');assert.equal(repairProcedure('hammer',0,40).material,'handle');assert.equal(repairProcedure('screwdriver',0,40),null);assert.equal(TOOL_CATALOG.trowel.price,650);
});

// Controlled domain fixture: actual payment, delivery and collection of raw stock.
async function buyPart(f,kind){const {workDeskForRevision}=await import('../dist/core/domain-livelihood.js');const {s,tool,place}=f;const desk=workDeskForRevision(s.localSpace.config.houseProfile.layoutRevision);place('lea',{x:desk.x-1,y:desk.y},'work');const o=tool({type:'TOOL_ORDER',actorId:'lea',kind}).payload.order;s.simMinute=o.due;tool({type:'TOOL_DELIVER',actorId:'world'});place('lea',s.localSpace.config.houseProfile.foodDepot,'park');tool({type:'TOOL_COLLECT',actorId:'lea',itemId:o.id});return o.id;}
function enableManufacturing(f){f.tool({type:'TOOL_DIAGNOSTICS_ENABLE',actorId:'world'});f.tool({type:'TOOL_MANUFACTURING_ENABLE',actorId:'world'});}
function fund(f){f.s.livelihood={earnedCents:24000,completed:Array.from({length:10},()=>({actorId:'lea',completedAt:f.s.simMinute}))};f.s.household.balanceCents+=24000;}
test('DEV68c paid raw stock to distinct intermediate components to finished tool, no duplication on cancellation',async()=>{
 const f=fixture(),{s,tool,station,step}=f;enableManufacturing(f);fund(f);
 assert.throws(()=>tool({type:'TOOL_MANUFACTURING_ENABLE',actorId:'world'}),/TOOL_MANUFACTURING_INVALID/);
 const wood=await buyPart(f,'woodblank'),steel=await buyPart(f,'steelblank');station();
 assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'trowel'}),/TOOL_MATERIALS_MISSING/);
 tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'handle'});step(3);tool({type:'TOOL_CANCEL',actorId:'lea'});assert.equal(s.property.items[wood].quantity,1);
 tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'handle'});step(7);const handle=s.property.maintenance.receipts.at(-1).target;assert.equal(s.property.items[wood].quantity,0);assert.equal(s.property.items[handle].kind,'handle');
 tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'blade'});step(10);const blade=s.property.maintenance.receipts.at(-1).target;assert.equal(s.property.items[steel].quantity,0);
 tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'trowel'});step(12);const r=s.property.maintenance.receipts.at(-1);assert.deepEqual(r.inputs,[handle,blade]);assert.equal(s.property.items[handle].quantity,0);assert.equal(s.property.items[blade].quantity,0);assert.equal(s.property.items[r.target].owner.id,'lea');assert.equal(s.property.maintenance.durability[r.target],24);assert.equal(Object.values(s.property.items).filter(i=>i.quantity>0&&i.owner.id==='lea'&&['woodblank','steelblank','handle','blade','trowel'].includes(i.kind)).length,1);validateHousehold(s);
});
test('DEV68c irreversible salvage needs current write-off diagnosis, consumes the whole tool once, conserves ownership',()=>{
 const f=fixture(),{s,tool,take,station,step,prop}=f;enableManufacturing(f);take('tool-start-4');station();
 assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'RECYCLE',target:'tool-start-4'}),/TOOL_RECYCLE_TARGET/);
 applyToolWear(s,{id:'tool-start-4',remaining:0});assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'RECYCLE',target:'tool-start-4'}),/TOOL_RECYCLE_TARGET/);
 tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-4'});step(3);
 tool({type:'TOOL_START',actorId:'lea',kind:'RECYCLE',target:'tool-start-4'});step(3);assert.equal(s.property.items['tool-start-4'].quantity,1);tool({type:'TOOL_CANCEL',actorId:'lea'});
 tool({type:'TOOL_START',actorId:'lea',kind:'RECYCLE',target:'tool-start-4'});step(8);const r=s.property.maintenance.receipts.at(-1);assert.equal(s.property.items['tool-start-4'].quantity,0);assert.equal(s.property.items[r.target].kind,'handle');assert.equal(s.property.items[r.target].owner.kind,'COMMUNITY');assert.equal(s.property.maintenance.diagnostics.reports['tool-start-4'],undefined);
 assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'RECYCLE',target:'tool-start-4'}),/TOOL_RECYCLE_TARGET/);assert.throws(()=>take('tool-start-4'),/PROPERTY_EMPTY_ITEM/);
 // Repairable broken equipment is not automatically written off.
 take('tool-start-0');applyToolWear(s,{id:'tool-start-0',remaining:0});station();tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:'tool-start-0'});step(3);assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'RECYCLE',target:'tool-start-0'}),/TOOL_RECYCLE_TARGET/);
});
test('DEV68c rejects mixed owner recipes; no activation stock or legacy order changes',async()=>{
 const f=fixture(),{s,tool,take,station,step}=f;assert.throws(()=>tool({type:'TOOL_MANUFACTURING_ENABLE',actorId:'world'}),/TOOL_MANUFACTURING_INVALID/);const roots=structuredClone(s.property.maintenance.roots);enableManufacturing(f);assert.deepEqual(s.property.maintenance.roots,roots);fund(f);const steel=await buyPart(f,'steelblank');station();tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'blade'});step(10);take('tool-start-5');station();assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'trowel'}),/TOOL_MATERIALS_MISSING/);assert.equal(s.property.items[steel].quantity,0);
});
test('DEV68c autonomous planner avoids surplus output and chooses intermediate for a concrete missing tool',async()=>{
 const {manufacturingPlans}=await import('./maintenance-policy.mjs');const f=fixture(),{s}=f;enableManufacturing(f);const m=s.property.maintenance;const items=()=>Object.values(s.property.items).filter(i=>Object.hasOwn(m.roots,i.id)&&i.quantity>0);assert.equal(manufacturingPlans(items(),items(),m,'lea').length,0);
 applyToolWear(s,{id:'tool-start-0',remaining:0});assert.equal(manufacturingPlans(items(),items(),m,'lea').find(p=>p.kind==='CRAFT').target,'trowel');
 // No blade in accessible stock; raw steel plus existing handle enables a targeted intermediate.
 const pool=items().filter(i=>i.kind!=='blade');const raw={...s.property.items['tool-start-5'],id:'test-steel',kind:'steelblank'};pool.push(raw);assert.equal(manufacturingPlans(pool,pool,m,'lea').find(p=>p.kind==='CRAFT').target,'blade');
 const rawOnly=pool.filter(i=>i.kind!=='handle');rawOnly.push({...raw,id:'test-wood',kind:'woodblank'});assert.equal(manufacturingPlans(rawOnly,rawOnly,m,'lea').find(p=>p.kind==='CRAFT').target,'handle');
});

function enableTrade(f){enableManufacturing(f);f.tool({type:'TOOL_TRADE_ENABLE',actorId:'world'});}
function meet(f){const st=f.s.property.storages['house-cabinet'];f.place('lea',st,st.contextId);f.place('tim',{x:st.x+1,y:st.y},st.contextId);}
function fundBoth(f){f.s.livelihood={earnedCents:4800,completed:[{actorId:'lea',completedAt:f.s.simMinute},{actorId:'tim',completedAt:f.s.simMinute}]};f.s.household.balanceCents+=4800;}
test('DEV68d sale requires both residents, preserves material identity and transfers only existing daily allowance',async()=>{
 const {earnedAllowance}=await import('../dist/core/domain-furnishings.js');const f=fixture(),{s,tool,prop}=f;enableTrade(f);fundBoth(f);const id=await buyPart(f,'trowel');meet(f);const before=s.household.balanceCents;
 const c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'SALE',price:400,duration:0}).payload.contract;
 assert.throws(()=>tool({type:'TOOL_ACCEPT',actorId:'lea',contractId:c.id}),/TOOL_CONTRACT_INVALID/);assert.throws(()=>prop({type:'PROPERTY_GIFT',actorId:'lea',recipientId:'tim',itemId:id,receiptId:'prop-trade-locked'}),/PROPERTY_RESERVED/);
 const balances=['lea','tim'].map(id=>earnedAllowance(s,id));tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id});assert.equal(s.property.items[id].owner.id,'tim');assert.equal(s.property.items[id].location.id,'tim');assert.equal(s.property.maintenance.durability[id],24);assert.equal(s.household.balanceCents,before);assert.deepEqual(['lea','tim'].map(id=>earnedAllowance(s,id)),[balances[0]+400,balances[1]-400]);assert.throws(()=>tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id}),/TOOL_CONTRACT_INVALID/);validateHousehold(s);
});
test('DEV68d loan allows actual garden wear without ownership transfer, prohibits gift/storage and stops use on due date',async()=>{
 const {gardenTool}=await import('../dist/core/domain-maintenance.js');const f=fixture(),{s,tool,prop}=f;enableTrade(f);fundBoth(f);const id=await buyPart(f,'trowel');meet(f);const c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'LOAN',price:0,duration:15}).payload.contract;tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id});assert.equal(s.property.items[id].owner.id,'lea');assert.equal(s.property.items[id].location.id,'tim');const wear=gardenTool(s,'tim','PLANT');assert.equal(wear.id,id);applyToolWear(s,wear);assert.equal(s.property.maintenance.durability[id],23);
 assert.throws(()=>prop({type:'PROPERTY_STORE',actorId:'tim',itemId:id,storageId:'house-cabinet',receiptId:'prop-loan-locked'}),/PROPERTY_RESERVED/);assert.throws(()=>tool({type:'TOOL_RETURN',actorId:'lea',contractId:c.id}),/TOOL_RETURN_UNAVAILABLE/);s.simMinute+=15;assert.equal(gardenTool(s,'tim','PLANT'),null);tool({type:'TOOL_RETURN',actorId:'tim',contractId:c.id});assert.equal(s.property.items[id].location.id,'lea');assert.equal(s.property.maintenance.durability[id],23);validateProperty(s);
});
test('DEV68d expired or declined offers release item, no funds or ownership change; insufficient funds rejects atomic sale',async()=>{
 const f=fixture(),{s,tool,prop}=f;enableTrade(f);fund(f);const id=await buyPart(f,'trowel');meet(f);let c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'SALE',price:600,duration:0}).payload.contract;assert.throws(()=>tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id}),/TOOL_FUNDS/);assert.equal(s.property.items[id].owner.id,'lea');tool({type:'TOOL_DECLINE',actorId:'tim',contractId:c.id});c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'LOAN',price:0,duration:60}).payload.contract;s.simMinute+=15;assert.throws(()=>tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id}),/TOOL_CONTRACT_INVALID/);f.store(id);assert.equal(s.property.items[id].location.kind,'STORAGE');validateHousehold(s);
});

test('DEV68d borrower uses tool in actual credited garden work; no wear at first uncredited observation',async()=>{
 const f=fixture(),{s,tool,garden,place}=f;enableTrade(f);fund(f);const id=await buyPart(f,'trowel');meet(f);const c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'LOAN',price:0,duration:60}).payload.contract;tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id});garden({type:'GARDEN_ASSIGN',actorId:'tim',plotId:plots[0].id});place('tim',plots[0],'park');garden({type:'GARDEN_STEP',actorId:'tim'});assert.equal(s.property.maintenance.durability[id],24);s.simMinute++;const e=garden({type:'GARDEN_STEP',actorId:'tim'});assert.equal(e.payload.wear.id,id);assert.equal(s.property.maintenance.durability[id],23);assert.equal(s.property.items[id].owner.id,'lea');
});
test('DEV68d directed relationship and prior late returns affect willingness; expired offers are projected accurately',async()=>{
 const {toolTradePreference,maintenanceProjection}=await import('./maintenance-policy.mjs');const args={ownerId:'lea',recipientId:'tim'};assert.equal(toolTradePreference({...args,relationship:{inclination:-50,expectation:-20,familiarity:10}}),false);assert.equal(toolTradePreference({...args,relationship:{inclination:30,expectation:20,familiarity:30}}),true);assert.equal(toolTradePreference({...args,history:[{...args,status:'RETURNED',acceptedAt:0,duration:15,closedAt:16}]}),false);
 const f=fixture(),{s,tool}=f;enableTrade(f);fund(f);const id=await buyPart(f,'trowel');meet(f);tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'LOAN',price:0,duration:60});s.simMinute+=15;assert.equal(maintenanceProjection({...s.property,simMinute:s.simMinute}).trade.at(-1).status,'EXPIRED');
});
test('DEV68d personal wallets preserve combined cash and existing market accounting',async()=>{
 const f=fixture(),{s,tool}=f;enableTrade(f);fundBoth(f);const id=await buyPart(f,'trowel');
 // Controlled wallet fixture: 800 cents each from the existing commission ledger.
 // Move only the known commission amounts out of the household balance.
 const wallet=()=>({balanceCents:800,commissionCents:800,serviceCents:0,spentCents:0,sales:0,purchases:0});const {MARKET_BLUEPRINT_ID}=await import('../dist/core/construction-catalog.js');const {openBuildingMarket}=await import('../dist/core/domain-local-market.js');const building={id:'trade-test-market',blueprintId:MARKET_BLUEPRINT_ID,footprint:{x:2,y:35,w:5,h:4}};s.construction={structures:{[building.id]:building}};openBuildingMarket(s,building);s.localMarket.wallets={lea:wallet(),tim:wallet()};s.household.balanceCents-=1600;
 const {validateLocalMarket}=await import('../dist/core/domain-local-market.js');validateLocalMarket(s);validateHousehold(s);meet(f);const c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'SALE',price:450,duration:0}).payload.contract;tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id});assert.equal(s.localMarket.wallets.lea.balanceCents,1250);assert.equal(s.localMarket.wallets.tim.balanceCents,350);validateLocalMarket(s);validateHousehold(s);
});

function enableServices(f){enableTrade(f);f.tool({type:'TOOL_SERVICES_ENABLE',actorId:'world'});}
function workerBench(f){const p=f.s.localSpace.config.autonomy.landmarks.find(p=>p.id==='house-workbench');f.place('tim',p,p.contextId);}
function workerStep(f,n){for(let i=0;i<n;i++){f.s.simMinute++;f.tool({type:'TOOL_STEP',actorId:'tim'});}}
async function serviceCraft(f,price=100){const {s,tool}=f;enableServices(f);fundBoth(f);const h=await buyPart(f,'handle'),b=await buyPart(f,'blade');meet(f);const c=tool({type:'TOOL_SERVICE_OFFER',actorId:'lea',workerId:'tim',kind:'CRAFT',target:'trowel',inputs:[h,b],price}).payload.contract;return {c,h,b};}
test('DEV68d2 craft service reserves customer allowance, protects components, preserves ownership and pays only after handover',async()=>{
 const {earnedAllowance}=await import('../dist/core/domain-furnishings.js');const f=fixture(),{s,tool,prop}=f;const {c,h,b}=await serviceCraft(f);const initial=['lea','tim'].map(id=>earnedAllowance(s,id));assert.throws(()=>tool({type:'TOOL_SERVICE_ACCEPT',actorId:'lea',contractId:c.id}),/TOOL_SERVICE_UNAVAILABLE/);assert.throws(()=>prop({type:'PROPERTY_STORE',actorId:'lea',itemId:h,storageId:'house-cabinet',receiptId:'prop-service-lock'}),/PROPERTY_RESERVED/);tool({type:'TOOL_SERVICE_ACCEPT',actorId:'tim',contractId:c.id});assert.deepEqual(['lea','tim'].map(id=>earnedAllowance(s,id)),[initial[0]-100,initial[1]]);assert.equal(s.property.items[h].owner.id,'lea');assert.equal(s.property.items[h].location.id,'tim');workerBench(f);assert.throws(()=>tool({type:'TOOL_START',actorId:'tim',kind:'CRAFT',target:'trowel'}),/TOOL_MATERIALS_MISSING/);tool({type:'TOOL_SERVICE_START',actorId:'tim',contractId:c.id});workerStep(f,12);const record=s.property.maintenance.services.contracts[0];assert.equal(record.status,'READY');assert.equal(s.property.items[h].quantity,0);assert.equal(s.property.items[b].quantity,0);assert.equal(s.property.items[record.output].owner.id,'lea');assert.equal(s.property.items[record.output].location.id,'tim');assert.equal(earnedAllowance(s,'tim'),initial[1]);meet(f);tool({type:'TOOL_SERVICE_RETURN',actorId:'tim',contractId:c.id});assert.equal(record.status,'COMPLETED');assert.equal(s.property.items[record.output].location.id,'lea');assert.equal(earnedAllowance(s,'tim'),initial[1]+100);assert.throws(()=>tool({type:'TOOL_SERVICE_RETURN',actorId:'tim',contractId:c.id}),/TOOL_SERVICE_UNAVAILABLE/);validateHousehold(s);
});
test('DEV68d2 interrupted service returns unconsumed property and refunds the fee; no duplicated work',async()=>{
 const {earnedAllowance}=await import('../dist/core/domain-furnishings.js');const f=fixture(),{s,tool}=f;const {c,h,b}=await serviceCraft(f);const before=earnedAllowance(s,'lea');tool({type:'TOOL_SERVICE_ACCEPT',actorId:'tim',contractId:c.id});workerBench(f);tool({type:'TOOL_SERVICE_START',actorId:'tim',contractId:c.id});workerStep(f,4);tool({type:'TOOL_CANCEL',actorId:'tim'});assert.equal(s.property.maintenance.services.contracts[0].status,'RETURN_DUE');assert.equal(s.property.items[h].quantity,1);assert.equal(s.property.items[b].quantity,1);assert.equal(earnedAllowance(s,'lea'),before-100);meet(f);tool({type:'TOOL_SERVICE_RETURN',actorId:'tim',contractId:c.id});assert.equal(earnedAllowance(s,'lea'),before);assert.equal(s.property.items[h].location.id,'lea');assert.equal(s.property.items[b].location.id,'lea');assert.equal(s.property.maintenance.receipts.length,0);validateHousehold(s);
});
test('DEV68d2 repair service preserves original identity and cannot be used while held for return',async()=>{
 const f=fixture(),{s,tool,station,step}=f;enableServices(f);fund(f);const t=await buyPart(f,'trowel'),k=await buyPart(f,'repairkit');applyToolWear(s,{id:t,remaining:5});station();tool({type:'TOOL_START',actorId:'lea',kind:'DIAGNOSE',target:t});step(3);meet(f);const c=tool({type:'TOOL_SERVICE_OFFER',actorId:'lea',workerId:'tim',kind:'REPAIR',target:t,inputs:[k],price:200}).payload.contract;tool({type:'TOOL_SERVICE_ACCEPT',actorId:'tim',contractId:c.id});workerBench(f);tool({type:'TOOL_SERVICE_START',actorId:'tim',contractId:c.id});workerStep(f,5);assert.equal(s.property.maintenance.services.contracts[0].output,t);assert.equal(s.property.maintenance.durability[t],17);assert.equal(s.property.items[k].quantity,0);const {gardenTool}=await import('../dist/core/domain-maintenance.js');assert.equal(gardenTool(s,'tim','PLANT'),null);meet(f);tool({type:'TOOL_SERVICE_RETURN',actorId:'tim',contractId:c.id});assert.equal(s.property.items[t].owner.id,'lea');assert.equal(s.property.items[t].location.id,'lea');validateHousehold(s);
});
test('DEV68d2 declined and expired offers unlock items; insufficient budget cannot accept',async()=>{const f=fixture(),{s,tool}=f;const {c,h}=await serviceCraft(f,900);assert.throws(()=>tool({type:'TOOL_SERVICE_ACCEPT',actorId:'tim',contractId:c.id}),/TOOL_FUNDS/);tool({type:'TOOL_SERVICE_DECLINE',actorId:'tim',contractId:c.id});f.store(h);assert.equal(s.property.items[h].location.kind,'STORAGE');validateHousehold(s);});
test('DEV68d2 personal wallet escrow conserves total cash across acceptance, completion and settlement',async()=>{
 const f=fixture(),{s,tool}=f;enableServices(f);fundBoth(f);const h=await buyPart(f,'handle'),b=await buyPart(f,'blade');const wallet=()=>({balanceCents:800,commissionCents:800,serviceCents:0,spentCents:0,sales:0,purchases:0});const {MARKET_BLUEPRINT_ID}=await import('../dist/core/construction-catalog.js');const {openBuildingMarket,validateLocalMarket}=await import('../dist/core/domain-local-market.js');const building={id:'service-test-market',blueprintId:MARKET_BLUEPRINT_ID,footprint:{x:2,y:35,w:5,h:4}};s.construction={structures:{[building.id]:building}};openBuildingMarket(s,building);s.localMarket.wallets={lea:wallet(),tim:wallet()};s.household.balanceCents-=1600;const {toolServiceEscrow}=await import('../dist/core/domain-maintenance.js');const check=()=>{validateLocalMarket(s);validateHousehold(s);assert.equal(s.localMarket.wallets.lea.balanceCents+s.localMarket.wallets.tim.balanceCents+toolServiceEscrow(s),1600);};check();meet(f);const c=tool({type:'TOOL_SERVICE_OFFER',actorId:'lea',workerId:'tim',kind:'CRAFT',target:'trowel',inputs:[h,b],price:300}).payload.contract;tool({type:'TOOL_SERVICE_ACCEPT',actorId:'tim',contractId:c.id});assert.equal(toolServiceEscrow(s),300);assert.equal(s.localMarket.wallets.lea.balanceCents,500);check();workerBench(f);tool({type:'TOOL_SERVICE_START',actorId:'tim',contractId:c.id});workerStep(f,12);check();meet(f);tool({type:'TOOL_SERVICE_RETURN',actorId:'tim',contractId:c.id});assert.equal(toolServiceEscrow(s),0);assert.equal(s.localMarket.wallets.tim.balanceCents,1100);check();
});
test('DEV68d2 autonomous runtime accepts an eligible local offer on a later tick and starts the authorized work at the bench',async()=>{
 const {dispatchToolServices}=await import('./maintenance-policy.mjs');const f=fixture(),{s}=f;const {c}=await serviceCraft(f);const station=s.localSpace.config.autonomy.landmarks.find(p=>p.id==='house-workbench');const actors=()=>['lea','tim'].map(id=>({id,contextId:s.people[id].contextId,localTile:s.localSpace.positions[id].tile}));const w={frame:()=>({worldVersion:s.version}),npc:id=>({relationshipTo:()=>({inclination:30,expectation:20,familiarity:30}),submit:({action})=>f.tool(action)})};let p=()=>({...s.property,simMinute:s.simMinute});assert.deepEqual(dispatchToolServices(w,{},p(),actors(),station),[]);s.simMinute++;assert.deepEqual(dispatchToolServices(w,{},p(),actors(),station),['tim','lea']);assert.equal(s.property.maintenance.services.contracts[0].status,'ACTIVE');workerBench(f);assert.deepEqual(dispatchToolServices(w,{},p(),actors(),station),['tim']);assert.equal(s.property.maintenance.job.serviceId,c.id);
});

async function facilityFixture(){
 const f=fixture(),{s,tool,place}=f;fund(f);
 const {prepareFurnishingAction,applyFurnishingEvent,validateFurnishings,projectFurnishings,projectFurnishingUses}=await import('../dist/core/domain-furnishings.js');
 for(const type of ['TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE'])tool({type,actorId:'world'});
 const run=a=>{const e=prepareFurnishingAction(s,a),before=structuredClone(s);applyFurnishingEvent(s,e.type,e.payload);s.version++;applyFurnishingEvent(before,e.type,e.payload);before.version++;assert.deepEqual(s,before);validateFurnishings(s);validateMaintenance(s);return e;};
 const view=()=>projectFurnishings(s),room=view().rooms.find(r=>r.ownerId==='lea');
 const o=run({type:'FURNISH_ORDER',actorId:'lea',productId:'loft-full-bed',roomId:room.id,tile:room.spotsByFootprint['2x2'][0],proposalId:null}).payload.order;
 s.simMinute=o.dueAt;run({type:'FURNISH_DELIVER',actorId:'world',orderId:o.id});place('lea',view().pickup,'park');run({type:'FURNISH_COLLECT',actorId:'lea',orderId:o.id});
 const target=view().orders[0].accessTiles[0];place('lea',target,'home');s.scheduler.agents.lea.activity='WAIT';run({type:'FURNISH_PLACE',actorId:'lea',orderId:o.id});
 const action=(type,extra={})=>run({type,actorId:type==='FURNISH_USE_OBSERVE'?'world':'lea',orderId:o.id,...extra});
 const row=()=>projectFurnishingUses(s)[0];
 const tick=n=>{for(let i=0;i<n;i++){s.simMinute++;action('FURNISH_USE_OBSERVE');}};
 return {...f,action,run,row,target,o,tick};
}
test('DEV68e actual use wears furniture, defunct furniture stays physical, repair requires reserved hammer and real minutes',async()=>{
 const {s,action,row,target,tick,take,place,prop}=await facilityFixture();
 assert.equal(row().condition,120);action('FURNISH_USE_RESERVE',{tile:target});action('FURNISH_USE_START');tick(25);assert.equal(row().condition,95);
 // Controlled low-condition fixture for the failure boundary (no new resources).
 s.furnishings.orders[0].condition=0;s.simMinute+=90;assert.throws(()=>action('FURNISH_USE_RESERVE',{tile:target}),/FURNISHING_USE_UNAVAILABLE/);
 assert.throws(()=>action('FURNISH_USE_REPAIR',{tile:target,hammerId:'tool-start-3'}),/FURNISHING_USE_UNAVAILABLE/);
 take('tool-start-3');place('lea',target,'home');action('FURNISH_USE_REPAIR',{tile:target,hammerId:'tool-start-3'});
 const st=s.property.storages['house-cabinet'];assert.throws(()=>prop({type:'PROPERTY_STORE',actorId:'lea',itemId:'tool-start-3',storageId:st.id,receiptId:'prop-furnish-lock'}),/PROPERTY_RESERVED/);
 action('FURNISH_USE_START');assert.throws(()=>action('FURNISH_USE_OBSERVE'),/FURNISHING_USE_NOT_DUE/);const needs=structuredClone(s.scheduler.agents.lea.needs);tick(5);assert.equal(row().condition,0);assert.equal(s.property.maintenance.durability['tool-start-3'],35);tick(1);assert.equal(row().condition,60);assert.equal(s.property.maintenance.durability['tool-start-3'],34);assert.equal(s.furnishings.orders[0].lastRepair.outcome,'COMPLETED');assert.deepEqual(s.scheduler.agents.lea.needs,needs);assert.equal(row().use,null);assert.ok(s.localSpace.config.blocked.some(t=>t.x===s.furnishings.orders[0].tile.x&&t.y===s.furnishings.orders[0].tile.y));
});
test('DEV68e maintenance interruption preserves wear, grants no repair and frees tool reservation',async()=>{
 const {s,action,row,target,tick,take,place,store}=await facilityFixture();s.furnishings.orders[0].condition=40;take('tool-start-3');place('lea',target,'home');action('FURNISH_USE_REPAIR',{tile:target,hammerId:'tool-start-3'});action('FURNISH_USE_START');tick(2);s.simMinute+=2;action('FURNISH_USE_OBSERVE');assert.equal(row().condition,40);assert.equal(s.property.maintenance.durability['tool-start-3'],38);assert.equal(s.furnishings.orders[0].lastRepair.outcome,'INTERRUPTED');store('tool-start-3');assert.equal(row().use,null);
});

function equipmentFixture(){const f=fixture();f.garden({type:'GARDEN_COOK_ENABLE',actorId:'world'});for(const type of ['TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE'])f.tool({type,actorId:'world'});return {...f,e:f.s.property.maintenance.infrastructure.equipment};}
test('DEV68e2 workbench wears only on credited minutes; no start if remaining capacity insufficient; interruption keeps wear and parts',()=>{
 const {s,tool,e,station,take,step}=equipmentFixture();assert.throws(()=>tool({type:'TOOL_EQUIPMENT_ENABLE',actorId:'world'}),/TOOL_EQUIPMENT_INVALID/);
 take('tool-start-5');take('tool-start-6');station();tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'trowel'});assert.equal(e.condition.workbench,120);step(3);assert.equal(e.condition.workbench,117);assert.throws(()=>tool({type:'TOOL_STEP',actorId:'lea'}),/TOOL_STEP_UNAVAILABLE/);tool({type:'TOOL_CANCEL',actorId:'lea'});assert.equal(e.condition.workbench,117);assert.equal(s.property.items['tool-start-5'].quantity,1);
 e.condition.workbench=11;assert.throws(()=>tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'trowel'}),/TOOL_START_UNAVAILABLE/);e.condition.workbench=12;tool({type:'TOOL_START',actorId:'lea',kind:'CRAFT',target:'trowel'});step(12);assert.equal(e.condition.workbench,0);assert.equal(s.property.maintenance.receipts.at(-1).kind,'CRAFT');
});
test('DEV68e2 failed workbench can be recovered without a tool, no free restoration on abort; hammer halves time and is reserved',()=>{
 const {s,tool,e,station,take,prop}=equipmentFixture();e.condition.workbench=0;station();const start=()=>tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'workbench'});const tick=n=>{for(let i=0;i<n;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}};
 start();assert.equal(e.job.toolId,null);assert.throws(()=>tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'}),/TOOL_EQUIPMENT_UNAVAILABLE/);tick(3);tool({type:'TOOL_EQUIPMENT_CANCEL',actorId:'lea'});assert.equal(e.condition.workbench,0);start();tick(12);assert.equal(e.condition.workbench,60);assert.equal(e.completed,1);
 take('tool-start-3');station();start();assert.equal(e.job.toolId,'tool-start-3');assert.throws(()=>prop({type:'PROPERTY_STORE',actorId:'lea',itemId:'tool-start-3',storageId:'house-cabinet',receiptId:'prop-equipment-lock'}),/PROPERTY_RESERVED/);tick(2);tool({type:'TOOL_EQUIPMENT_CANCEL',actorId:'lea'});assert.equal(e.condition.workbench,60);assert.equal(s.property.maintenance.durability['tool-start-3'],38);start();tick(6);assert.equal(e.condition.workbench,120);assert.equal(s.property.maintenance.durability['tool-start-3'],32);assert.equal(e.completed,2);assert.equal(e.job,null);
});
test('DEV68e2 stove maintenance requires physical kitchen presence and uses a carried screwdriver',()=>{
 const {s,tool,e,station,take,place}=equipmentFixture();e.condition.stove=30;station();assert.throws(()=>tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'stove'}),/TOOL_EQUIPMENT_UNAVAILABLE/);take('tool-start-4');const f=s.life.fridge;place('lea',f,f.contextId);tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'stove'});assert.equal(e.job.toolId,'tool-start-4');for(let i=0;i<6;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}assert.equal(e.condition.stove,90);assert.equal(e.condition.workbench,120);assert.equal(s.property.maintenance.durability['tool-start-4'],34);
});

async function pumpFixture(){
 const f=equipmentFixture(),{s,tool}=f;
 const {prepareCareAction,applyCareEvent}=await import('../dist/core/domain-house-care.js');
 const {prepareWaterAction,applyWaterEvent,validateWater,waterBlock}=await import('../dist/core/domain-water.js');
 const {HOUSE_WATER_CONFIG}=await import('./settlement-layout.mjs');
 const c=prepareCareAction(s,{type:'CARE_OPEN',actorId:'world'});applyCareEvent(s,c.type,c.payload);s.version++;
 const water=a=>{const e=prepareWaterAction(s,a);applyWaterEvent(s,e.type,e.payload);s.version++;validateWater(s);validateMaintenance(s);return e;};
 water({type:'WATER_OPEN',actorId:'world',config:HOUSE_WATER_CONFIG});tool({type:'TOOL_PUMP_ENABLE',actorId:'world'});
 return {...f,water,waterBlock,well:HOUSE_WATER_CONFIG.well};
}
test('DEV68e3 pump wear is limited to observed physical pumping; exact capacity and water balance',async()=>{
 const {s,e,water,waterBlock,tool,take,place,well}=await pumpFixture();
 assert.throws(()=>tool({type:'TOOL_PUMP_ENABLE',actorId:'world'}),/TOOL_EQUIPMENT_INVALID/);
 take('water-canister');place('lea',well,'park');e.condition.pump=s.water.config.pumpMinutes;
 water({type:'WATER_PLAN',actorId:'lea'});water({type:'WATER_STEP',actorId:'lea'});assert.equal(e.condition.pump,s.water.config.pumpMinutes);
 for(let i=0;i<s.water.config.pumpMinutes;i++){s.simMinute++;water({type:'WATER_OBSERVE',actorId:'world'});assert.equal(e.condition.pump,s.water.config.pumpMinutes-1-i);}
 water({type:'WATER_STEP',actorId:'lea'});assert.ok(s.water.canisterWater>0);assert.equal(e.condition.pump,0);assert.equal(waterBlock(s),null);assert.equal(s.water.waterAvailable+s.water.canisterWater, s.water.config.openingWater);
});
test('DEV68e3 empty pump denies extraction, maintenance is physical, exclusive and consumes tool wear',async()=>{
 const {s,e,waterBlock,tool,take,place,well,station}=await pumpFixture();e.condition.pump=0;
 assert.equal(waterBlock(s),'PUMP_UNAVAILABLE');take('tool-start-4');station();assert.throws(()=>tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'pump'}),/TOOL_EQUIPMENT_UNAVAILABLE/);
 place('lea',well,'park');tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'pump'});assert.equal(e.job.toolId,'tool-start-4');
 for(let i=0;i<2;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}tool({type:'TOOL_EQUIPMENT_CANCEL',actorId:'lea'});assert.equal(e.condition.pump,0);assert.equal(s.property.maintenance.durability['tool-start-4'],38);
 tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'pump'});for(let i=0;i<6;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}assert.equal(e.condition.pump,60);assert.equal(s.property.maintenance.durability['tool-start-4'],32);assert.equal(waterBlock(s),null);assert.equal(s.water.waterAvailable,s.water.config.openingWater);
});

test('DEV68e3 pump activation is persisted and replays without resetting other equipment',async()=>{
 const {HOUSE_WATER_CONFIG}=await import('./settlement-layout.mjs');
 const dir=mkdtempSync(join(tmpdir(),'alw-pump68-')),databaseFile=join(dir,'world.sqlite');let c;
 try{const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true);c=createLivingCore({databaseFile});let w=c.createWorld(seed),n=0;
 const req=prefix=>({idempotencyKey:`${prefix}-pump-proof-${++n}`,expectedVersion:w.frame().worldVersion});
 w.openLife(req('life-open'));w.openProperty(req('property-open'));w.openCare(req('house-care'));
 w.waterControl({...req('water-control'),action:{type:'WATER_OPEN',config:HOUSE_WATER_CONFIG}});
 w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});
 w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});
 for(const type of ['GARDEN_ADVANCED_ENABLE','GARDEN_COOK_ENABLE'])w.gardenControl({...req('garden-control'),action:{type}});
 for(const type of ['TOOL_ENABLE','TOOL_DIAGNOSTICS_ENABLE','TOOL_MANUFACTURING_ENABLE','TOOL_TRADE_ENABLE','TOOL_SERVICES_ENABLE','TOOL_INFRASTRUCTURE_ENABLE','TOOL_EQUIPMENT_ENABLE'])w.toolControl({...req('tool-control'),action:{type}});
 assert.equal(w.propertyState().maintenance.infrastructure.equipment.condition.pump,undefined);
 w.toolControl({...req('tool-control'),action:{type:'TOOL_PUMP_ENABLE'}});const property=w.propertyState(),water=w.waterState(),proof=w.verify();
 assert.deepEqual(property.maintenance.infrastructure.equipment.condition,{workbench:120,stove:120,pump:120});
 c.close();c=createLivingCore({databaseFile});w=c.createWorld(seed);assert.deepEqual(w.propertyState(),property);assert.deepEqual(w.waterState(),water);assert.deepEqual(w.verify(),proof);
 }finally{c?.close();rmSync(dir,{recursive:true,force:true});}
});
test('DEV68e3 no-water emergency permits manual pump recovery despite unavailable hygiene and toilet',async()=>{
 const {s,e,water,waterBlock,tool,place,well}=await pumpFixture();e.condition.pump=0;
 s.houseCare.waterRemaining=0;s.houseCare.waterUsed=80;s.houseCare.residents.lea={hygieneBase:10,bladderBase:99,atMinute:s.simMinute};
 place('lea',well,'park');assert.equal(waterBlock(s),'PUMP_UNAVAILABLE');
 tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'pump'});assert.equal(e.job.toolId,null);
 assert.throws(()=>water({type:'WATER_PLAN',actorId:'tim'}),/WATER_NO_NEED|WATER_PERSON_UNAVAILABLE/);
 for(let i=0;i<12;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}assert.equal(e.condition.pump,60);assert.equal(s.houseCare.waterRemaining,0);assert.equal(waterBlock(s),null);
});

test('DEV68e3b shared computer: paid minutes and paid tool orders wear it; no work or purchase at zero; repair restores access',async()=>{
 const f=equipmentFixture(),{s,e,tool,place,take}=f;
 const {prepareLivelihoodAction,applyLivelihoodEvent,workDeskForRevision}=await import('../dist/core/domain-livelihood.js');
 const livelihood=a=>{const event=prepareLivelihoodAction(s,a);applyLivelihoodEvent(s,event.type,event.payload);s.version++;return event;};
 livelihood({type:'LIVELIHOOD_OPEN',actorId:'world'});
 tool({type:'TOOL_COMPUTER_ENABLE',actorId:'world'});assert.equal(e.condition.computer,120);assert.throws(()=>tool({type:'TOOL_COMPUTER_ENABLE',actorId:'world'}),/TOOL_EQUIPMENT_INVALID/);
 const d=workDeskForRevision(s.localSpace.config.houseProfile.layoutRevision),t={x:d.x-1,y:d.y};place('lea',t,'work');
 livelihood({type:'LIVELIHOOD_ACCEPT',actorId:'lea'});assert.equal(e.condition.computer,120);
 for(let i=0;i<25;i++){s.simMinute++;livelihood({type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'});}assert.equal(e.condition.computer,95);assert.equal(s.livelihood.earnedCents,2400);
 const o=tool({type:'TOOL_ORDER',actorId:'lea',kind:'trowel'}).payload.order;assert.equal(e.condition.computer,94);
 e.condition.computer=0;const funds=s.household.balanceCents;assert.throws(()=>tool({type:'TOOL_ORDER',actorId:'lea',kind:'hammer'}),/TOOL_ORDER_NOT_AT_COMPUTER/);assert.equal(s.household.balanceCents,funds);
 s.simMinute=o.due;tool({type:'TOOL_DELIVER',actorId:'world'});assert.equal(e.condition.computer,0);assert.equal(s.property.items[o.id].location.kind,'GATE');
 place('tim',t,'work');livelihood({type:'LIVELIHOOD_ACCEPT',actorId:'tim'});s.simMinute++;assert.throws(()=>livelihood({type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'}),/LIVELIHOOD_COMPUTER_UNAVAILABLE/);assert.equal(s.livelihood.active.creditedMinutes,0);assert.equal(s.livelihood.earnedCents,2400);
 take('tool-start-4');place('lea',t,'work');tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'computer'});
 for(let i=0;i<6;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}assert.equal(e.condition.computer,60);assert.equal(s.property.maintenance.durability['tool-start-4'],34);
 livelihood({type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'});assert.equal(e.condition.computer,59);assert.equal(s.livelihood.active.creditedMinutes,1);
});
test('DEV68e3b computer manual maintenance needs actual desk and consecutive minutes; no wear from failed orders',async()=>{
 const {s,e,tool,place,station}=equipmentFixture();const {workDeskForRevision}=await import('../dist/core/domain-livelihood.js');tool({type:'TOOL_COMPUTER_ENABLE',actorId:'world'});e.condition.computer=0;station();assert.throws(()=>tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'computer'}),/TOOL_EQUIPMENT_UNAVAILABLE/);
 const d=workDeskForRevision(s.localSpace.config.houseProfile.layoutRevision);place('lea',{x:d.x-1,y:d.y},'work');tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'computer'});assert.equal(e.job.toolId,null);
 for(let i=0;i<3;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}tool({type:'TOOL_EQUIPMENT_CANCEL',actorId:'lea'});assert.equal(e.condition.computer,0);tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'computer'});for(let i=0;i<12;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}assert.equal(e.condition.computer,60);
});

test('DEV68e3c door wear is tied to successful state changes; zero permits opening but not closing; older events remain unchanged',async()=>{
 const {s,e,tool,place}=equipmentFixture();const {prepareLocalAction,applyLocalChange}=await import('../dist/core/domain-local-space.js');
 const d=s.localSpace.config.doors.find(d=>d.id==='front-door'),key='door:'+d.id;place('lea',{x:d.x,y:d.y-1},'street');
 const change=open=>{const ev=prepareLocalAction(s,{type:'USE_LOCAL_DOOR',actorId:'lea',doorId:d.id,open});applyLocalChange(s,ev.type,ev.payload);s.version++;validateMaintenance(s);};
 change(false);change(true);assert.equal(e.condition[key],undefined);
 tool({type:'TOOL_DOORS_ENABLE',actorId:'world'});assert.equal(Object.keys(e.condition).filter(k=>k.startsWith('door:')).length,s.localSpace.config.doors.length);assert.throws(()=>tool({type:'TOOL_DOORS_ENABLE',actorId:'world'}),/TOOL_EQUIPMENT_INVALID/);
 change(false);assert.equal(e.condition[key],119);assert.throws(()=>change(false),/Door unavailable/);assert.equal(e.condition[key],119);change(true);assert.equal(e.condition[key],118);
 e.condition[key]=1;change(false);assert.equal(e.condition[key],0);change(true);assert.equal(e.condition[key],0);assert.throws(()=>change(false),/maintenance before closing/);assert.equal(s.localSpace.doors[d.id],true);
});
test('DEV68e3c repair consumes one physical kit only on completion; cancellation releases it and private access is enforced',()=>{
 const {s,e,tool,place,take,prop}=equipmentFixture();tool({type:'TOOL_DOORS_ENABLE',actorId:'world'});
 const d=s.localSpace.config.doors.find(d=>d.id==='front-door'),key='door:'+d.id,at=()=>place('lea',{x:d.x,y:d.y-1},'street');e.condition[key]=0;
 const start=()=>tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:key});at();assert.throws(start,/TOOL_EQUIPMENT_UNAVAILABLE/);
 take('tool-start-7');take('tool-start-4');at();start();assert.equal(e.job.materialId,'tool-start-7');assert.equal(e.job.toolId,'tool-start-4');
 const tick=n=>{for(let i=0;i<n;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}};tick(2);tool({type:'TOOL_EQUIPMENT_CANCEL',actorId:'lea'});assert.equal(s.property.items['tool-start-7'].quantity,1);assert.equal(e.condition[key],0);assert.equal(s.property.maintenance.durability['tool-start-4'],38);
 start();tick(6);assert.equal(e.condition[key],60);assert.equal(s.property.items['tool-start-7'].quantity,0);assert.equal(e.doorRepairs.length,1);assert.equal(s.property.maintenance.durability['tool-start-4'],32);validateProperty(s);validateMaintenance(s);
 const own=s.localSpace.config.doors.find(d=>d.id==='room-door-tim');e.condition['door:'+own.id]=60;take('tool-start-8');place('lea',{x:own.x,y:own.y-1},'home');assert.throws(()=>tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:'door:'+own.id}),/TOOL_EQUIPMENT_UNAVAILABLE/);
});
test('DEV68e3c manual door repair reserves material, accepts a newly registered door and does not require a tool',async()=>{
 const {s,e,tool,place,take}=equipmentFixture();const {registerMaintenanceDoor,toolReserved}=await import('../dist/core/domain-maintenance.js');tool({type:'TOOL_DOORS_ENABLE',actorId:'world'});
 const d={id:'test-new-door',x:10,y:40,initiallyOpen:true};s.localSpace.config.doors.push(d);s.localSpace.doors[d.id]=true;registerMaintenanceDoor(s,d.id);const key='door:'+d.id;assert.equal(e.condition[key],120);e.condition[key]=60;registerMaintenanceDoor(s,d.id);assert.equal(e.condition[key],60);
 take('tool-start-7');place('lea',{x:10,y:39},'park');tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:key});assert.equal(e.job.toolId,null);assert.ok(toolReserved(s,'tool-start-7'));
 for(let i=0;i<11;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}assert.equal(e.condition[key],60);assert.equal(s.property.items['tool-start-7'].quantity,1);
 s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});assert.equal(e.condition[key],120);assert.equal(s.property.items['tool-start-7'].quantity,0);assert.equal(toolReserved(s,'tool-start-7'),false);
});

test('DEV68e3d communal replenishment requires actual shortage, unanimous approval, protected funds and physical delivery',async()=>{
 const {s,e,tool,place,take,store}=equipmentFixture();const {prepareCommunityAction,applyCommunityEvent}=await import('../dist/core/domain-community-consent.js');const {COMMUNITY_REPAIR_SUMMARY,communityRepairDemand}=await import('../dist/core/domain-maintenance.js');const {communityReserve,earnedAllowance}=await import('../dist/core/domain-furnishings.js');const {workDeskForRevision}=await import('../dist/core/domain-livelihood.js');
 tool({type:'TOOL_DOORS_ENABLE',actorId:'world'});tool({type:'TOOL_COMPUTER_ENABLE',actorId:'world'});
 const door=s.localSpace.config.doors.find(d=>d.id==='front-door'),key='door:'+door.id,desk=workDeskForRevision(s.localSpace.config.houseProfile.layoutRevision),atDesk=id=>place(id,{x:desk.x-1,y:desk.y},'work');
 const order=(id='lea',proposalId='maintenance-kit-test')=>tool({type:'TOOL_COMMUNITY_ORDER',actorId:id,proposalId});
 e.condition[key]=0;atDesk('lea');assert.throws(()=>order(),/TOOL_COMMUNITY_NO_DEMAND/);
 // Two actual material-consuming repairs; then another wear condition is injected for the next request.
 for(const itemId of ['tool-start-7','tool-start-8']){take(itemId);place('lea',{x:door.x,y:door.y-1},'street');tool({type:'TOOL_EQUIPMENT_START',actorId:'lea',equipment:key});for(let i=0;i<12;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'lea'});}}
 e.condition[key]=60;assert.ok(communityRepairDemand(s));atDesk('lea');assert.throws(()=>order(),/TOOL_COMMUNITY_CONSENT/);
 const civic=a=>{const c=prepareCommunityAction(s,a);applyCommunityEvent(s,c.type,c.payload);s.version++;};
 const propose=id=>civic({type:'COMMUNITY_PROPOSE',actorId:'lea',proposalId:id,areaId:'courtyard-commons',summary:COMMUNITY_REPAIR_SUMMARY});
 propose('maintenance-kit-no');civic({type:'COMMUNITY_VOTE',actorId:'tim',proposalId:'maintenance-kit-no',vote:'NO'});assert.throws(()=>order('lea','maintenance-kit-no'),/TOOL_COMMUNITY_CONSENT/);
 propose('maintenance-kit-test');assert.throws(()=>order(),/TOOL_COMMUNITY_CONSENT/);for(const id of Object.keys(s.people))civic({type:'COMMUNITY_VOTE',actorId:id,proposalId:'maintenance-kit-test',vote:'YES'});
 atDesk('tim');assert.throws(()=>order('tim'),/TOOL_COMMUNITY_CONSENT/);atDesk('lea');const before=s.household.balanceCents;const allowance=earnedAllowance(s,'lea');s.household.balanceCents=communityReserve(s)+249;assert.throws(()=>order(),/TOOL_FUNDS/);s.household.balanceCents=before;
 const o=order().payload.order;assert.equal(o.fund,'COMMUNITY');assert.equal(s.household.balanceCents,before-250);assert.equal(earnedAllowance(s,'lea'),allowance);assert.equal(e.condition.computer,119);assert.equal(toolSpent(s,'COMMUNITY'),250);validateHousehold(s);
 assert.throws(()=>order(),/TOOL_COMMUNITY_NO_DEMAND/);assert.throws(()=>tool({type:'TOOL_DELIVER',actorId:'world'}),/TOOL_DELIVERY_NOT_DUE/);s.simMinute=o.due;tool({type:'TOOL_DELIVER',actorId:'world'});assert.equal(s.property.items[o.id].owner.kind,'COMMUNITY');assert.equal(s.property.items[o.id].location.kind,'GATE');assert.throws(()=>order(),/TOOL_COMMUNITY_NO_DEMAND/);
 // Exercise the real domain through the production port as well: Tim did not
 // order this community-owned shipment and must still be able to collect it.
 const {createMaintenancePort}=await import('./operational-world-ports.mjs');
 const {readFileSync}=await import('node:fs');
 const rights=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8')).ports.maintenance;
 const world=Object.fromEntries(rights.reads.map(k=>[k,()=>null]));
 Object.assign(world,{frame:()=>({worldVersion:s.version,simMinute:s.simMinute,residents:Object.keys(s.people).map(id=>({id}))}),propertyState:()=>s.property,npc:id=>({submit:({action})=>{assert.equal(id,action.actorId);return tool(action);}})});
 const port=createMaintenancePort(world),collect=()=>port.npc('tim').submit({expectedVersion:s.version,idempotencyKey:`test-collect-${s.version}`,action:{type:'TOOL_COLLECT',actorId:'tim',itemId:o.id}});
 assert.throws(collect,/TOOL_COLLECT_UNAVAILABLE/); // no remote pickup
 place('tim',s.localSpace.config.houseProfile.foodDepot,'park');collect();assert.equal(s.property.items[o.id].location.id,'tim');assert.equal(s.property.items[o.id].owner.id,null);store(o.id,'tim');take(o.id,'tim');place('tim',{x:door.x,y:door.y-1},'street');tool({type:'TOOL_EQUIPMENT_START',actorId:'tim',equipment:key});for(let i=0;i<12;i++){s.simMinute++;tool({type:'TOOL_EQUIPMENT_STEP',actorId:'tim'});}assert.equal(e.condition[key],120);assert.equal(s.property.items[o.id].quantity,0);assert.equal(e.doorRepairs.at(-1).actorId,'tim');validateHousehold(s);validateProperty(s);validateMaintenance(s);
 // Previously authorized order cannot be reused even after its item was consumed.
 e.condition[key]=60;atDesk('lea');assert.throws(()=>order(),/TOOL_COMMUNITY_CONSENT/);
});

// Real domain actions on a controlled P07 fixture, through the actual maintenance port.
// This intentionally does not advance the autonomous host or simulate movement.
async function recoveryPort(f){
 const {createMaintenancePort}=await import('./operational-world-ports.mjs');
 const {houseLayout}=await import('./layout-registry.mjs');
 const s=f.s,actions=[];
 const frame=()=>({worldVersion:s.version,simMinute:s.simMinute,localDoors:s.localSpace.doors,residents:['lea','tim'].map(id=>({id,contextId:s.people[id].contextId,localTile:s.localSpace.positions[id].tile,localGoal:null,activity:'WAIT',transit:null}))});
 const world={frame,lifeState:()=>({...s.life,hunger:{lea:10,tim:10}}),careState:()=>null,waterState:()=>s.water??null,gardenState:()=>s.garden,livelihoodState:()=>s.livelihood,propertyState:()=>({...s.property,simMinute:s.simMinute}),furnishingUserBusy:()=>false,constructionWorkerOnDuty:()=>false,workshopWorkerOnDuty:()=>false,marketWorkerOnDuty:()=>false,civicGreenState:()=>null,cognitionState:()=>null,communityConsentState:()=>null,cottageState:()=>null,founderAuthorityState:()=>null,furnishingState:()=>null,furnishingUseState:()=>[],householdState:()=>s.household,toolControl:()=>{throw Error('unexpected control')},npc:()=>({relationshipTo:()=>null,personality:()=>({traits:{}}),submit:({action})=>{actions.push(action);return action.type.startsWith('PROPERTY_')?f.prop(action):f.tool(action);}})};
 return {port:createMaintenancePort(world),layout:houseLayout('P07').HOUSE_LAYOUT,frame,actions};
}

test('overdue loan frees a full owner hand with existing storage and returns the same tool',async()=>{
 const {dispatchMaintenance}=await import('./maintenance-policy.mjs');
 const f=fixture(),{s,tool,take}=f;enableTrade(f);fund(f);
 const id=await buyPart(f,'trowel');meet(f);
 const c=tool({type:'TOOL_OFFER',actorId:'lea',recipientId:'tim',itemId:id,kind:'LOAN',price:0,duration:15}).payload.contract;
 tool({type:'TOOL_ACCEPT',actorId:'tim',contractId:c.id});
 for(const item of ['candles','soap','first-aid'])take(item);
 meet(f);s.simMinute+=15;
 const {port,layout,actions}=await recoveryPort(f),before=s.household.balanceCents;
 assert.deepEqual(dispatchMaintenance(port,layout),['lea']);
 assert.equal(actions[0].type,'PROPERTY_STORE');
 assert.equal(s.property.items[actions[0].itemId].location.id,'house-cabinet');
 assert.equal(s.property.maintenance.trade.contracts[0].status,'BORROWED');
 assert.deepEqual(dispatchMaintenance(port,layout),['tim','lea']);
 assert.equal(s.property.maintenance.trade.contracts[0].status,'RETURNED');
 assert.equal(s.property.items[id].owner.id,'lea');assert.equal(s.property.items[id].location.id,'lea');
 assert.equal(s.household.balanceCents,before);validateHousehold(s);validateProperty(s);
});

test('service return retries another held item when the first is reserved; refund waits for actual return',async()=>{
 const {dispatchToolServices}=await import('./maintenance-policy.mjs');
 const f=fixture(),{s,tool,take}=f;const {c,h,b}=await serviceCraft(f);
 const {earnedAllowance}=await import('../dist/core/domain-furnishings.js');const before=earnedAllowance(s,'lea');
 tool({type:'TOOL_SERVICE_ACCEPT',actorId:'tim',contractId:c.id});
 tool({type:'TOOL_SERVICE_ABORT',actorId:'tim',contractId:c.id});
 for(const id of ['candles','soap','first-aid'])take(id);
 meet(f);
 const {port,layout,frame,actions}=await recoveryPort(f);
 // The first candidate has been reserved since the projection was produced.
 // Simulate the canonical rejection at the storage boundary, not a bypass.
 const original=port.npc;const rejected=[];
 const view={...port,npc:id=>{const a=original(id);return {...a,submit:req=>{if(req.action.type==='PROPERTY_STORE'&&req.action.itemId==='candles'){rejected.push(req.action.itemId);throw Object.assign(Error('reserved'),{code:'PROPERTY_RESERVED'});}return a.submit(req);}}}};
 const station=layout.points.find(x=>x.id==='house-workbench');
 assert.deepEqual(dispatchToolServices(view,layout,port.propertyState(),frame().residents,station),['lea']);
 assert.deepEqual(rejected,['candles']);assert.equal(actions[0].type,'PROPERTY_STORE');assert.notEqual(actions[0].itemId,'candles');
 assert.equal(s.property.items.candles.location.id,'lea');assert.equal(earnedAllowance(s,'lea'),before-100);
 assert.deepEqual(dispatchToolServices(view,layout,port.propertyState(),frame().residents,station),['lea']);
 assert.deepEqual(dispatchToolServices(view,layout,port.propertyState(),frame().residents,station),['tim','lea']);
 assert.equal(s.property.maintenance.services.contracts[0].status,'CANCELLED');
 assert.equal(s.property.items[h].location.id,'lea');assert.equal(s.property.items[b].location.id,'lea');assert.equal(earnedAllowance(s,'lea'),before);validateHousehold(s);
});
