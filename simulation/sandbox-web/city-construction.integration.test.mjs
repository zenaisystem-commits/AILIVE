import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {availableConstructionParcels,listConstructionChoices,projectConstruction} from './construction-policy.mjs';
import {YARD_SHED_BLUEPRINT_V1} from '../dist/core/construction-catalog.js';
import {parseConstructionProposal} from '../dist/core/domain-construction.js';

const TOKEN='city-physical-construction-token-v4';
const delay=() =>{};

test('surveyed town lot: voluntary proposal, unanimous consent, sourced planks, real work, published building and strict restart', {timeout:600000}, async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-city-build-v4-')),databaseFile=join(dir,'world.sqlite');
 const options={databaseFile,port:0,token:TOKEN,layoutRevision:'P07',autoTickMs:0,autoDevelopment:false};
 let app=null,port=0,seq=0;
 const api=async(path,data)=>{
  const response=await fetch(`http://127.0.0.1:${port}${path}`,{headers:{authorization:`Bearer ${TOKEN}`,'content-type':'application/json',connection:'close'},
   ...(data?{method:'POST',body:JSON.stringify({...data,expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:`${path.includes('traders')?'trade': 'construction'}-${path.split('/').at(-1)}-townv4-${++seq}`})}:{})});
  return {status:response.status,body:await response.json()};
 };
 const post=async(path,data)=>{const result=await api(path,data);assert.equal(result.status,200,JSON.stringify(result.body));return result.body;};
 const voteAll=async(kind,proposalId)=>{
  for(const actor of app.world.frame().residents)await post(`/api/settlement/${kind}/vote`,{actorId:actor.id,proposalId,vote:'YES'});
 };
 try{
  app=createSandboxServer(options);port=await app.start();
  const proposed=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  app.commitCityTerrain(proposed);app.registerCityTerrainSurvey(proposed);
  const before=app.world.constructionState();
  const city=availableConstructionParcels(null,before,YARD_SHED_BLUEPRINT_V1,app.world).filter(p=>p.districtId);
  assert.ok(city.length>=2);
  const lot=city[0];
  assert.equal(lot.parcelId,proposed.plan.parcels.find(p=>p.id===lot.parcelId).id);
  assert.equal(app.world.citySurveyState().districts[lot.districtId].landRights,'UNASSIGNED');
  assert.equal(app.world.constructionState(),before,'survey must not create a construction project');
  let quoteId=null;
  for(let attempt=1;attempt<=5&&!quoteId;attempt++){
   const invite=await post('/api/settlement/traders/propose',{actorId:'lea',category:'building',attempt});
   await voteAll('traders',invite.proposalId);
   const s=app.world.frame();
   app.world.npc('lea').submit({idempotencyKey:`trade-search-v4-${attempt}-valid`,expectedVersion:s.worldVersion,
    action:{type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'lea',proposalId:invite.proposalId}});
   app.advance(45);
   if(app.world.communityConsentState().supplierResponses[invite.proposalId]?.outcome==='QUOTED')quoteId=invite.proposalId;
  }
  assert.ok(quoteId,'no verified quote after five independent supplier searches');
  assert.equal((await api('/api/settlement/construction/propose',{actorId:'lea',supplierProposalId:quoteId,
   blueprintId:YARD_SHED_BLUEPRINT_V1.id,parcelId:'forged-lot'})).body.error,'INVALID_CONSTRUCTION_PARCEL_OR_BLUEPRINT');
  const result=await post('/api/settlement/construction/propose',{actorId:'lea',supplierProposalId:quoteId,
   blueprintId:YARD_SHED_BLUEPRINT_V1.id,districtId:lot.districtId,parcelId:lot.parcelId});
  const record=app.world.communityConsentState().proposals[result.proposalId],parsed=parseConstructionProposal(record);
  assert.equal(record.status,'PENDING');assert.equal(parsed.districtId,lot.districtId);
  assert.equal(parsed.parcelId,lot.parcelId);
  assert.equal(app.world.constructionState(),before,'proposal must not build anything');
  assert.throws(()=>app.world.constructionControl({idempotencyKey:'premature-city-v4-build',expectedVersion:app.world.frame().worldVersion,
   action:{type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId:result.proposalId}}),/Invalid trusted construction action/);
  await voteAll('construction',result.proposalId);
  assert.equal(app.world.communityConsentState().proposals[result.proposalId].status,'APPROVED');
  app.advance(2);
  let project=app.world.constructionState().project;
  assert.equal(project.status,'ORDERED');assert.equal(project.parcelId,lot.parcelId);
  assert.equal(project.districtId,lot.districtId);
  assert.deepEqual(project.site,lot.site);
  assert.equal(app.world.householdState().projectReservedCents,project.costCents);
  assert.deepEqual(Object.keys(app.world.constructionState().structures),[]);
  app.advance(project.deliverAt-app.world.frame().simMinute);
  project=app.world.constructionState().project;
  assert.equal(project.status,'MATERIALS_READY');
  assert.equal(app.world.constructionState().materialStock.planks,project.materials.planks);
  const receipt=app.world.verify();assert.ok(receipt.stateHash);
  await app.stop();app=null;
  app=createSandboxServer(options);port=await app.start();
  assert.equal(app.world.constructionState().project.status,'MATERIALS_READY');
  assert.deepEqual(app.world.constructionState().project.site,lot.site);
  let workers=0,elapsed=0;
  console.error('CITY-BUILD: material ready at minute',app.world.frame().simMinute);
  for(;elapsed<1200;elapsed++){
   if(elapsed%100===0)console.error('CITY-BUILD progress',elapsed,app.world.constructionState().project?.status,app.world.constructionState().project?.workMinutes,app.world.frame().simMinute);
   project=app.world.constructionState().project;
   if(project.status==='COMPLETED')break;
   if(['MATERIALS_READY','PAUSED'].includes(project.status)&&!project.workerId){
    const choices=listConstructionChoices(app.world,null).filter(x=>x.kind==='CONSTRUCTION_VOLUNTEER');
    // Live site choice validates route and actor capacity when requested through HTTP.
    const available=(await api('/api/cognition/choices')).body.choices.filter(x=>x.kind==='CONSTRUCTION_VOLUNTEER'&&x.projectId===project.id);
    if(available.length){
     const result=await api('/api/settlement/construction/volunteer',{actorId:available[0].personId,projectId:project.id});
     if(result.status===200)workers++;
    }
   }
   app.advance(1);
  }
  project=app.world.constructionState().project;
  assert.equal(project.status,'COMPLETED',`not complete after ${elapsed}m; ${JSON.stringify(project)}`);
  assert.ok(workers>0,'no actual worker volunteered');
  assert.equal(project.workMinutes,YARD_SHED_BLUEPRINT_V1.workMinutes);
  assert.ok(project.completedAt>project.deliveredAt);
  assert.equal(app.world.constructionState().materialStock.planks,0);
  const buildings=Object.values(app.world.constructionState().structures);
  assert.equal(buildings.length,1);
  assert.deepEqual(buildings[0].footprint,{x:lot.site.x,y:lot.site.y,w:lot.site.w,h:lot.site.h});
  const rendered=(await api('/api/state')).body.world.localLayout;
  assert.equal(rendered.structures.length,1,'world structure must be visible in the renderer model');
  const cityRead=(await api('/api/city/surveys')).body;
  assert.equal(cityRead.ledger.districts[lot.districtId].buildings,'NOT_BUILT','survey-time ledger is immutable');
  assert.equal(cityRead.realization.built,1,'live projection must no longer claim this lot is unbuilt');
  assert.equal(cityRead.realization.districts[lot.districtId].parcels[lot.parcelId].status,'BUILT');
  assert.ok(rendered.obstacles.some(t=>t.x===lot.site.x&&t.y===lot.site.y),'built geometry is collidable');
  const snapshot=app.world.snapshot(),check=app.world.verify();assert.ok(check.stateHash);
  await app.stop();app=null;
  app=createSandboxServer(options);port=await app.start();
  assert.deepEqual(app.world.snapshot(),snapshot);
  assert.deepEqual(app.world.verify(),check);
  assert.equal(projectConstruction(app.world).project.districtId,lot.districtId);
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});
