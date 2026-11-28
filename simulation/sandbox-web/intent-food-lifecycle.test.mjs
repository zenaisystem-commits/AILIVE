import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {IntentQueue,listResidentChoices} from './cognition-bridge.mjs';
import {createMindExecution} from './host-action-boundaries.mjs';

// A real SQLite journal, real movement and food commands. Only the test
// scenario's optional background roaming interval is extended, as in the
// existing food-offer fixture, to isolate the interleaving under test.
function withKitchen(run){
 const dir=mkdtempSync(join(tmpdir(),'alw-intent-food-')),databaseFile=join(dir,'world.sqlite');
 const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.intervalMinutes=1440;
 let core,w,q,n=0;
 const cmd=(prefix='qa9-food-test-')=>({expectedVersion:w.frame().worldVersion,idempotencyKey:`${prefix}verified-${++n}`});
 const submit=(id,action)=>w.npc(id).submit({...cmd(),action:{actorId:id,...action}});
 const reopen=()=>{const proof=w.verify();core.close();core=createLivingCore({databaseFile});w=core.world(seed.worldId,{domainContractVersion:2});assert.deepEqual(w.verify(),proof);q=new IntentQueue();q.bind(w);};
 try{
  core=createLivingCore({databaseFile});w=core.createWorld(seed);q=new IntentQueue();q.bind(w);
  w.openLife(cmd('life-open-'));w.householdControl({...cmd('household-control-'),action:{type:'HOUSEHOLD_OPEN'}});
  w.livelihoodControl({...cmd('livelihood-control-'),action:{type:'LIVELIHOOD_OPEN'}});
  w.gardenControl({...cmd('garden-control-'),action:{type:'GARDEN_OPEN',plots:P07.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park'}))}});
  w.cognitionControl({...cmd('cognition-control-'),action:{type:'COGNITION_OPEN'}});
  submit('lea',{type:'MOVE_LOCAL',x:38,y:5});w.advance({...cmd(),minutes:70},{includeSnapshot:false});
  submit('mia',{type:'MOVE_LOCAL',x:39,y:5});w.advance({...cmd(),minutes:70},{includeSnapshot:false});
  for(const id of ['lea','mia'])assert.equal(w.frame().residents.find(p=>p.id===id).localGoal,null);
  run({get w(){return w;},get q(){return q;},submit,reopen,register(kind,traceId){const result=q.register(w,P07,{kind,personId:'lea',traceId});assert.equal(result.accepted,true,JSON.stringify(result));return w.cognitionState().intentLedger.pending.lea;}});
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
}
const take=(f,food)=>f.submit('lea',{type:'LIFE_TAKE',food,receiptId:`food-qa9-take-${food}`});
const pending=f=>f.w.cognitionState().intentLedger.pending.lea;
const meals=f=>f.w.lifeState().history.filter(e=>e.actorId==='lea'&&e.kind==='EAT');

test('registered pantry intent stays executable when the original food is acquired before dispatch, including restart',()=>withKitchen(f=>{
 const p=f.register('PANTRY','qa9-pantry-acquired');assert.equal(p.food,'bread');take(f,'bread');f.reopen();
 assert.ok(listResidentChoices(f.w,P07,'lea').some(o=>o.kind==='EAT'&&o.food==='bread'));
 assert.equal(meals(f).length,0);
 const executable=f.q.consume(f.w,P07).find(o=>o.traceId===p.traceId);assert.ok(executable,'the registered plan can finish with the owned portion');
 const mind=createMindExecution(f.w,()=>P07);assert.equal(mind.submit(executable,{type:'LIFE_EAT',food:'bread',receiptId:`food-mind-eat-${p.traceId}`},'qa9-mind-eat-original',[]),true);
 f.q.reconcile(f.w,P07);assert.equal(pending(f),undefined);assert.equal(f.q.status().recent.at(-1).stage,'CONFIRMED');assert.equal(meals(f).length,1);f.reopen();assert.equal(f.q.status().recent.at(-1).reason,'FOOD_EATEN');
}));

test('registered eat intent is invalidated when its last portion is transferred, not falsely confirmed',()=>withKitchen(f=>{
 take(f,'bread');const p=f.register('EAT','qa9-eat-given-away');
 f.submit('lea',{type:'LIFE_OFFER',recipientId:'mia',food:'bread',offerId:'offer-qa9-transfer-bread'});
 f.submit('mia',{type:'LIFE_RESPOND',offerId:'offer-qa9-transfer-bread',response:'ACCEPT'});
 assert.equal(f.w.lifeState().residents.lea.inventory.bread,0);assert.equal(f.w.lifeState().residents.mia.inventory.bread,1);f.reopen();
 assert.equal(f.q.consume(f.w,P07).some(o=>o.traceId===p.traceId),false);assert.equal(pending(f),undefined);
 assert.equal(f.q.status().recent.at(-1).reason,'OWNED_FOOD_GONE');assert.equal(f.q.status().recent.at(-1).stage,'INVALIDATED');assert.equal(meals(f).length,0);f.reopen();assert.equal(pending(f),undefined);
}));

test('registered pantry intent yields to a different owned food even while original stock remains',()=>withKitchen(f=>{
 const p=f.register('PANTRY','qa9-pantry-alternate');assert.equal(p.food,'bread');take(f,'apple');
 assert.ok(f.w.lifeState().fridge.stock.bread>0);assert.equal(f.w.lifeState().residents.lea.inventory.apple,1);
 f.q.consume(f.w,P07);assert.equal(pending(f),undefined);assert.equal(f.q.status().recent.at(-1).reason,'PANTRY_SUPERSEDED_BY_OWNED_FOOD');assert.equal(meals(f).length,0);
 const next=f.register('EAT','qa9-eat-alternate');assert.equal(next.food,'apple');assert.equal(f.q.consume(f.w,P07).some(o=>o.traceId===next.traceId),true);f.reopen();assert.equal(pending(f).food,'apple');
}));
