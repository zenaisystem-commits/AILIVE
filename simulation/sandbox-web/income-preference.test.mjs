import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {previewPersonalIncome} from './financial-foresight.mjs';
import {paidWorkMotivation} from './task-policy-values.mjs';
import {UNIT_PRICES_CENTS as prices} from '../dist/core/domain-household.js';
import {prepareLivelihoodAction,applyLivelihoodEvent,validateLivelihood,WORK_DESK} from '../dist/core/domain-livelihood.js';
import {openBuildingMarket} from '../dist/core/domain-local-market.js';
import {MARKET_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from './alpha-home-profile.mjs';
import {prepareBasketResearchSave,isBasketResearchDir} from './alpha-home-save.mjs';
import {createSandboxServer} from './server.mjs';
const ownWallet={balanceCents:800};
const household={balanceCents:60000,pricesCents:prices};
const opt={adaptive:true,residentCount:6,livelihood:{completed:[]},simMinute:480};
const market={wallets:{lea:ownWallet}};
const preview=(balanceCents=800)=>previewPersonalIncome({ownWallet:{balanceCents},prices});
const motive=(pilot,m=market,h=household,c=null)=>paidWorkMotivation(h,m,'lea',c,{...opt,incomePilot:pilot});
test('conditional pay is 800 personal and 1600 other account, never 2400 personal',()=>{
 const p=preview();assert.equal(p.personalPayCents,800);assert.equal(p.otherAccountPayCents,1600);assert.equal(p.requiredWorkMinutes,25);assert.equal(p.conditionalBalanceCents,1600);assert.equal(p.balanceCents,800);assert.equal(p.incomeAssumedCents,0);assert.ok(p.shortfallCents>0);assert.equal(p.conditionalShortfallCents,0);
});
test('known personal reserve deficit expands optional work reason, unchanged default',()=>{
 assert.equal(motive(false).eligible,false);assert.equal(motive(true).eligible,true);assert.equal(motive(true).reason,'PAID_WORK_PERSONAL_RESERVE_PILOT');assert.ok(motive(true).pressure>0&&motive(true).pressure<=6);
});
test('sufficient reserve returns to legacy motivation',()=>{const m={wallets:{lea:{balanceCents:preview().reserveCents}}};assert.deepEqual(motive(true,m),motive(false,m));});
test('missing wallet, market, cottage, and invalid price evidence keep existing rules',()=>{
 for(const m of [null,{wallets:{}},{wallets:{lea:{balanceCents:-1}}}])assert.deepEqual(motive(true,m),motive(false,m));
 assert.deepEqual(motive(true,market,household,{residentId:'lea',balanceCents:9000}),motive(false,market,household,{residentId:'lea',balanceCents:9000}));
 const h={...household,pricesCents:{}};assert.deepEqual(motive(true,market,h),motive(false,market,h));
});
test('no other wallet or personal incentive overrides shared shortage priority',()=>{
 assert.deepEqual(motive(true,{wallets:{lea:ownWallet,tim:{balanceCents:0}}}),motive(true,{wallets:{lea:ownWallet,tim:{balanceCents:90000}}}));
 const h={...household,balanceCents:1000};assert.deepEqual(motive(true,market,h),motive(false,market,h));
});
test('zero existing wallet differs from absent wallet; unknown and overflow are not predictions',()=>{
 assert.equal(preview(0).preferenceBonus,6);assert.equal(preview(Number.MAX_SAFE_INTEGER).status,'UNKNOWN');assert.equal(previewPersonalIncome({prices}).status,'UNKNOWN');
 assert.equal(motive(true,{wallets:{lea:{balanceCents:0}}}).reason,'PAID_WORK_PERSONAL_RESERVE_PILOT');
});
test('canonical controlled domain commission creates a market wallet, subsequent earned payment reduces shortage',()=>{
 const s={version:1,simMinute:480,people:{lea:{id:'lea',kind:'NPC',contextId:'work'}},scheduler:{agents:{lea:{transit:null,activity:'WAIT'}}},localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},positions:{lea:{tile:{...WORK_DESK},goal:null,contextId:'work'}}},life:{schemaVersion:2},household:{balanceCents:60000,pricesCents:prices}};
 openBuildingMarket(s,{id:'market',blueprintId:MARKET_BLUEPRINT_ID,footprint:{x:2,y:35,w:5,h:4}});assert.deepEqual(s.localMarket.wallets,{});
 const submit=a=>{const e=prepareLivelihoodAction(s,a);applyLivelihoodEvent(s,e.type,e.payload);s.version++;validateLivelihood(s);};
 submit({type:'LIVELIHOOD_OPEN',actorId:'world'});
 const complete=()=>{submit({type:'LIVELIHOOD_ACCEPT',actorId:'lea'});for(let i=0;i<25;i++){s.simMinute++;submit({type:'LIVELIHOOD_OBSERVE',actorId:'world'});}};
 complete();assert.equal(s.localMarket.wallets.lea.balanceCents,800);assert.equal(s.household.balanceCents,61600);
 s.simMinute+=120;const options={...opt,livelihood:s.livelihood,simMinute:s.simMinute,incomePilot:true};assert.equal(paidWorkMotivation(s.household,s.localMarket,'lea',null,options).reason,'PAID_WORK_PERSONAL_RESERVE_PILOT');
 complete();assert.equal(s.localMarket.wallets.lea.balanceCents,1600);assert.equal(s.household.balanceCents,63200);assert.equal(paidWorkMotivation(s.household,s.localMarket,'lea',null,{...options,simMinute:s.simMinute}).eligible,false);
});
test('INCOME research marker separated from FINANCIAL, offline only, cold replay',async()=>{
 const root=mkdtempSync(join(tmpdir(),'income-profile-'));let app;
 try{const f=prepareBasketResearchSave(root,73,'FINANCIAL'),i=prepareBasketResearchSave(root,73,'INCOME');assert.notEqual(f.db,i.db);assert.ok(isBasketResearchDir(dirname(i.db)));
 const config={databaseFile:i.db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:'INCOME',...alphaHomeOptions()};app=createSandboxServer(config);await assert.rejects(app.start(),/OFFLINE_ONLY/);app.advance(1);const proof=app.world.verify();await app.stop();app=createSandboxServer(config);assert.deepEqual(app.world.verify(),proof);await app.stop();app=null;
 assert.throws(()=>createSandboxServer({...config,basketResearchMode:'FINANCIAL'}),/ALPHA_SAVE_REQUIRES|PROFILE_MISMATCH/);
 }finally{await app?.stop();rmSync(root,{recursive:true,force:true});}
});
import {chooseNewTask,canStartElective} from './resident-task-arbiter.mjs';
import {houseLayout} from './layout-registry.mjs';
test('shared arbiter applies experimental motive only to reachable free residents; urgent needs still veto',async()=>{
 const root=mkdtempSync(join(tmpdir(),'income-arbiter-'));let app;
 try{const {db}=prepareBasketResearchSave(root,73,'INCOME');app=createSandboxServer({databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:'INCOME',...alphaHomeOptions()});const w=app.world,layout=houseLayout('P07').HOUSE_LAYOUT;
 const free=w.frame().residents.find(a=>canStartElective(w,a));assert.ok(free);
 const view={...w,localMarketState:()=>({wallets:{[free.id]:{balanceCents:800}}})};
 const opts={allowGarden:false,allowMarket:false,allowVisit:false,allowCivicGreen:false,preferredWorkActorId:free.id};const version=w.frame().worldVersion;
 assert.equal(chooseNewTask(view,layout,opts),null);assert.equal(chooseNewTask(view,layout,{...opts,incomePilot:true})?.personId,free.id);
 const hungry={...view,lifeState:()=>({...w.lifeState(),hunger:{...w.lifeState().hunger,[free.id]:100}})};
 assert.equal(chooseNewTask(hungry,layout,{...opts,incomePilot:true}),null);assert.equal(w.frame().worldVersion,version);
 }finally{await app?.stop();rmSync(root,{recursive:true,force:true});}
});
