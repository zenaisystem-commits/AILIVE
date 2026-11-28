import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {houseLayout} from './layout-registry.mjs';
import {listConstructionChoices} from './construction-policy.mjs';
import {buildingWorkstations,buildingProductionStations,WORKSHOP_BLUEPRINT_ID,YARD_SHED_BLUEPRINT_V1} from '../dist/core/construction-catalog.js';
import {quoteUnitsUsed} from '../dist/core/domain-construction.js';
import {projectWorkCapabilities} from './work-capabilities.mjs';
import {applyLivelihoodEvent,prepareLivelihoodAction} from '../dist/core/domain-livelihood.js';

const token='alw-settlement-growth-integration';
const layout=houseLayout('P07').HOUSE_LAYOUT;

test('the community can build a workshop first, then start a different parcel with conserved accounts', {timeout:900000}, async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-growth-')),databaseFile=join(root,'world.sqlite');
 let app,port,sequence=0;
 const call=async(path,action,fields)=>{
  const body=fields&&{...fields,expectedVersion:app.world.frame().worldVersion,idempotencyKey:`${action}-growth-${++sequence}`};
  const response=await fetch(`http://127.0.0.1:${port}${path}`,{
   headers:{Authorization:`Bearer ${token}`,Connection:'close','Content-Type':'application/json'},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})
  });
  return {status:response.status,data:await response.json()};
 };
 const post=async(path,action,fields)=>{
  const result=await call(path,action,fields);
  assert.equal(result.status,200,JSON.stringify(result.data));
  return result.data;
 };
 const approve=async(section,action,proposalId)=>{
  for(const resident of app.world.frame().residents)
   await post(`/api/settlement/${section}/vote`,action,{actorId:resident.id,proposalId,vote:'YES'});
 };
 let supplierAttempt=0;
 async function obtainQuote(){
  for(let tries=0;tries<5;tries++){
   const {proposalId}=await post('/api/settlement/traders/propose','trade-propose',
    {actorId:'lea',category:'building',attempt:++supplierAttempt});
   await approve('traders','trade-vote',proposalId);
   app.world.npc('lea').submit({expectedVersion:app.world.frame().worldVersion,idempotencyKey:`trade-search-growth-${supplierAttempt}`,
    action:{actorId:'lea',type:'COMMUNITY_SEARCH_SUPPLIER',proposalId}});
   app.advance(45);
   if(app.world.communityConsentState().supplierResponses[proposalId]?.outcome==='QUOTED')return proposalId;
  }
  assert.fail('Five valid supplier searches did not produce a quote');
 }
 try{
  app=createSandboxServer({databaseFile,port:0,token,layoutRevision:'P07'});
  port=await app.start();
  const firstQuote=await obtainQuote();
  const propose=(supplierProposalId,blueprintId,parcelId)=>({actorId:'lea',supplierProposalId,blueprintId,parcelId});
  const invalid=await call('/api/settlement/construction/propose','construction-propose',
   propose(firstQuote,WORKSHOP_BLUEPRINT_ID,'unbekannt'));
  assert.equal(invalid.data.error,'INVALID_CONSTRUCTION_PARCEL_OR_BLUEPRINT');
  const first=await post('/api/settlement/construction/propose','construction-propose',
   propose(firstQuote,WORKSHOP_BLUEPRINT_ID,'osthof'));
  assert.equal(first.construction.structures.length,0);
  await approve('construction','construction-vote',first.proposalId);
  app.advance(2);
  let project=app.world.constructionState().project;
  assert.equal(project.status,'ORDERED');
  assert.equal(project.materials.planks,16);
  app.advance(project.deliverAt-app.world.frame().simMinute);
  for(let elapsed=0;elapsed<1680;elapsed++){
   project=app.world.constructionState().project;
   if(project.status==='COMPLETED')break;
   if(['MATERIALS_READY','PAUSED'].includes(project.status)){
    const volunteer=listConstructionChoices(app.world,layout).filter(c=>c.kind==='CONSTRUCTION_VOLUNTEER').sort((a,b)=>a.steps-b.steps)[0];
    if(volunteer)await post('/api/settlement/construction/volunteer','construction-volunteer',
     {actorId:volunteer.personId,projectId:project.id});
   }
   app.advance(1);
  }
  const finished=app.world.constructionState(),workshop=finished.structures['werkstatt-osthof'];
  assert.equal(finished.project.status,'COMPLETED',JSON.stringify(finished.project));
  assert.equal(finished.project.workMinutes,210);
  assert.equal(finished.materialStock.planks,0);
  assert.equal(quoteUnitsUsed(finished,firstQuote),16);
  const state=(await call('/api/settlement/construction')).data.construction;
  assert.deepEqual(state.structures[0].services.map(s=>s.kind),['SHARED_STORAGE','PAID_WORK']);
  assert.ok(state.roles.some(role=>role.kind==='BUILDER'&&role.minutes>=60));
  assert.ok(app.world.propertyState().storages[workshop.storage.id]);
  const productionSite=buildingProductionStations([workshop])[0];
  assert.deepEqual(productionSite.recipeIds,['assembly:candle-set']);
  const workshopOffers=projectWorkCapabilities(app.world).offers.filter(o=>o.source==='workshop');
  assert.equal(workshopOffers.length,1);
  assert.equal(workshopOffers[0].status,'WAITING','no free production without delivered ingredients');

  const insufficient=await call('/api/settlement/construction/propose','construction-propose',
   propose(firstQuote,YARD_SHED_BLUEPRINT_V1.id,'westplatz'));
  assert.equal(insufficient.data.error,'CONSTRUCTION_SUPPLIER_QUOTE_REQUIRED');
  const freshQuote=await obtainQuote();
  const overlap=await call('/api/settlement/construction/propose','construction-propose',
   propose(freshQuote,YARD_SHED_BLUEPRINT_V1.id,'osthof'));
  assert.equal(overlap.data.error,'CONSTRUCTION_SITE_COLLISION');
  const second=await post('/api/settlement/construction/propose','construction-propose',
   propose(freshQuote,YARD_SHED_BLUEPRINT_V1.id,'westplatz'));
  await approve('construction','construction-vote',second.proposalId);
  app.advance(2);
  const growth=app.world.constructionState(),money=app.world.householdState();
  assert.deepEqual(growth.previousProjects[finished.project.id],finished.project);
  assert.equal(growth.project.status,'ORDERED');
  assert.deepEqual(growth.structures,finished.structures);
  assert.equal(money.projectSpentCents,19200);
  assert.equal(money.projectReservedCents,14400);
  const proof=app.world.verify();
  await app.stop();
  app=createSandboxServer({databaseFile,port:0,token,layoutRevision:'P07'});
  assert.deepEqual(app.world.constructionState(),growth);
  assert.deepEqual(app.world.householdState(),money);
  assert.deepEqual(app.world.verify(),proof);
 }finally{
  if(app)await app.stop();
  rmSync(root,{recursive:true,force:true});
 }
});

