import test from 'node:test';
import assert from 'node:assert/strict';
import {previewComputerWear} from './maintenance-foresight.mjs';
import {canStartElective,electiveBlockReason} from './resident-task-arbiter.mjs';
import {createSandboxServer} from './server.mjs';
const actor={id:'lea',localTile:{x:1,y:2}};
const world=(extra={})=>({lifeState:()=>({hunger:{lea:0}}),careState:()=>({needs:{lea:{bladder:0,hygiene:100}}}),waterState:()=>null,gardenState:()=>null,livelihoodState:()=>null,frame:()=>({}),...extra});
test('wear follows one point per work minute and per order',()=>{assert.deepEqual(previewComputerWear(60,{workMinutes:25,orders:2}),{condition:60,demand:27,remaining:33,fits:true,maintenanceEligibleNow:true,maintenanceEligibleAfter:true,exhaustedAfter:false,unservedWearUnits:0});});
test('exact exhaustion differs from insufficient reserves',()=>{assert.equal(previewComputerWear(25).fits,true);assert.equal(previewComputerWear(25).exhaustedAfter,true);assert.equal(previewComputerWear(24).fits,false);assert.equal(previewComputerWear(24).unservedWearUnits,1);});
test('threshold and invalid input',()=>{assert.equal(previewComputerWear(86).maintenanceEligibleAfter,false);assert.equal(previewComputerWear(85).maintenanceEligibleAfter,true);for(const v of [null,-1,121,1.5,NaN])assert.equal(previewComputerWear(v),null);assert.equal(previewComputerWear(100,{orders:-1}),null);});
test('shared elective gate reports first reason without changing need priority',()=>{for(const [w,a,reason] of [[world(),actor,null],[world(),{...actor,localGoal:{x:2,y:2}},'MOVEMENT'],[world({lifeState:()=>({hunger:{lea:100}})}),actor,'FOOD'],[world({careState:()=>({needs:{lea:{bladder:90,hygiene:100}}})}),actor,'TOILET'],[world({waterState:()=>({task:{actorId:'lea'}})}),actor,'WATER'],[world(),{id:'lea'},'NO_POSITION']]){assert.equal(electiveBlockReason(w,a),reason);assert.equal(canStartElective(w,a),reason===null);}});
test('maintenance trace cannot be enabled in ordinary world',()=>{assert.throws(()=>createSandboxServer({port:0,maintenanceObserver:()=>{}}),/MAINTENANCE_TRACE_REQUIRES_RESEARCH/);});

import {sharedComputerAvailable} from './maintenance-foresight.mjs';
import {chooseNewTask} from './resident-task-arbiter.mjs';
import {dispatchLivelihood} from './livelihood-policy.mjs';
import {HOUSE_LAYOUT} from './house-layout.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {BASKET_RESEARCH_ID,alphaHomeOptions} from './alpha-home-profile.mjs';
import {prepareBasketResearchSave} from './alpha-home-save.mjs';

test('new commission preference respects exact remaining wear and existing repair lease',()=>{
 for(const [condition,expected] of [[0,false],[24,false],[25,true],[60,true],[120,true]]){
  const e={condition:{computer:condition},job:null};
  assert.equal(sharedComputerAvailable(e,{maintenancePilot:true}),expected);
  assert.equal(sharedComputerAvailable(e),condition>0);
 }
 assert.equal(sharedComputerAvailable({condition:{computer:100},job:{equipment:'computer'}},{maintenancePilot:true}),false);
 assert.equal(sharedComputerAvailable(undefined,{maintenancePilot:true}),true);
 assert.equal(sharedComputerAvailable({condition:{computer:10}},{maintenancePilot:true,workMinutes:10}),true);
});

test('arbiter and work dispatcher both defer new work when sole computer cannot finish',async()=>{
 const app=createSandboxServer({port:0,seed:17});
 try{
  const w=app.world,before=w.frame().worldVersion,requests=[];
  const view={frame:()=>w.frame(),lifeState:()=>w.lifeState(),careState:()=>w.careState(),waterState:()=>w.waterState(),gardenState:()=>w.gardenState(),livelihoodState:()=>w.livelihoodState(),householdState:()=>({...w.householdState(),balanceCents:10000}),propertyState:()=>({maintenance:{infrastructure:{equipment:{condition:{computer:24},job:null}}}}),npc:id=>({personality:()=>w.npc(id).personality(),submit:r=>requests.push(r)})};
  const opts={allowGarden:false,allowMarket:false,allowVisit:false,allowCivicGreen:false};
  assert.equal(chooseNewTask(view,HOUSE_LAYOUT,opts)?.kind,'WORK');
  assert.equal(chooseNewTask(view,HOUSE_LAYOUT,{...opts,maintenancePilot:true}),null);
  dispatchLivelihood(view,HOUSE_LAYOUT,{maintenancePilot:true});assert.equal(requests.length,0);
  dispatchLivelihood(view,HOUSE_LAYOUT);assert.equal(requests.length,1);assert.equal(requests[0].action.type,'LIVELIHOOD_ACCEPT');
  assert.equal(w.frame().worldVersion,before);
 }finally{await app.stop();}
});

test('maintenance profile is offline, separately bound, and cold-reopens after real host ticks',async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-maintenance-pilot-'));let app;
 try{
  const db=prepareBasketResearchSave(root,17,'MAINTENANCE').db;
  const opts={databaseFile:db,port:0,seed:17,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:'MAINTENANCE',...alphaHomeOptions()};
  assert.throws(()=>createSandboxServer({...opts,basketResearchMode:'INCOME'}),/ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);
  app=createSandboxServer(opts);await assert.rejects(app.start(),/BASKET_RESEARCH_OFFLINE_ONLY/);
  app.advance(2);const proof=app.world.verify();await app.stop();app=null;
  app=createSandboxServer(opts);assert.deepEqual(app.world.verify(),proof);
 }finally{try{await app?.stop();}finally{rmSync(root,{recursive:true,force:true});}}
});
