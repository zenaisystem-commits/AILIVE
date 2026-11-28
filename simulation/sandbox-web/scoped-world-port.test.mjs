import test from 'node:test';
import assert from 'node:assert/strict';
import {createGovernancePort,assertScopedOperation,validateScopedAuthorityPolicy} from './scoped-world-port.mjs';
import {dispatchGovernance} from './governance-policy.mjs';
import {readFileSync} from 'node:fs';

const POLICY=JSON.parse(readFileSync(new URL('../../architecture/policies/scoped-authority.json',import.meta.url),'utf8'));
const election=()=>({openedAt:120,closesAt:150,electorate:['mia','jonas'],voted:[],status:'OPEN'});
function worldFixture(){
 const state={version:4,minute:123,election:election(),commands:[],votes:[],traits:{
  mia:{initiative:6,uncertaintyTolerance:5,persistence:8,curiosity:7,quietPreference:3},
  jonas:{initiative:5,uncertaintyTolerance:7,persistence:5,curiosity:6,quietPreference:6}}};
 const world={
  frame:()=>({worldVersion:state.version,simMinute:state.minute,residents:[
   {id:'mia',activity:'WAIT',localTile:{x:1,y:1},transit:null},
   {id:'jonas',activity:'WAIT',localTile:{x:2,y:2},transit:null}]}),
  governanceState:()=>({leaderId:'mia',election:state.election,nextElectionAt:120}),
  livelihoodState:()=>({completed:[]}),constructionState:()=>({previousProjects:[]}),
  npc:id=>({personality:()=>({traits:state.traits[id]}),submit:command=>{
   state.votes.push(command);return {ok:true};},secretMutation:()=>{throw Error('ILLEGAL')}}),
  governanceControl:command=>{state.commands.push(command);return {ok:true};},
  hiddenWorldMutation:()=>{throw Error('ILLEGAL')}
 };
 return {world,state};
}

test('a governance leaf receives detached reads and no raw WorldStore operations',()=>{
 const {world,state}=worldFixture(),port=createGovernancePort(world);
 assert.deepEqual(Object.keys(port).sort(),['frame','governanceState','livelihoodState','constructionState','npc','governanceControl'].sort());
 assert.equal(port.hiddenWorldMutation,undefined);
 assert.equal(port.constructionControl,undefined);
 assert.equal(port.npc('mia').secretMutation,undefined);
 assert.equal(Object.isFrozen(port),true);
 const snapshot=port.governanceState();snapshot.election.electorate.push('intruder');
 assert.deepEqual(state.election.electorate,['mia','jonas']);
 const actor=port.npc('mia'),personality=actor.personality();personality.traits.initiative=-99;
 assert.equal(state.traits.mia.initiative,6);
});

test('only a voter in the current election may submit a matching ballot action',()=>{
 const {world,state}=worldFixture(),port=createGovernancePort(world);
 const ballot={expectedVersion:4,idempotencyKey:'vote-unique',action:{type:'GOVERNANCE_VOTE',actorId:'mia',candidateId:'jonas'}};
 assert.equal(port.npc('mia').submit(ballot).ok,true);
 assert.equal(state.votes.length,1);
 const cast=patch=>port.npc('mia').submit({...ballot,action:{...ballot.action,...patch}});
 assert.throws(()=>cast({type:'CONSTRUCTION_START'}),{code:'SCOPE_OPERATION_DENIED'});
 assert.throws(()=>cast({actorId:'jonas'}),{code:'SCOPE_ACTOR_DENIED'});
 assert.throws(()=>cast({candidateId:'outsider'}),{code:'SCOPE_ACTOR_DENIED'});
 assert.throws(()=>port.npc('mia').submit({...ballot,action:{...ballot.action,hiddenFlag:true}}),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('mia').submit({...ballot,extra:true}),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.npc('outsider'),{code:'SCOPE_ACTOR_DENIED'});
 const old=port.npc('mia');state.election={...state.election,openedAt:180};
 assert.throws(()=>old.submit(ballot),{code:'SCOPE_JURISDICTION_DENIED'});
 assert.equal(state.votes.length,1);
});

