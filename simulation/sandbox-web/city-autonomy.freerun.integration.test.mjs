/**
 * Full offline settlement-to-city acceptance test. Only opening the terrain
 * and recording its survey are fixtures; no test actor proposes, votes,
 * procures, volunteers, travels or builds. Every action afterwards is driven
 * by the regular simulation dispatcher and the canonical WorldStore journal.
 * Deliberately separate from the quick suite because it advances >600 minutes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {parseConstructionProposal} from '../dist/core/domain-construction.js';
import {projectCityRealization} from './city-realization.mjs';

const checkpointKey=Buffer.alloc(48,0x7f); // isolated test fixture, never a user secret

test('offline residents independently propose, approve, source and build on a surveyed city parcel, then resume',
 {timeout:300_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-autonomous-city-v5-'));
 const options={databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',autoTickMs:0,
  autoDevelopment:true,checkpointKey};
 let app=null;
 try{
  app=createSandboxServer(options);
  // This is the sole human planning fixture. The district remains unbuilt.
  const terrain=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  app.commitCityTerrain(terrain);
  app.registerCityTerrainSurvey(terrain);
  const districtId=terrain.plan.id;
  assert.equal(app.world.constructionState(),null);
  const firstMinute=app.world.frame().simMinute;
  const initialBalance=app.world.householdState().balanceCents;
  let reachedQuote=false,reachedUnanimity=false,reachedDelivery=false,reachedWork=false;
  let completed=null;
  for(let elapsed=1;elapsed<=780;elapsed++){
   app.advance(1);
   const world=app.world,consent=world.communityConsentState();
   const replies=Object.values(consent?.supplierResponses??{});
   if(replies.some(reply=>reply.outcome==='QUOTED'))reachedQuote=true;
   const cityProposals=Object.values(consent?.proposals??{}).filter(proposal=>
    parseConstructionProposal(proposal)?.districtId===districtId);
   if(cityProposals.some(p=>p.status==='APPROVED'&&Object.values(p.votes).filter(v=>v==='YES').length===6))
    reachedUnanimity=true;
   const project=world.constructionState()?.project;
   if(project?.status==='MATERIALS_READY'||project?.status==='ASSIGNED'||project?.status==='WORKING'||project?.status==='PAUSED'||project?.status==='COMPLETED')reachedDelivery=true;
   if(project?.workMinutes>0)reachedWork=true;
   if(project?.status==='COMPLETED'){
    completed={elapsed,project,cityProposals};
    break;
   }
  }
  assert.ok(completed,`no fully autonomous building by minute ${app.world.frame().simMinute}`);
  assert.ok(completed.elapsed>180,'construction requires real time, not instantaneous event creation');
  assert.ok(reachedQuote&&reachedUnanimity&&reachedDelivery&&reachedWork,
   'proven supplier offer, independent ballots, delivery and physical work are all required');
  const {project,cityProposals}=completed;
  const approved=cityProposals.find(p=>p.id===project.proposalId);
  assert.ok(approved,'finished project must originate in a journaled citizen proposal');
  assert.equal(approved.status,'APPROVED');
  assert.ok(app.world.frame().residents.some(p=>p.id===approved.proposerId));
  assert.ok(app.world.frame().residents.some(p=>p.id===project.workerId));
  assert.equal(project.districtId,districtId);
  assert.equal(project.workMinutes,180);
  assert.ok(project.deliveredAt<project.completedAt);
  const district=app.world.citySurveyState().districts[districtId];
  const lot=district.parcels.find(p=>p.id===project.parcelId&&p.type==='building');
  assert.ok(lot);
  const built=Object.values(app.world.constructionState().structures).find(s=>s.parcelId===project.parcelId&&s.blueprintId===project.blueprintId);
  assert.ok(built,'the canonical world must contain a completed structure');
  assert.equal(project.site.x,built.footprint.x);
  assert.equal(project.site.y,built.footprint.y);
  const view=projectCityRealization(app.world);
  assert.equal(view.districts[districtId].parcels[project.parcelId].status,'BUILT');
  assert.ok(view.built>=1);
  assert.ok(app.world.householdState().balanceCents<initialBalance,'construction must not be free');
  const before={snapshot:app.world.snapshot(),realization:view};
  const result=await app.stop();app=null;
  assert.ok(result.checkpoint,'world must be checkpoint-verified before reopening');
  app=createSandboxServer({...options,fastResume:true});
  assert.deepEqual(app.world.snapshot(),before.snapshot,'cold resume must preserve complete world state');
  assert.deepEqual(projectCityRealization(app.world),before.realization,'city realization must be journal-derived after restart');
  console.log(JSON.stringify({districtId,minutes:completed.elapsed,from:firstMinute,
   to:app.world.frame().simMinute,proposerId:approved.proposerId,workerId:project.workerId,
   workMinutes:project.workMinutes,worldVersion:app.world.frame().worldVersion}));
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});
