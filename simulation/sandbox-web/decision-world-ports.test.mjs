import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSettlementPort,createProcurementPort,validateDecisionPortPolicy} from './decision-world-ports.mjs';
import {dispatchHouseholdProcurement} from './household-procurement-policy.mjs';

const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/decision-port-scopes.json',import.meta.url),'utf8'));
const envelope=action=>({expectedVersion:2,idempotencyKey:'test-decision-port-1',action});
const stateTraits=world=>world.npc('mia').personality().traits;
function fixture(){
 const state={version:2,commands:[],controls:[],traits:{initiative:8,curiosity:7}};
 const residents=[{id:'mia',localTile:{x:1,y:1},transit:null,activity:'WAIT'},
  {id:'jonas',localTile:{x:2,y:1},transit:null,activity:'WAIT'}];
 const world={
  frame:()=>({worldVersion:state.version,simMinute:30,residents}),
  npc:id=>({personality:()=>({traits:state.traits}),submit:command=>{
   state.commands.push({id,command});return {ok:true};},secret:()=>{throw Error('NO');}}),
  householdControl:command=>{state.controls.push(command);return {ok:true};},
  householdState:()=>({marketAvailable:{bread:24,apple:24},marketReserved:{bread:0,apple:0},
   balanceCents:99999,history:[],marketProduction:{lastCycle:1},pricesCents:{bread:200}}),
  lifeState:()=>({fridge:{stock:{bread:0,apple:0}},supply:{remaining:{bread:0,apple:0},task:null},
   residents:{mia:{inventory:{bread:0,apple:0}},jonas:{inventory:{bread:0,apple:0}}}}),
  communityConsentState:()=>({proposals:{'trade-building':{summary:'Haendlerkontakt|v1|building|1'},
   'trade-food':{summary:'Haendlerkontakt|v1|food|1'},
   'housing-1':{housingProspectId:'visitor-1',status:'PENDING'}}}),
  governanceState:()=>({leaderId:'mia',style:'BUILD'}),
  careState:()=>({session:null}),waterState:()=>({task:null}),
  localMarketState:()=>null,cottageState:()=>null,
  needsCottage:(id)=>id==='visitor-1',
  assessHousingPosition:(proposalId,personId)=>({proposalId,personId,preference:'BUILD'}),
  marketWorkerOnDuty:(id)=>id==='mia',
  hiddenWorldMutation:()=>{throw Error('NOT ALLOWED')}
 };
 return {world,state};
}

test('two branches receive detached, frozen, non-overlapping capabilities',()=>{
 const {world}=fixture();const settle=createSettlementPort(world),buy=createProcurementPort(world);
 assert.ok(Object.isFrozen(settle)&&Object.isFrozen(buy));
 assert.equal(settle.householdControl,undefined);
 assert.equal(settle.hiddenWorldMutation,undefined);
 assert.equal(buy.communityConsentState,undefined);
 assert.equal(buy.personality,undefined);
 assert.deepEqual(buy.npc('mia').personality().traits,stateTraits(world));
 assert.equal(buy.npc('mia').secret,undefined);
 assert.equal(settle.npc('mia').secret,undefined);
 const detached=buy.frame();detached.residents[0].id='forged';
 assert.equal(world.frame().residents[0].id,'mia');
});

test('procurement dispatcher can order only stocked food via its bounded port',()=>{
 const {world,state}=fixture();
 dispatchHouseholdProcurement(createProcurementPort(world));
 assert.equal(state.commands.length,1);
 assert.equal(state.commands[0].command.action.type,'HOUSEHOLD_ORDER');
 assert.equal(state.commands[0].command.action.food,'apple'); // equal stock: alphabetical
 assert.ok(state.commands[0].command.action.quantity<=12);
 assert.equal(state.controls.length,0);
});

test('household port rejects illicit categories, spoofed identities and malformed commands',()=>{
 const {world,state}=fixture();const port=createProcurementPort(world);
 const action={type:'HOUSEHOLD_ORDER',actorId:'mia',food:'bread',quantity:12};
 assert.equal(port.npc('mia').submit(envelope(action)).ok,true);
 assert.throws(()=>port.npc('mia').submit(envelope({...action,food:'caviar'})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({...action,quantity:100})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({...action,actorId:'jonas'})),{code:'SCOPE_ACTOR_DENIED'});
 assert.throws(()=>port.npc('mia').submit(envelope({...action,secret:true})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({...action,type:'CONSTRUCTION_VOLUNTEER'})),{code:'SCOPE_OPERATION_DENIED'});
 assert.throws(()=>port.npc('outsider'),{code:'SCOPE_ACTOR_DENIED'});
 assert.equal(state.commands.length,1);
});

