/** The simulation, not a scripted test client, must choose the CITY building proposal. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';
import {parseConstructionProposal} from '../dist/core/domain-construction.js';
import {constructionNeeds} from './settlement-needs.mjs';

const actorAction=(world,actor,action,key)=>world.npc(actor).submit({idempotencyKey:key,
 expectedVersion:world.frame().worldVersion,action:{...action,actorId:actor}});

test('verified communal need leads to a resident-originated city-lot building idea without a scripted build proposal', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-city-auto-v4-'));let app=null;
 const base={databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',autoTickMs:0,token:'city-autonomous-idea-v4-0001'};
 try{
  app=createSandboxServer({...base,autoDevelopment:false});
  const terrain=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  app.commitCityTerrain(terrain);app.registerCityTerrainSurvey(terrain);
  const w=app.world;
  assert.ok(constructionNeeds(w.propertyState(),w.livelihoodState(),w.constructionState(),w.frame().simMinute,w.lifeState())
    .some(n=>n.blueprintId==='yard-tool-shed-v1'),'there must be an observed need, not a preprogrammed instruction');
  let quoted=null;
  for(let attempt=1;attempt<=5&&!quoted;attempt++){
   const data={actorId:'lea',category:'building',attempt,expectedVersion:w.frame().worldVersion,
    idempotencyKey:`trade-propose-city-auto-${attempt}-12345`};
   const request=describeTradeInvitation(data,w);
   actorAction(w,'lea',request.action,`city-auto-invite-${attempt}-12345`);
   for(const resident of w.frame().residents)
    actorAction(w,resident.id,{type:'COMMUNITY_VOTE',proposalId:request.proposalId,vote:'YES'},`city-auto-invite-vote-${attempt}-${resident.id}`);
   actorAction(w,'lea',{type:'COMMUNITY_SEARCH_SUPPLIER',proposalId:request.proposalId},`city-auto-search-${attempt}-12345`);
   app.advance(45);
   if(w.communityConsentState().supplierResponses[request.proposalId]?.outcome==='QUOTED')quoted=request.proposalId;
  }
  assert.ok(quoted,'supplier independently confirmed sufficient material');
  assert.equal(Object.values(w.communityConsentState().proposals).some(p=>parseConstructionProposal(p)),false);
  const before=w.frame().worldVersion;
  await app.stop();app=null;
  app=createSandboxServer({...base,autoDevelopment:true});
  let proposal=null;
  for(let minute=0;minute<90;minute++){
   app.advance(1);
   proposal=Object.values(app.world.communityConsentState().proposals).find(p=>parseConstructionProposal(p)?.districtId);
   if(proposal)break;
  }
  assert.ok(proposal,'no observed-need-driven city proposal emerged under the autonomous rules');
  const parsed=parseConstructionProposal(proposal);
  assert.equal(parsed.districtId,terrain.plan.id);
  assert.ok(terrain.plan.parcels.some(x=>x.id===parsed.parcelId&&x.type==='building'));
  assert.equal(proposal.status,'PENDING','a resident cannot construct a building by proposing it');
  assert.equal(Object.keys(proposal.votes).length,0);
  assert.ok(app.world.frame().residents.some(p=>p.id===proposal.proposerId));
  assert.ok(app.world.frame().worldVersion>before);
  assert.equal(app.world.constructionState(),null,'NPC proposal did not invent a building or materials');
  assert.ok(app.world.verify().stateHash);
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});
