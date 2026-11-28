import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {WorldStore} from '../adapters/sqlite.mjs';
import {replay} from '../dist/core/runtime.js';
import {planDomainGoals} from '../dist/core/domain-planning.js';
import {applyDomainEvent} from '../dist/core/domain-v2.js';

const goal=(id,scope,key,desired,weight)=>({id,scope,key,desired,weight});
function fixture(worldId,{autoExecute=false,goals=[goal('charge','TARGET','charge',100,20)],
  duration=0,resources=[{id:'device',contextId:'room',values:{charge:10}}],people=['ada'],maxCandidates=256}={}){
  return createDomainSeedV3({worldId,contexts:[{id:'room',kind:'LOGICAL'}],
    npcs:people.map(id=>({id,name:id})),personalitySeed:415,memory:true,decision:true,
    planning:{schemaVersion:1,ruleVersion:1,autoExecute,minUtility:1,maxCandidates,
      memoryWeight:0,durationPenalty:1,goals},
    actionPack:{schemaVersion:1,capabilities:[{id:'do',version:1}],attributes:[{id:'charge',min:0,max:100}],
      resources,actorValues:{},grants:people.map(personId=>({personId,capabilityId:'do'})),
      actions:[
        {id:'charge_device',version:1,capabilityId:'do',durationMinutes:duration,requiresTarget:true,
          preconditions:[{scope:'TARGET',key:'charge',op:'lte',value:95}],
          effects:[{scope:'TARGET',key:'charge',op:'add',value:5}]},
        {id:'rest',version:1,capabilityId:'do',durationMinutes:0,requiresTarget:false,
          preconditions:[{scope:'NEED',key:'energy',op:'lte',value:90}],
          effects:[{scope:'NEED',key:'energy',op:'add',value:10}]},
        {id:'socialize',version:1,capabilityId:'do',durationMinutes:0,requiresTarget:false,
          preconditions:[{scope:'NEED',key:'social',op:'lte',value:90}],
          effects:[{scope:'NEED',key:'social',op:'add',value:10}]}
      ]}
  });
}
const advance=(w,minutes,id)=>w.advance({idempotencyKey:id,minutes,expectedVersion:w.snapshot().worldVersion});

test('ALW-012: numeric goal registry chooses differently in two data-only scenarios',()=>{
  const core=createLivingCore();try{
    const energy=core.createWorld(fixture('goal_energy',{goals:[goal('gain_energy','NEED','energy',100,30),goal('gain_social','NEED','social',100,1)]}));
    const social=core.createWorld(fixture('goal_social',{goals:[goal('gain_energy','NEED','energy',100,1),goal('gain_social','NEED','social',100,30)]}));
    const a=energy.npc('ada').planGoals(),b=social.npc('ada').planGoals();
    assert.equal(a.chosenActionId,'rest');assert.equal(b.chosenActionId,'socialize');
    assert.ok(a.options.find(x=>x.actionId==='rest').impacts.some(x=>x.goalId==='gain_energy'&&x.contribution>0));
    assert.equal(a.options.find(x=>x.actionId==='charge_device').score,0);
    assert.equal(energy.npc('ada').planGoals({targetId:'device'}).chosenActionId,'rest');
    assert.ok(!JSON.stringify(energy.snapshot()).includes('planning'));
    energy.verify();social.verify();
  }finally{core.close();}
});