test('procurement control allows only four exactly-shaped canonical commands',()=>{
 const {world,state}=fixture(),port=createProcurementPort(world);
 for(const type of ['HOUSEHOLD_ARCHIVE','HOUSEHOLD_MARKET_SUPPLY','HOUSEHOLD_DELAY_DELIVERY','HOUSEHOLD_DELIVER'])
  port.householdControl(envelope({type}));
 assert.equal(state.controls.length,4);
 assert.throws(()=>port.householdControl(envelope({type:'CONSTRUCTION_FINISH'})),{code:'SCOPE_OPERATION_DENIED'});
 assert.throws(()=>port.householdControl(envelope({type:'HOUSEHOLD_DELIVER',override:true})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.householdControl({...envelope({type:'HOUSEHOLD_DELIVER'}),admin:true}),{code:'SCOPE_COMMAND_INVALID'});
 assert.equal(state.controls.length,4);
});

test('settlement port rejects arbitrary proposals, external categories, and cross-branch authority',()=>{
 const {world,state}=fixture(),port=createSettlementPort(world);
 const good={type:'COMMUNITY_PROPOSE',actorId:'mia',proposalId:'trade-building',
  areaId:'courtyard-commons',summary:'Haendlerkontakt|v1|building|1'};
 port.npc('mia').submit(envelope(good));
 assert.throws(()=>port.npc('mia').submit(envelope({...good,summary:'Haendlerkontakt|v1|food|1'})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({...good,summary:'Buy everything',extra:true})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({...good,type:'HOUSEHOLD_ORDER'})),{code:'SCOPE_OPERATION_DENIED'});
 assert.throws(()=>port.npc('mia').submit(envelope({...good,actorId:'jonas'})),{code:'SCOPE_ACTOR_DENIED'});
 assert.throws(()=>port.npc('mia').submit(envelope({type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'mia',proposalId:'unrecognized'})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({type:'COMMUNITY_VOTE',actorId:'mia',proposalId:'trade-food',vote:'YES'})),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit(envelope({type:'COMMUNITY_POSITION',actorId:'mia',proposalId:'trade-building'})),{code:'SCOPE_COMMAND_INVALID'});
 port.npc('mia').submit(envelope({type:'COMMUNITY_VOTE',actorId:'mia',proposalId:'housing-1',vote:'YES'}));
 port.npc('mia').submit(envelope({type:'COMMUNITY_POSITION',actorId:'mia',proposalId:'housing-1'}));
 port.npc('mia').submit(envelope({type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'mia',proposalId:'trade-building'}));
 assert.equal(state.commands.length,4);
});

test('runtime policy cannot grant new reads, commands or jurisdictions',()=>{
 const {world}=fixture(),expanded=structuredClone(policy);
 expanded.ports.settlement.actorCommands.push('CONSTRUCTION_START');
 assert.throws(()=>validateDecisionPortPolicy(expanded),{code:'SCOPE_POLICY_INVALID'});
 expanded.ports.settlement.actorCommands.pop();expanded.ports.procurement.readMethods.push('constructionState');
 assert.throws(()=>createProcurementPort(world,expanded),{code:'SCOPE_POLICY_INVALID'});
 expanded.ports.procurement.readMethods.pop();expanded.ports.settlement.jurisdictionId='all-districts';
 assert.throws(()=>createSettlementPort(world,expanded),{code:'SCOPE_POLICY_INVALID'});
 expanded.ports.settlement.jurisdictionId=policy.ports.settlement.jurisdictionId;
 expanded.ports.rogue={jurisdictionId:'all'};
 assert.throws(()=>createProcurementPort(world,expanded),{code:'SCOPE_POLICY_INVALID'});
});


test('read-only decision ports reject arguments outside their explicit query contracts',()=>{
 const {world}=fixture();
 const settle=createSettlementPort(world),buy=createProcurementPort(world);
 assert.deepEqual(buy.frame().residents.map(r=>r.id),['mia','jonas']);
 assert.equal(settle.marketWorkerOnDuty('mia'),true);
 assert.equal(settle.needsCottage('visitor-1'),true);
 assert.deepEqual(settle.assessHousingPosition('housing-1','mia'),
  {proposalId:'housing-1',personId:'mia',preference:'BUILD'});
 for(const [port,method,args] of [
  [buy,'frame',['unexpected']], [buy,'householdState',[{query:'all'}]],
  [settle,'frame',['hidden']], [settle,'marketWorkerOnDuty',[]],
  [settle,'marketWorkerOnDuty',['mia','jonas']],
  [settle,'marketWorkerOnDuty',[{id:'mia'}]],
  [settle,'needsCottage',['visitor-1','extra']],
  [settle,'needsCottage',['../visitor']],
  [settle,'assessHousingPosition',['housing-1']],
  [settle,'assessHousingPosition',['housing-1','mia',{override:true}]]
 ]) assert.throws(()=>port[method](...args),{code:'SCOPE_READ_DENIED'});
 assert.equal(buy.communityConsentState,undefined);
});