test('a cached voting handle loses rights when the active electorate changes',()=>{
 const {world,state}=worldFixture(),port=createGovernancePort(world);
 const actor=port.npc('mia');
 const ballot={expectedVersion:4,idempotencyKey:'vote-revoked',
  action:{type:'GOVERNANCE_VOTE',actorId:'mia',candidateId:'jonas'}};
 state.election={...state.election,electorate:['jonas']};
 assert.throws(()=>actor.submit(ballot),{code:'SCOPE_ACTOR_DENIED'});
 assert.equal(state.votes.length,0);
 state.election={...state.election,electorate:['mia']};
 assert.throws(()=>actor.submit(ballot),{code:'SCOPE_ACTOR_DENIED'});
 assert.equal(state.votes.length,0);
});

test('only election lifecycle commands reach the canonical WorldStore',()=>{
 const {world,state}=worldFixture(),port=createGovernancePort(world);
 const request=type=>({expectedVersion:4,idempotencyKey:'control-unique',action:{type}});
 port.governanceControl(request('GOVERNANCE_OPEN_ELECTION'));
 port.governanceControl(request('GOVERNANCE_CLOSE_ELECTION'));
 assert.equal(state.commands.length,2);
 assert.throws(()=>port.governanceControl(request('CONSTRUCTION_FINISH')),{code:'SCOPE_OPERATION_DENIED'});
 assert.throws(()=>port.governanceControl({action:{type:'GOVERNANCE_OPEN_ELECTION'}}),{code:'SCOPE_COMMAND_INVALID'});
 assert.throws(()=>port.governanceControl({...request('GOVERNANCE_OPEN_ELECTION'),action:{type:'GOVERNANCE_OPEN_ELECTION',override:true}}),{code:'SCOPE_COMMAND_INVALID'});
 assert.equal(state.commands.length,2);
});

test('governance policy can complete a normal decision using ONLY its narrow port',()=>{
 const {world,state}=worldFixture();dispatchGovernance(createGovernancePort(world));
 assert.equal(state.votes.length,1);
 assert.equal(state.votes[0].action.type,'GOVERNANCE_VOTE');
 assert.equal(state.votes[0].action.actorId,'mia');
});

test('jurisdiction and product categories are strict, like police districts and merchant licenses',()=>{
 const grant={jurisdictionId:'district-west',categories:['TIRES'],operations:['SELL']};
 assert.equal(assertScopedOperation(grant,{jurisdictionId:'district-west',category:'TIRES',operation:'SELL'}),true);
 assert.throws(()=>assertScopedOperation(grant,{jurisdictionId:'district-east',category:'TIRES',operation:'SELL'}),{code:'SCOPE_JURISDICTION_DENIED'});
 assert.throws(()=>assertScopedOperation(grant,{jurisdictionId:'district-west',category:'DELICATESSEN',operation:'SELL'}),{code:'SCOPE_CATEGORY_DENIED'});
 assert.throws(()=>assertScopedOperation(grant,{jurisdictionId:'district-west',category:'TIRES',operation:'BUILD'}),{code:'SCOPE_OPERATION_DENIED'});
});

test('changed policy cannot silently expand governance permissions',()=>{
 const changed=structuredClone(POLICY);changed.ports.governance.actorCommands.push('CONSTRUCTION_FINISH');
 assert.throws(()=>validateScopedAuthorityPolicy(changed),{code:'SCOPE_POLICY_INVALID'});
 changed.ports.governance.actorCommands.pop();changed.ports.governance.jurisdictionId='all-districts';
 assert.throws(()=>createGovernancePort(worldFixture().world,changed),{code:'SCOPE_POLICY_INVALID'});
});
