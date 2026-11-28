/** A resident must finish a real public improvement after first autonomous city build.
 * Only terrain and survey registration are externally specified. No scripted
 * proposal, vote, delivery, worker assignment, work minute, or completion.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {COMMUNITY_SEATING_BLUEPRINT_ID,PUBLIC_SPACE_BLUEPRINT_IDS,blueprintById,constructionProposal} from '../dist/core/construction-catalog.js';
import {cityBuildLots} from '../dist/core/city-construction.js';
import {constructionNeeds,civicSeatingDistricts,rankCivicAlternatives} from './settlement-needs.mjs';
import {availableConstructionParcels} from './construction-policy.mjs';
import {parseConstructionProposal,constructionProjects} from '../dist/core/domain-construction.js';
import {projectCityRealization} from './city-realization.mjs';

const SEATING=blueprintById(COMMUNITY_SEATING_BLUEPRINT_ID);

test('park lots remain surveyed suggestions until a real construction process is authorized',()=>{
 const park={districtId:'north',bounds:{x:0,y:0,w:25,h:25},status:'SURVEY_ONLY',landRights:'UNASSIGNED',buildings:'NOT_BUILT',
  parcels:[{id:'park-1',type:'park',x:2,y:2,w:10,h:10},{id:'home-1',type:'building',x:13,y:2,w:10,h:10}]};
 const survey={schemaVersion:1,districts:{north:park}},recipe=SEATING;
 assert.equal(cityBuildLots(survey,recipe).length,1);
 assert.equal(cityBuildLots(survey,blueprintById('yard-tool-shed-v1')).length,1);
 assert.equal(cityBuildLots(survey,recipe)[0].parcelId,'park-1');
 assert.equal(recipe.kind,'PUBLIC_SPACE');
 const base={storages:{},items:{}},built={project:null,structures:{}};
 const world={citySurveyState:()=>survey};
 assert.deepEqual(availableConstructionParcels(null,built,SEATING,world),[],
  'an empty surveyed district is not an autonomous public-space target');
 assert.deepEqual(civicSeatingDistricts(built,survey),[]);
 assert.equal(constructionNeeds(base,null,built,0,null,false,survey).some(n=>n.blueprintId===recipe.id),false,
  'survey alone must not create civic demand');
 built.structures.house={id:'house',blueprintId:'yard-tool-shed-v1',footprint:{x:14,y:3,w:4,h:3},workTile:{x:15,y:6}};
 assert.deepEqual(civicSeatingDistricts(built,survey),['north']);
 assert.equal(availableConstructionParcels(null,built,SEATING,world).length,1);
 assert.ok(constructionNeeds(base,null,built,0,null,false,survey).some(n=>n.blueprintId===recipe.id));
 built.structures.seating={id:'seating',blueprintId:recipe.id,footprint:{x:4,y:4,w:5,h:4},workTile:{x:5,y:8}};
 assert.equal(availableConstructionParcels(null,built,SEATING,world).length,0);
 assert.equal(constructionNeeds(base,null,built,0,null,false,survey).some(n=>n.blueprintId===recipe.id),false,
  'finished civic amenity must not be proposed forever');
});


test('park lots cannot be bypassed by forging an approved community proposal for a legacy building lot',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07',autoDevelopment:false});
 try{
  const supplier='trade-0123456789abcdef01234567';
  const {proposalId,summary}=constructionProposal(SEATING,'hofmitte',supplier);
  const submit=(actorId,action,key)=>app.world.npc(actorId).submit({
   idempotencyKey:`civic-legacy-forged-${key}-12345`,expectedVersion:app.world.frame().worldVersion,
   action:{...action,actorId}});
  submit('lea',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary},'propose');
  for(const person of app.world.frame().residents)submit(person.id,{type:'COMMUNITY_VOTE',proposalId,vote:'YES'},`vote-${person.id}`);
  assert.equal(app.world.communityConsentState().proposals[proposalId].status,'APPROVED');
  const before=app.world.frame().worldVersion;
  assert.throws(()=>app.world.constructionControl({idempotencyKey:'civic-legacy-fake-register-12345',
   expectedVersion:before,action:{type:'CONSTRUCTION_REGISTER',actorId:'world',proposalId}}),/Invalid trusted construction action/);
  assert.equal(app.world.frame().worldVersion,before);
  assert.equal(app.world.constructionState(),null);
 }finally{await app.stop();}
});

test('offline residents autonomously create a civic public space after a city structure; cold resume preserves consent, costs, work, and geometry',
 {timeout:600_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-city-civic-v6-'));
 const options={databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',autoTickMs:0,autoDevelopment:true,
  checkpointKey:Buffer.alloc(48,0x6e)};
 let app=null;
 try{
  app=createSandboxServer(options);
  const terrain=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  app.commitCityTerrain(terrain);app.registerCityTerrainSurvey(terrain);
  const id=terrain.plan.id;
  const park=terrain.plan.parcels.find(p=>p.type==='park');
  assert.ok(park,'test must have a surveyed park lot');
  const initialFunds=app.world.householdState().balanceCents;
  assert.ok(cityBuildLots(app.world.citySurveyState(),SEATING).length);
  let firstBuilding=null,seating=null,consentRecord=null,project=null;
  for(let elapsed=0;elapsed<3600;elapsed++){
   app.advance(1);
   const state=app.world.constructionState();
   const projects=constructionProjects(state);
   firstBuilding??=projects.find(p=>p.districtId===id&&!PUBLIC_SPACE_BLUEPRINT_IDS.includes(p.blueprintId)&&p.status==='COMPLETED');
   const current=projects.find(p=>p.districtId===id&&PUBLIC_SPACE_BLUEPRINT_IDS.includes(p.blueprintId));
   if(current?.status==='COMPLETED'){
    seating=current;consentRecord=app.world.communityConsentState().proposals[current.proposalId];
    break;
   }
   if(elapsed%180===0)console.log('civic-progress',elapsed,JSON.stringify({built:!!firstBuilding,
    active:state?.project?.blueprintId,status:state?.project?.status,work:state?.project?.workMinutes}));
  }
  assert.ok(firstBuilding,'no autonomously completed prerequisite building');
  assert.ok(seating,`no autonomously completed public improvement; active=${JSON.stringify(app.world.constructionState()?.project)}`);
  assert.equal(seating.parcelId,park.id);
  assert.ok(PUBLIC_SPACE_BLUEPRINT_IDS.includes(seating.blueprintId));
  assert.equal(seating.workMinutes,blueprintById(seating.blueprintId).workMinutes);
  assert.ok(seating.deliveredAt<seating.completedAt);
  assert.equal(consentRecord.status,'APPROVED');
  assert.equal(Object.values(consentRecord.votes).filter(v=>v==='YES').length,6);
  assert.equal(parseConstructionProposal(consentRecord).districtId,id);
  assert.ok(app.world.householdState().balanceCents<initialFunds);
  const built=Object.values(app.world.constructionState().structures).find(s=>PUBLIC_SPACE_BLUEPRINT_IDS.includes(s.blueprintId));
  assert.ok(built,'completed seating must appear in the world structure ledger');
  assert.equal(built.doorId,undefined,'an outdoor gathering space must not invent a door');
  assert.ok(built.wallTiles.length>0&&built.wallTiles.length<blueprintById(seating.blueprintId).w*2,'only benches should block tiles');
  assert.ok(built.wallTiles.every(tile=>app.world.localSpaceState().config.blocked.some(p=>p.x===tile.x&&p.y===tile.y)));
  assert.equal(projectCityRealization(app.world).districts[id].parcels[park.id].status,'BUILT');
  const before={snapshot:app.world.snapshot(),projection:projectCityRealization(app.world)};
  const checkpoint=await app.stop();app=null;
  assert.ok(checkpoint.checkpoint);
  app=createSandboxServer({...options,fastResume:true});
  assert.deepEqual(app.world.snapshot(),before.snapshot);
  assert.deepEqual(projectCityRealization(app.world),before.projection);
  assert.ok(app.world.verify().stateHash);
  console.log('civic-complete',JSON.stringify({district:id,proposal:seating.proposalId,worker:seating.workerId,
   at:seating.completedAt,blueprintId:seating.blueprintId,work:seating.workMinutes,spent:initialFunds-app.world.householdState().balanceCents}));
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});