test('a built workshop increases the next daily supply and validates payment at its indoor tile',()=>{
 const resident='lea';
 const state={version:90,simMinute:1440,people:{lea:{contextId:'park'}},scheduler:{agents:{lea:{transit:null}}},
  localSpace:{config:{schemaVersion:9,houseProfile:{layoutRevision:layout.revision}},positions:{lea:{tile:{x:53,y:39},goal:null,contextId:'park'}}},
  household:{balanceCents:1000},construction:{structures:{}},
  livelihood:{completed:Array.from({length:6},()=>({actorId:'tim',completedAt:1000})),active:null,availableOffers:0,earnedCents:0}};
 function command(type,actorId='world'){
  const event=prepareLivelihoodAction(state,{type,actorId});
  applyLivelihoodEvent(state,event.type,event.payload);
  state.version++;
 }
 const building={id:'werkstatt-osthof',blueprintId:WORKSHOP_BLUEPRINT_ID,footprint:{x:52,y:35,w:6,h:4}};
 state.construction.structures[building.id]=building;
 command('LIVELIHOOD_RENEW');
 assert.equal(state.livelihood.availableOffers,2);
 command('LIVELIHOOD_ACCEPT',resident);
 state.simMinute++;
 assert.throws(()=>command('LIVELIHOOD_OBSERVE_V2'),/LIVELIHOOD_NOT_AT_DESK/);
 const {x,y}=buildingWorkstations([building])[0];
 state.localSpace.positions.lea.tile={x,y};
 for(let minute=1;minute<=25;minute++){
  state.simMinute++;
  command('LIVELIHOOD_OBSERVE_V2');
 }
 assert.equal(state.household.balanceCents,3400);
 assert.equal(state.livelihood.availableOffers,1);
});