test('ALW-012: autonomous scheduler executes goal action via verified capability and replay',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alw-goals-')),file=path.join(dir,'world.sqlite');
  let core=createLivingCore({databaseFile:file});try{
    const w=core.createWorld(fixture('goal_auto',{autoExecute:true}));
    assert.equal(w.npc('ada').planGoals().chosenActionId,'charge_device');
    const outcome=advance(w,1,'first');
    assert.ok(outcome.receipt.eventIds.length);
    const state=new WorldStore(file);
    let expected;
    try{
      const current=state.load('goal_auto');
      assert.equal(current.actions.resources.device.values.charge,15);
      assert.equal(current.actions.executions['auto-3'].status,'COMPLETED');
      assert.equal(current.scheduler.agents.ada.activity,'WAIT');
      expected=planDomainGoals(current,'ada');
      assert.deepEqual(planDomainGoals(replay(state.events('goal_auto')),'ada'),expected);
      assert.deepEqual(planDomainGoals(state.reconstruct('goal_auto',{useSnapshot:true}),'ada'),expected);
      const copied=new WorldStore();try{
        copied.importWorld(state.exportWorld('goal_auto'));
        assert.deepEqual(planDomainGoals(copied.load('goal_auto'),'ada'),expected);
        copied.verify('goal_auto');
      }finally{copied.close();}
    }finally{state.close();}
    w.verify();core.close();core=createLivingCore({databaseFile:file});
    assert.deepEqual(core.world('goal_auto',{domainContractVersion:2}).npc('ada').planGoals(),expected);
  }finally{core.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('ALW-012: replan on reserved target drops stale concurrent intent; next cycle resumes',()=>{
  const core=createLivingCore();try{
    const w=core.createWorld(fixture('goal_contended',{autoExecute:true,duration:30,people:['ada','bea']}));
    advance(w,1,'first');
    const storeState=w.npc('ada').actionState({targetId:'device'});
    const other=w.npc('bea').actionState({targetId:'device'});
    const all=[...storeState.executions,...other.executions];
    assert.equal(all.length,1,'Only one actor can reserve the device');
    assert.equal(all[0].status,'RUNNING');
    assert.equal(other.executions.length+storeState.executions.length,1);
    assert.equal(w.npc('bea').planGoals().chosenActionId,null);
    advance(w,31,'complete');
    const result=w.npc('ada').actionState({targetId:'device'}).resource.values.charge;
    assert.equal(result,15);
    advance(w,150,'retry-cycle');
    const after=w.npc('ada').actionState({targetId:'device'}).resource.values.charge;
    assert.ok(after>=15,'Next cycle may replan, without bypassing resource reservation');
    w.verify();
  }finally{core.close();}
});

test('ALW-012: strict opt-in and schema limits reject invalid policies / budgets',()=>{
  const core=createLivingCore();try{
    const seed=fixture('no_plan');delete seed.planning;
    const w=core.createWorld(seed);
    assert.throws(()=>w.npc('ada').planGoals(),e=>e.code==='FEATURE_NOT_ENABLED');
    w.verify();
  }finally{core.close();}
  for(const bad of [
    {goals:[goal('bad','NEED','hunger',100,1)]},
    {goals:[goal('bad','TARGET','charge',101,1)]},
    {goals:[{...goal('bad','NEED','energy',100,10),personIds:['outsider']}]},
    {goals:[goal('bad','NEED','energy',100,10)],maxCandidates:0},
    {goals:[goal('bad','NEED','energy',100,10)],minUtility:0},
    {goals:[goal('bad','NEED','energy',100,10)],unexpected:1},
    {goals:[goal('bad','NEED','energy',100,10)],autoExecute:'yes'}
  ]){
    const a=fixture('bad_copy');a.planning={...a.planning,...bad};
    const invalidCore=createLivingCore();try{
      assert.throws(()=>invalidCore.createWorld(a),e=>e.code==='INVALID_PLANNING_POLICY');
    }finally{invalidCore.close();}
  }
  const limited=fixture('small_budget',{maxCandidates:1});
  const another=createLivingCore();try{
    const w=another.createWorld(limited);
    assert.throws(()=>w.npc('ada').planGoals(),e=>e.code==='PLANNING_BUDGET_EXCEEDED');
  }finally{another.close();}
});

test('ALW-012: hard blockers win, forged autonomous action cannot replay',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alw-plan-safety-')),file=path.join(dir,'world.sqlite');
  const core=createLivingCore({databaseFile:file});try{
    const blocked=core.createWorld(fixture('goal_blocked',{resources:[{id:'device',contextId:'room',values:{charge:96}}]}));
    const blockedTrace=blocked.npc('ada').planGoals();
    assert.equal(blockedTrace.chosenActionId,null);
    assert.equal(blockedTrace.options.find(o=>o.actionId==='charge_device').reason,'PRECONDITION_FAILED');
    assert.throws(()=>blocked.npc('ada').planGoals({actorId:'other'}),e=>e.code==='INVALID_ACTION_TARGET');
    const w=core.createWorld(fixture('goal_forgery',{autoExecute:true}));
    advance(w,1,'one');
    const store=new WorldStore(file);try{
      const events=store.events('goal_forgery');
      const ix=events.findIndex(e=>e.type==='ActionCompletedV2'&&e.payload.taskId!==undefined);
      assert.ok(ix>0,'Verified autonomous action is in the journal');
      const before=replay(events.slice(0,ix));
      const forged=structuredClone(events[ix]);
      forged.payload.execution.actionId='rest';
      assert.throws(()=>applyDomainEvent(before,forged),e=>e.code==='INVALID_EVENT');
      assert.deepEqual(planDomainGoals(replay(events),'ada'),planDomainGoals(store.load('goal_forgery'),'ada'));
    }finally{store.close();}
    w.verify();blocked.verify();
  }finally{core.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('ALW-012: invalid autonomous candidate budget is rejected before scheduler start',()=>{
  assert.throws(()=>fixture('bad_auto_budget',{autoExecute:true,maxCandidates:1}),
    e=>e.code==='INVALID_PLANNING_POLICY');
});
