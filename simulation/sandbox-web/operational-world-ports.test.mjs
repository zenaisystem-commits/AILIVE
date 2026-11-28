import {permittedDecisionRead,permittedOperationalRead} from './port-read-contract.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {VISITOR_MEETING_TILE} from '../dist/core/domain-external-visits.js';
import {createMarketPort,createConstructionPort,createSupplierPort,createCivicGreenPort,createCottagePort,createVisitorPort,validateOperationalPolicy} from './operational-world-ports.mjs';
const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
const envelop=action=>({expectedVersion:2,idempotencyKey:'port-test-123',action});
function fixture(){
 const state={events:[],workerId:'mia',supplier:'trade-0123456789abcdef01234567'};
 const world={
  frame:()=>({worldVersion:2,residents:[{id:'mia'},{id:'jonas'}],simMinute:10}),
  npc:actorId=>({personality:()=>({traits:{curiosity:7}}),submit:command=>{state.events.push({kind:'npc',actorId,command});return {ok:true};},secret:'hidden'}),
  localMarketState:()=>({stalls:{'market-1':{stock:{bread:4,apple:2}}}}),
  constructionState:()=>({project:{id:'project-1',workerId:state.workerId,status:'ASSIGNED',site:{workTile:{x:7,y:8}}}}),
  localSpaceState:()=>({config:{width:HOUSE_LAYOUT.width,height:HOUSE_LAYOUT.height,houseProfile:{layoutRevision:HOUSE_LAYOUT.revision}}}),
  communityConsentState:()=>({proposals:{[state.supplier]:{summary:'Haendlerkontakt|v1|building|1',status:'APPROVED'}},
   supplierSearches:{[state.supplier]:{proposalId:state.supplier,requestedAt:1}},supplierResponses:{}}),
  constructionControl:command=>{state.events.push({kind:'construction',command});return {ok:true};},
  respondSupplier:request=>{state.events.push({kind:'supplier',request});return {ok:true};},
  lifeState:()=>({hunger:{mia:10}}),livelihoodState:()=>({}),waterState:()=>({}),gardenState:()=>({}),
  founderAuthorityState:()=>null,careState:()=>({}),cottageState:()=>({}),citySurveyState:()=>({}),
  needsCottage:()=>false,housingBuildFinance:()=>({balanceCents:100}),
  constructionWorkerOnDuty:()=>false,marketWorkerOnDuty:()=>false,workshopWorkerOnDuty:()=>false,
  constructionWorkerBlock:()=>null,marketSellerPresent:()=>true,
  hiddenMutation:()=>{throw new Error('Never allowed');}
 };
 return {world,state};
}
test('three operational leaves have only their own frozen, detached capabilities',()=>{
 const {world}=fixture();
 const market=createMarketPort(world),build=createConstructionPort(world),supply=createSupplierPort(world);
 for(const p of [market,build,supply]){assert.ok(Object.isFrozen(p));assert.equal(p.hiddenMutation,undefined);}
 assert.equal(market.constructionControl,undefined);
 assert.equal(build.respondSupplier,undefined);
 assert.equal(supply.npc,undefined);
 assert.equal(supply.constructionState,undefined);
 assert.equal(build.localMarketState,undefined);
 assert.equal(market.npc('mia').secret,undefined);
 const frame=market.frame();frame.residents[0].id='spoof';assert.equal(world.frame().residents[0].id,'mia');
 assert.throws(()=>market.frame('secret'),{code:'OPERATIONAL_READ_DENIED'});
 assert.throws(()=>build.needsCottage('valid','extra'),{code:'OPERATIONAL_READ_DENIED'});
});
test('market command scope prevents off-catalog sale, actor spoofing and hidden flags',()=>{
 const {world,state}=fixture(),p=createMarketPort(world);
 const good={type:'MARKET_BUY',actorId:'mia',stallId:'market-1',food:'bread'};
 assert.equal(p.npc('mia').submit(envelop(good)).ok,true);
 assert.throws(()=>p.npc('mia').submit(envelop({...good,food:'caviar'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(envelop({...good,stallId:'fake'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(envelop({...good,actorId:'jonas'})),{code:'OPERATIONAL_ACTOR_DENIED'});
 assert.throws(()=>p.npc('mia').submit(envelop({...good,managerOverride:true})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(envelop({...good,type:'CONSTRUCTION_VOLUNTEER'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>p.npc('outsider'),{code:'OPERATIONAL_ACTOR_DENIED'});
 assert.throws(()=>p.npc('mia').submit(envelop({type:'MOVE_LOCAL',actorId:'mia',x:2,y:4})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(envelop({type:'USE_LOCAL_DOOR',actorId:'mia',doorId:'entry',open:true})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(envelop({type:'USE_LOCAL_DOOR',actorId:'mia',doorId:'entry',open:false})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(state.events.length,1);
});
test('construction controls accept only canonical project operations and valid assigned-worker routes',()=>{
 const {world,state}=fixture(),p=createConstructionPort(world);
 assert.equal(p.constructionControl(envelop({type:'CONSTRUCTION_ORDER',actorId:'world',projectId:'project-1'})).ok,true);
 assert.throws(()=>p.constructionControl(envelop({type:'CONSTRUCTION_COMPLETE',actorId:'world',projectId:'wrong'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.constructionControl(envelop({type:'HOUSEHOLD_DELIVER',actorId:'world',projectId:'project-1'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>p.constructionControl(envelop({type:'CONSTRUCTION_ORDER',actorId:'world',projectId:'project-1',fast:true})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(p.npc('mia').submit(envelop({type:'MOVE_LOCAL',actorId:'mia',x:7,y:8})).ok,true);
 assert.throws(()=>p.npc('jonas').submit(envelop({type:'MOVE_LOCAL',actorId:'jonas',x:7,y:8})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(envelop({type:'MARKET_BUY',actorId:'mia',stallId:'market-1',food:'bread'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 state.workerId='jonas';
 assert.throws(()=>p.npc('mia').submit(envelop({type:'MOVE_LOCAL',actorId:'mia',x:7,y:8})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(state.events.length,2);
});
test('supplier responder may answer only searched, registered trade contacts with exact request',()=>{
 const {world,state}=fixture(),p=createSupplierPort(world);
 const good={idempotencyKey:`supplier-reply-${state.supplier}`,expectedVersion:2,proposalId:state.supplier};
 assert.equal(p.respondSupplier(good).ok,true);
 assert.throws(()=>p.respondSupplier({...good,extra:true}),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.respondSupplier({...good,proposalId:'trade-feedbeef0123456789abcdef'}),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.respondSupplier({...good,idempotencyKey:'supplier-reply-anything'}),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(state.events.length,1);
});
test('JSON settings cannot expand operational read methods or commands',()=>{
 const edited=structuredClone(policy);
 edited.ports.market.actorCommands.push('CONSTRUCTION_COMPLETE');
 assert.throws(()=>validateOperationalPolicy(edited),{code:'OPERATIONAL_POLICY_INVALID'});
 edited.ports.market.actorCommands.pop();edited.ports.supplier.reads.push('lifeState');
 assert.throws(()=>validateOperationalPolicy(edited),{code:'OPERATIONAL_POLICY_INVALID'});
 edited.ports.supplier.reads.pop();edited.ports.construction.jurisdictionId='all';
 assert.throws(()=>validateOperationalPolicy(edited),{code:'OPERATIONAL_POLICY_INVALID'});
});

test('operational and decision reads share bounded argument shapes without broadening access',()=>{
 for(const name of ['frame','careState','lifeState','constructionState']){
  assert.equal(permittedDecisionRead(name,[]),true);
  assert.equal(permittedOperationalRead(name,[]),true);
  assert.equal(permittedDecisionRead(name,['unexpected']),false);
  assert.equal(permittedOperationalRead(name,['unexpected']),false);
 }
 assert.equal(permittedDecisionRead('constructionWorkerBlock',['mia']),true);
 assert.equal(permittedOperationalRead('constructionWorkerBlock',['mia']),true);
 assert.equal(permittedOperationalRead('constructionWorkerBlock',['mia','jonas']),false);
 assert.equal(permittedOperationalRead('needsCottage',['visitor-1']),true);
 assert.equal(permittedOperationalRead('needsCottage',['visitor-1',{}]),false);
 assert.equal(permittedDecisionRead('assessHousingPosition',['offer-1','mia']),true);
 assert.equal(permittedOperationalRead('assessHousingPosition',['offer-1','mia']),false);
});

test('retail employment command is narrowly scoped to actor, site and proposal',()=>{
 const {world,state}=fixture(),p=createMarketPort(world),action={type:'MARKET_ACCEPT_EMPLOYMENT',actorId:'mia',stallId:'market-1',proposalId:'employment-01'};
 assert.equal(p.npc('mia').submit(envelop(action)).ok,true);
 for(const bad of [{...action,actorId:'jonas'},{...action,stallId:'other'},{...action,proposalId:'bad proposal'},{...action,wageCents:1000}])assert.throws(()=>p.npc('mia').submit(envelop(bad)));
 assert.equal(state.events.length,1);
});

 test('construction founder commands are bound to existing commitments, actor and short procurement scope',()=>{
 const {world,state}=fixture();world.founderAuthorityState=()=>({founderIds:['mia'],mandates:{}});
 world.constructionState=()=>({project:{id:'project-1',status:'APPROVED'}});
 const p=createConstructionPort(world),a={type:'FOUNDER_MANDATE_SET',actorId:'mia',scope:'PROCUREMENT',expiresAt:70};
 assert.equal(p.npc('mia').submit(envelop(a)).ok,true);
 for(const bad of [{...a,scope:'ADMISSION'},{...a,expiresAt:71},{...a,expiresAt:null},{...a,actorId:'jonas'}])assert.throws(()=>p.npc(bad.actorId).submit(envelop(bad)));
 const receipt={type:'FOUNDER_CONSTRUCTION_APPROVE',actorId:'mia',commitment:{type:'CONSTRUCTION_ORDER',actorId:'world',projectId:'project-1'},maxCostCents:14400,expiresAt:70};
 assert.equal(p.npc('mia').submit(envelop(receipt)).ok,true);
 for(const bad of [{...receipt,commitment:{...receipt.commitment,projectId:'wrong'}},{...receipt,commitment:{...receipt.commitment,type:'MAP_EXPAND'}},{...receipt,expiresAt:71}])assert.throws(()=>p.npc('mia').submit(envelop(bad)));
 assert.equal(state.events.length,2);
 });

function extendedFixture(){
 const {world,state}=fixture();
 state.green={job:null};state.cottage={residentId:'mia',request:{id:'request-1'}};
 state.visits=[];state.authority={founderIds:['jonas'],mandates:{}};
 world.frame=()=>({worldVersion:2,residents:[{id:'mia'},{id:'jonas'}],simMinute:10,externalVisitors:state.visits});
 world.civicGreenState=()=>state.green;
 world.constructionState=()=>({structures:{park:{id:'park',blueprintId:'neighborhood-seating-v1',footprint:{x:0,y:0,w:4,h:4},wallTiles:[]}}});
 world.cottageState=()=>state.cottage;world.householdState=()=>({});
 world.founderAuthorityState=()=>state.authority;
 world.cottageControl=request=>{state.events.push({kind:'cottage',request});return {ok:true};};
 return {world,state};
}
test('green port cannot move non-workers, write cottage state or forge another actor',()=>{
 const {world,state}=extendedFixture(),p=createCivicGreenPort(world);
 assert.ok(Object.isFrozen(p));assert.equal(p.cottageControl,undefined);
 const a=p.npc('mia');assert.equal(a.personality,undefined);
 assert.throws(()=>a.submit(envelop({type:'MOVE_LOCAL',actorId:'mia',x:1,y:2})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>a.submit(envelop({type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:'missing'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 a.submit(envelop({type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:'park'}));
 state.green.job={actorId:'mia',structureId:'park'};
 a.submit(envelop({type:'CIVIC_GREEN_STEP',actorId:'mia'}));
 a.submit(envelop({type:'MOVE_LOCAL',actorId:'mia',x:1,y:2}));
 assert.throws(()=>a.submit(envelop({type:'MOVE_LOCAL',actorId:'mia',x:90,y:90})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('jonas').submit(envelop({type:'CIVIC_GREEN_RELEASE',actorId:'jonas'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>a.submit(envelop({type:'COTTAGE_ORDER',actorId:'mia',food:'bread'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 const g=p.civicGreenState();g.job.actorId='jonas';assert.equal(state.green.job.actorId,'mia');assert.equal(state.events.length,3);
});
test('cottage port restricts founder mandate, request ownership and system operations',()=>{
 const {world,state}=extendedFixture(),p=createCottagePort(world);
 const a=p.npc('mia'),f=p.npc('jonas');
 a.submit(envelop({type:'COTTAGE_REQUEST',actorId:'mia',food:'bread'}));
 assert.throws(()=>a.submit(envelop({type:'COTTAGE_REQUEST_APPROVE',actorId:'mia',requestId:'request-1'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>f.submit(envelop({type:'FOUNDER_MANDATE_SET',actorId:'jonas',scope:'ADMISSION',expiresAt:70})),{code:'OPERATIONAL_COMMAND_INVALID'});
 f.submit(envelop({type:'FOUNDER_MANDATE_SET',actorId:'jonas',scope:'PROCUREMENT',expiresAt:70}));
 assert.throws(()=>f.submit(envelop({type:'COTTAGE_REQUEST_APPROVE',actorId:'jonas',requestId:'other'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 f.submit(envelop({type:'COTTAGE_REQUEST_APPROVE',actorId:'jonas',requestId:'request-1'}));
 assert.throws(()=>p.cottageControl({type:'TOOL_DELIVER',expectedVersion:2,idempotencyKey:'cottage-control-tool-deliver-2'}),{code:'OPERATIONAL_COMMAND_INVALID'});
 p.cottageControl({type:'COTTAGE_RAIN',expectedVersion:2,idempotencyKey:'cottage-control-cottage-rain-2'});
 assert.equal(state.events.length,4);
});
test('visitor port limits contact, mandate, movement and meeting operations',()=>{
 const {world,state}=extendedFixture(),p=createVisitorPort(world),f=p.npc('jonas');
 world.constructionState=()=>({structures:{}});
 assert.equal(p.cottageControl,undefined);
 assert.throws(()=>f.submit(envelop({type:'EXTERNAL_VISIT_INVITE',actorId:'jonas',contactId:'aylin'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 f.submit(envelop({type:'EXTERNAL_VISIT_INVITE',actorId:'jonas',contactId:'emil'}));
 assert.throws(()=>f.submit(envelop({type:'FOUNDER_MANDATE_SET',actorId:'jonas',scope:'PROCUREMENT',expiresAt:70})),{code:'OPERATIONAL_COMMAND_INVALID'});
 f.submit(envelop({type:'FOUNDER_MANDATE_SET',actorId:'jonas',scope:'ADMISSION',expiresAt:70}));
 assert.throws(()=>f.submit(envelop({type:'MOVE_LOCAL',actorId:'jonas',x:1,y:2})),{code:'OPERATIONAL_COMMAND_INVALID'});
 state.visits=[{id:'visit-1',inviterId:'jonas',answer:'ACCEPTED',status:'WAITING'}];
 assert.throws(()=>f.submit(envelop({type:'MOVE_LOCAL',actorId:'jonas',x:1,y:2})),{code:'OPERATIONAL_COMMAND_INVALID'});
 f.submit(envelop({type:'MOVE_LOCAL',actorId:'jonas',x:VISITOR_MEETING_TILE.x,y:VISITOR_MEETING_TILE.y+1}));
 assert.throws(()=>p.npc('mia').submit(envelop({type:'EXTERNAL_VISIT_MEET',actorId:'mia',visitId:'fake'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 p.npc('mia').submit(envelop({type:'EXTERNAL_VISIT_MEET',actorId:'mia',visitId:'visit-1'}));
 assert.equal(state.events.length,4);
});

test('mutating a caller-owned policy after port creation cannot expand command permissions',()=>{
 const {world,state}=extendedFixture(),edited=structuredClone(policy),p=createCivicGreenPort(world,edited);
 edited.ports.civicGreen.actorCommands.push('COTTAGE_ORDER');
 assert.throws(()=>p.npc('mia').submit(envelop({type:'COTTAGE_ORDER',actorId:'mia',food:'bread'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.equal(state.events.length,0);
});

