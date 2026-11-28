#!/usr/bin/env node
/**
 * Deterministic observation-only goal audit. It does not replace the resident
 * arbiter or enable AI. Each seed has its own disposable P07 SQLite journal.
 */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {HOUSE_LAYOUT as P07} from '../sandbox-web/settlement-layout.mjs';
import {listActorOpportunities} from '../sandbox-web/cognition-bridge.mjs';

function value(flag,fallback){const i=process.argv.indexOf('--'+flag);return i<0?fallback:process.argv[i+1];}
const minutes=Number(value('minutes','12'));
const seeds=value('seeds','17,41,73').split(',').map(Number);
if(!Number.isSafeInteger(minutes)||minutes<1||minutes>120||seeds.length<1||seeds.length>5||
   seeds.some(seed=>!Number.isSafeInteger(seed)||seed<0||seed>1_000_000)||
   new Set(seeds).size!==seeds.length)
 throw Error('Invalid --minutes or --seeds');

function inspect(world,stats){
 const start=world.frame();
 for(const actor of start.residents){
  const opportunities=listActorOpportunities(world,P07,actor.id);
  assert.equal(opportunities.personId,actor.id);
  assert.equal(opportunities.worldVersion,start.worldVersion);
  assert.equal(opportunities.goalProjection?.worldVersion,start.worldVersion);
  assert.equal(opportunities.goalProjection.personId,actor.id);
  const ids=new Set(opportunities.choices.map(choice=>choice.id));
  assert.equal(ids.size,opportunities.choices.length,'Duplicate actor action');
  for(const choice of opportunities.choices){
   assert.equal(choice.personId,actor.id);
   assert.equal(choice.worldVersion,start.worldVersion);
  }
  for(const goal of opportunities.goalProjection.goals){
   assert.ok(goal.actionIds.every(id=>ids.has(id)),`Unregistered goal action ${goal.goalId}`);
   if(goal.status==='UNMET'){
    assert.deepEqual(goal.actionIds,[]);
    assert.ok(goal.reasonCodes.includes('NO_FEASIBLE_ACTION_OFFERED'));
   }else assert.ok(goal.actionIds.length>0);
   const key=`${goal.goalId}:${goal.status}`;
   stats[key]=(stats[key]??0)+1;
  }
 }
 assert.equal(world.frame().worldVersion,start.worldVersion,'Observation must not mutate the world');
}
async function runSeed(seed){
 const folder=mkdtempSync(join(tmpdir(),`alw-goal-shadow-${seed}-`));
 const opts={port:0,seed,layoutRevision:'P07',databaseFile:join(folder,'world.sqlite')};
 let app=null;
 try{
  app=createSandboxServer(opts);
  const stats={};
  for(let i=0;i<minutes;i++){
   inspect(app.world,stats);
   app.advance(1);
  }
  inspect(app.world,stats);
  const proof=app.world.verify();
  const before=app.world.frame();
  const final=before.residents.map(a=>({id:a.id,goals:listActorOpportunities(app.world,P07,a.id).goalProjection}));
  await app.stop();app=null;
  app=createSandboxServer(opts);
  assert.deepEqual(app.world.verify(),proof,'Reopened journal differs');
  assert.deepEqual(app.world.frame(),before,'Reopened frame differs');
  for(const sample of final)assert.deepEqual(
   listActorOpportunities(app.world,P07,sample.id).goalProjection,sample.goals,
   `Goal projection changed after reopen: ${sample.id}`);
  return {seed,simulatedMinutes:minutes,worldVersion:before.worldVersion,
   hash:proof.stateHash,observations:(minutes+1)*before.residents.length,goals:stats};
 }finally{
  if(app)await app.stop();
  rmSync(folder,{recursive:true,force:true});
 }
}

const results=[];
for(const seed of seeds)results.push(await runSeed(seed));
console.log(JSON.stringify({status:'PASS',mode:'SHADOW_NO_AUTONOMY_CLAIM',layout:'P07',results}));
