import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import test from 'node:test';
import {createSandboxServer} from './server.mjs';
import {prioritizeConstruction} from './governance-policy.mjs';
import {prepareGovernanceAction,applyGovernanceEvent,validateGovernance} from '../dist/core/domain-governance.js';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {WATER_CATCHMENT_SUMMARY} from '../dist/core/domain-water.js';
import {MARKET_BLUEPRINT_ID,WORKSHOP_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {makeHouseSeed} from './house-fixture.mjs';

test('P07 founding draw changes the leader and priorities, and a restart preserves the mandate',async()=>{
 const folder=mkdtempSync(join(tmpdir(),'alw-governance-test-'));
 const options={databaseFile:join(folder,'world.sqlite'),layoutRevision:'P07',enableGovernance:true,port:0};
 let app=createSandboxServer({...options,foundingDraw:0});
 const other=createSandboxServer({layoutRevision:'P07',enableGovernance:true,foundingDraw:1});
 try{
  const w=app.world,founding=w.governanceState(),second=other.world.governanceState();
  assert.notEqual(founding.leaderId,second.leaderId);
  const needs=[{blueprintId:WORKSHOP_BLUEPRINT_ID,score:45},{blueprintId:MARKET_BLUEPRINT_ID,score:45}];
  assert.equal(prioritizeConstruction(needs,founding.style)[0].blueprintId,MARKET_BLUEPRINT_ID);
  assert.equal(prioritizeConstruction(needs,second.style)[0].blueprintId,WORKSHOP_BLUEPRINT_ID);
  const {leaderId}=founding;
  const neighbor=second.leaderId;
  let requests=0;
  const submit=(actorId,type,fields)=>w.npc(actorId).submit({expectedVersion:w.frame().worldVersion,
   idempotencyKey:`government-test-${++requests}`,action:{type,actorId,...fields}});
  const proposal={proposalId:'water-catchment-test',areaId:'courtyard-commons',summary:WATER_CATCHMENT_SUMMARY};
  assert.throws(()=>submit(neighbor,'COMMUNITY_PROPOSE',proposal),{code:'GOVERNANCE_LEADER_REQUIRED'});
  submit(leaderId,'COMMUNITY_PROPOSE',proposal);
  assert.throws(()=>submit(neighbor,'COMMUNITY_VOTE',{proposalId:proposal.proposalId,vote:'YES'}),{code:'COMMUNITY_NOT_ELIGIBLE'});
  submit(leaderId,'COMMUNITY_VOTE',{proposalId:proposal.proposalId,vote:'YES'});
  assert.equal(w.communityConsentState().proposals[proposal.proposalId].status,'APPROVED');
  submit(neighbor,'COMMUNITY_PROPOSE',{...proposal,proposalId:'ordinary-proposal',summary:'Gemeinsamer Abend im Hof'});
  assert.equal(w.communityConsentState().proposals['ordinary-proposal'].electorate.length,6);
  await app.stop();
  app=createSandboxServer({...options,foundingDraw:5});
  assert.deepEqual(app.world.governanceState(),founding);
  assert.equal(app.world.communityConsentState().proposals[proposal.proposalId].proposerId,leaderId);
  const port=await app.start();
  const state=await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();
  assert.deepEqual(state.world.governance,founding);
 }finally{
  await other.stop();
  await app.stop();
  rmSync(folder,{recursive:true,force:true});
 }
});

test('a majority turnout can transfer authority and an election without quorum leaves the mandate intact',()=>{
 const state=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 // Clock and household setup are fixed here to exercise the election boundaries in isolation.
 state.household={};
 const apply=(type,actorId='world',fields={})=>{
  const event=prepareGovernanceAction(state,{type,actorId,...fields});
  applyGovernanceEvent(state,event.type,event.actorId,event.payload);
  validateGovernance(state);
 };
 apply('GOVERNANCE_FOUND','world',{draw:0});
 assert.throws(()=>apply('GOVERNANCE_OPEN_ELECTION'),{code:'GOVERNANCE_ELECTION_NOT_DUE'});
 state.simMinute=state.governance.nextElectionAt;
 apply('GOVERNANCE_OPEN_ELECTION');
 const {electorate}=state.governance.election;
 for(const actor of electorate.slice(0,4))apply('GOVERNANCE_VOTE',actor,{candidateId:'lea'});
 assert.throws(()=>apply('GOVERNANCE_VOTE',electorate[0],{candidateId:'mia'}),{code:'GOVERNANCE_VOTE_DENIED'});
 assert.throws(()=>apply('GOVERNANCE_CLOSE_ELECTION'),{code:'GOVERNANCE_ELECTION_STILL_OPEN'});
 state.simMinute=state.governance.election.closesAt;
 apply('GOVERNANCE_CLOSE_ELECTION');
 assert.equal(state.governance.leaderId,'lea');
 assert.equal(state.governance.mandate,'ELECTED');
 state.simMinute=state.governance.nextElectionAt;
 apply('GOVERNANCE_OPEN_ELECTION');
 state.simMinute=state.governance.election.closesAt;
 apply('GOVERNANCE_CLOSE_ELECTION');
 assert.equal(state.governance.lastResult.winnerId,null);
 assert.equal(state.governance.leaderId,'lea');
});
