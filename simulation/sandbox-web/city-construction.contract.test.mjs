import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {cityBuildLots,cityBuildProposal,parseCityBuildProposal} from '../dist/core/city-construction.js';
import {blueprintById,YARD_SHED_BLUEPRINT_V1,WORKSHOP_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {parseConstructionProposal} from '../dist/core/domain-construction.js';
import {availableConstructionParcels,projectConstruction} from './construction-policy.mjs';

const trade='trade-0123456789abcdef01234567';
test('city proposal identity is stable, tightly parsed, and does not grant construction authority',()=>{
 const recipe=YARD_SHED_BLUEPRINT_V1;
 const p=cityBuildProposal(recipe,'extension-south-80-45','extension-south-80-45-lot-1',trade);
 assert.match(p.proposalId,/^build-[a-f0-9]{24}$/);
 assert.deepEqual(cityBuildProposal(recipe,'extension-south-80-45','extension-south-80-45-lot-1',trade),p);
 assert.notDeepEqual(cityBuildProposal(recipe,'extension-east-80-45','extension-east-80-45-lot-1',trade),p);
 const proposal={id:p.proposalId,summary:p.summary,areaId:'courtyard-commons'};
 assert.deepEqual(parseCityBuildProposal(proposal),{proposalId:p.proposalId,blueprintId:recipe.id,
  districtId:'extension-south-80-45',parcelId:'extension-south-80-45-lot-1',supplierProposalId:trade,legacy:false,city:true});
 assert.deepEqual(parseConstructionProposal(proposal),parseCityBuildProposal(proposal));
 for(const forged of [
  {...proposal,id:cityBuildProposal(recipe,'extension-east-80-45','extension-east-80-45-lot-1',trade).proposalId},
  {...proposal,summary:p.summary.replace('lot-1','lot-2')},
  {...proposal,areaId:'private-room'},
 ])assert.equal(parseCityBuildProposal(forged),null);
});

test('survey geometry is eligible only after canonical registration and only on large enough building lots',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07'});
 try{
  assert.deepEqual(cityBuildLots(app.world.citySurveyState(),YARD_SHED_BLUEPRINT_V1),[]);
  const p=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  assert.ok(p.plan.parcels.some(x=>x.type==='building'));
  assert.deepEqual(cityBuildLots(app.world.citySurveyState(),YARD_SHED_BLUEPRINT_V1),[],'drawn houses are not build permissions');
  app.commitCityTerrain(p);
  assert.deepEqual(cityBuildLots(app.world.citySurveyState(),YARD_SHED_BLUEPRINT_V1),[],'land without survey is not an eligible lot');
  app.registerCityTerrainSurvey(p);
  const ledger=app.world.citySurveyState();
  const lots=cityBuildLots(ledger,YARD_SHED_BLUEPRINT_V1);
  assert.ok(lots.length>1);
  assert.ok(lots.every(x=>ledger.districts[x.districtId].parcels.some(p=>p.id===x.parcelId&&p.type==='building')));
  for(const lot of lots){
   const parcel=ledger.districts[lot.districtId].parcels.find(p=>p.id===lot.parcelId);
   assert.ok(lot.site.x>=parcel.x&&lot.site.y>=parcel.y);
   assert.ok(lot.site.x+lot.site.w<=parcel.x+parcel.w&&lot.site.y+lot.site.h<=parcel.y+parcel.h);
   assert.ok(lot.site.workTile.y<parcel.y+parcel.h);
  }
  const cityOffers=availableConstructionParcels(null,app.world.constructionState(),YARD_SHED_BLUEPRINT_V1,app.world);
  assert.ok(cityOffers.some(p=>p.districtId));
  assert.deepEqual(app.world.constructionState(),null,'there is still no building or material');
  assert.equal(ledger.districts[lots[0].districtId].landRights,'UNASSIGNED');
  assert.ok(app.world.verify().stateHash);
  const workshop=blueprintById(WORKSHOP_BLUEPRINT_ID);
  assert.ok(cityBuildLots(ledger,workshop).every(lot=>lot.site.w===workshop.w&&lot.site.h===workshop.h));
 }finally{await app.stop();}
});

test('a city-like consent string cannot bypass the canonical survey or quote requirements',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07'});
 try{
  const {proposalId,summary}=cityBuildProposal(YARD_SHED_BLUEPRINT_V1,'unregistered-district','unregistered-lot',trade);
  const post=(actorId,action,id)=>app.world.npc(actorId).submit({idempotencyKey:`city-contract-${id}-12345`,expectedVersion:app.world.frame().worldVersion,action:{...action,actorId}});
  post('lea',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary},'create');
  for(const actor of app.world.frame().residents)post(actor.id,{type:'COMMUNITY_VOTE',proposalId,vote:'YES'},`vote-${actor.id}`);
  assert.equal(app.world.communityConsentState().proposals[proposalId].status,'APPROVED');
  const before=app.world.frame().worldVersion;
  assert.throws(()=>app.world.constructionControl({idempotencyKey:'city-contract-register-invalid',expectedVersion:before,
   action:{type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId}}),/Invalid trusted construction action/);
  assert.equal(app.world.frame().worldVersion,before,'invalid city construction must be atomic');
  assert.equal(app.world.constructionState(),null);
  assert.ok(app.world.verify().stateHash);
 }finally{await app.stop();}
});

// A parcel ID is local to its district, never a global property title.
test('construction read model does not merge identical parcel IDs across different districts',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07'});
 try{
  const draft=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  app.commitCityTerrain(draft);app.registerCityTerrainSurvey(draft);
  const ledger=structuredClone(app.world.citySurveyState());
  const original=ledger.districts[draft.plan.id];
  const repeated=structuredClone(original);
  repeated.districtId='second-district';
  repeated.bounds.x+=300;
  repeated.parcels.forEach(parcel=>{parcel.x+=300;});
  ledger.districts[repeated.districtId]=repeated;
  const mock={
   citySurveyState:()=>ledger,
   constructionState:()=>app.world.constructionState(),
   communityConsentState:()=>app.world.communityConsentState(),
   frame:()=>app.world.frame(),
   propertyState:()=>app.world.propertyState(),
   livelihoodState:()=>app.world.livelihoodState(),
   lifeState:()=>app.world.lifeState(),
   needsCottage:()=>app.world.needsCottage(),
  };
  const projection=projectConstruction(mock);
  for(const parcel of original.parcels.filter(parcel=>parcel.type==='building')){
   const candidates=projection.parcels.filter(p=>p.parcelId===parcel.id);
   assert.equal(candidates.length,2,'a district-local name cannot hide the second district');
   assert.deepEqual(new Set(candidates.map(p=>p.districtId)),new Set([original.districtId,repeated.districtId]));
   assert.ok(candidates.every(p=>p.buildable.includes(YARD_SHED_BLUEPRINT_V1.id)));
  }
 }finally{await app.stop();}
});
