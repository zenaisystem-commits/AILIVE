import test from 'node:test';
import assert from 'node:assert/strict';
import {createCareExecution,createTravelExecution,createMindExecution,createGoalPlanningContext} from './host-action-boundaries.mjs';
const fail=fn=>assert.throws(fn,{code:'HOST_ACTION_SCOPE_DENIED'});
const fixture=()=>{
 const calls=[],frame={worldId:'home',worldVersion:42,simMinute:600,residents:[{id:'lea',localTile:{x:1,y:1},localGoal:null},{id:'jonas',localTile:{x:2,y:2},localGoal:null}]};
 const c={schemaVersion:2,simMinute:600,needs:{lea:{bladder:90,hygiene:90},jonas:{bladder:0,hygiene:100}},careRooms:[{id:'wc',fixtures:{TOILET:{x:3,y:4},SHOWER:{x:5,y:6}}}],rooms:{wc:{session:null,reservation:{personId:'lea',kind:'TOILET',requestedAt:590}}}};
 const p={personId:'lea',kind:'ROAM',stage:'REGISTERED',traceId:'goalpilot_lea_600_42',target:{x:7,y:8},food:null,partnerId:null};
 const world={frame:()=>frame,careState:()=>c,cognitionState:()=>({intentLedger:{pending:{lea:p}}}),npc:id=>({submit:cmd=>calls.push([id,cmd]),recall:()=>[],contactHistory:()=>[],commitments:()=>[]}),reviewCare:cmd=>calls.push(['review',cmd]),observeCare:cmd=>calls.push(['observe',cmd])};
 return {world,frame,c,p,calls};
};
test('care movement is limited to the actor’s live reserved fixture, no general commands or spoofed actor',()=>{
 const {world,c,calls}=fixture(),port=createCareExecution(world),move={type:'MOVE_LOCAL',x:3,y:4};
 assert.ok(Object.isFrozen(port)); assert.equal(port.npc,undefined);
 assert.equal(port.submit('lea',move,'key',[]),true);
 fail(()=>port.submit('lea',{...move,x:5},'key',[]));
 fail(()=>port.submit('jonas',move,'key',[]));
 fail(()=>port.submit('lea',{...move,actorId:'jonas'},'key',[]));
 fail(()=>port.submit('lea',{type:'HOUSEHOLD_ORDER'},'key',[]));
 c.simMinute=710;fail(()=>port.submit('lea',move,'key',[]));
 assert.equal(calls.length,1);
});
test('care reserve, observation, expiry and finish have separate live evidence',()=>{
 const {world,c,calls}=fixture(),port=createCareExecution(world),cmd={idempotencyKey:'key',expectedVersion:42};
 fail(()=>port.submit('jonas',{type:'CARE_RESERVE',roomId:'wc',kind:'TOILET'},'key',[]));
 fail(()=>port.submit('lea',{type:'CARE_RESERVE',roomId:'wc',kind:'SHOWER'},'key',[]));
 fail(()=>port.review(cmd));fail(()=>port.observe({...cmd,personId:'lea'}));
 c.simMinute=710;port.review(cmd);
 c.rooms.wc={reservation:null,session:{personId:'lea',kind:'TOILET',minutes:2,observedAt:709}};
 fail(()=>port.observe({...cmd,personId:'jonas'}));fail(()=>port.observe({...cmd,expectedVersion:41,personId:'lea'}));
 port.observe({...cmd,personId:'lea'});fail(()=>port.submit('lea',{type:'CARE_FINISH'},'key',[]));
 c.rooms.wc.session.minutes=3;port.submit('lea',{type:'CARE_FINISH'},'key',[]);
 assert.equal(calls.length,3);
});
test('Mind movement requires the current actor, trace, kind and exact target',()=>{
 const {world,p,calls}=fixture(),port=createMindExecution(world,()=>({})),move={type:'MOVE_LOCAL',x:7,y:8};
 assert.equal(port.submit({...p},move,'key',[]),true);
 fail(()=>port.submit({...p,personId:'jonas'},move,'key',[]));
 fail(()=>port.submit({...p,traceId:'old'},move,'key',[]));
 fail(()=>port.submit({...p,target:{x:9,y:8}},{...move,x:9},'key',[]));
 fail(()=>port.submit({...p},{...move,y:9},'key',[]));
 fail(()=>port.submit({...p},{type:'PROPERTY_GIFT'},'key',[]));
 p.stage='CANCELLED';fail(()=>port.submit({...p},move,'key',[]));
 assert.equal(calls.length,1);
});
test('Mind food and social commands use the registered food, partner and receipt/trace',()=>{
 const {world,p,calls}=fixture(),port=createMindExecution(world,()=>({}));
 Object.assign(p,{kind:'PANTRY',food:'bread',target:null});
 const take={type:'LIFE_TAKE',food:'bread',receiptId:`food-mind-take-${p.traceId}`};
 port.submit({...p},take,'key',[]);fail(()=>port.submit({...p},{...take,food:'apple'},'key',[]));
 fail(()=>port.submit({...p},{...take,receiptId:'other'},'key',[]));
 p.kind='EAT';fail(()=>port.submit({...p},take,'key',[]));
 Object.assign(p,{kind:'SOCIAL',food:null,partnerId:'jonas',traceId:'goalpilot_leisure_social_lea_600_42'});
 const invite={type:'INVITE_CONTACT',contactId:p.traceId,recipientId:'jonas'};
 port.submit({...p},invite,'key',[]);fail(()=>port.submit({...p},{...invite,recipientId:'lea'},'key',[]));
 fail(()=>port.submit({...p},{...invite,contactId:'another'},'key',[]));
 assert.equal(calls.length,2);
});
test('goal context is detached, lazy, actor-bound and does not expose a WorldStore',()=>{
 const {world,frame}=fixture();let reads=0;
 world.npc=id=>{assert.equal(id,'lea');return {submit:()=>assert.fail('write'),recall:()=>{reads++;return [];},contactHistory:()=>[],commitments:()=>[]};};
 const input={actor:{id:'lea',hunger:90},opportunities:{personId:'lea',worldVersion:42,choices:[]},simMinute:600,recentOutcomes:[],reservedKinds:[]};
 const context=createGoalPlanningContext(world,input,{socialExperience:true});
 assert.equal(reads,0);assert.equal(context.world,undefined);assert.equal(context.npc,undefined);
 context.actor.hunger=0;assert.equal(input.actor.hunger,90);
 const evidence=context.readOwnSocialExperience();assert.equal(evidence.personId,'lea');assert.equal(reads,3);
 fail(()=>createGoalPlanningContext(world,{...input,actor:{id:'jonas'}}));
 fail(()=>createGoalPlanningContext(world,{...input,recentOutcomes:[{personId:'jonas'}]}));
 frame.worldVersion++;fail(()=>createGoalPlanningContext(world,input));fail(()=>context.readOwnSocialExperience());
});
test('travel execution cannot issue arbitrary actions or interrupt a stale/unassigned route',()=>{
 const {world,frame,calls}=fixture(),port=createTravelExecution(world);
 assert.deepEqual(Object.keys(port),['interrupt']);
 const snapshot=structuredClone(frame);snapshot.residents[0].localGoal={x:7,y:8};
 assert.equal(port.interrupt('lea',{snapshot,layout:{},key:'key',softCodes:[]}),false);
 assert.equal(calls.length,0);
});
