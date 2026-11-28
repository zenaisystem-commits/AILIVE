import test from 'node:test';
import assert from 'node:assert/strict';
import {constructionSite,blueprintById,COMMUNITY_SEATING_BLUEPRINT_ID,COMMUNITY_PERGOLA_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {validateGarden} from '../dist/core/domain-garden.js';
import {authorizeDomain} from '../dist/core/domain-v2.js';
import {prepareCivicGreenAction,applyCivicGreenEvent,validateCivicGreen,civicGreenStage,
 civicGreenCandidates,civicGreenSite,CIVIC_GREEN_WORK_MINUTES} from '../dist/core/domain-civic-green.js';
const clone=structuredClone;
function setup(id=COMMUNITY_SEATING_BLUEPRINT_ID){
 const site=constructionSite(blueprintById(id),{x:30,y:40});
 const structure={id:'public-park-1',blueprintId:id,footprint:{x:site.x,y:site.y,w:site.w,h:site.h},wallTiles:site.wallTiles};
 const place=civicGreenSite(structure);
 return {simMinute:100,version:50,people:{mia:{kind:'NPC',contextId:'park'},lea:{kind:'NPC',contextId:'park'}},
  scheduler:{agents:{mia:{activity:'WAIT',transit:null},lea:{activity:'WAIT',transit:null}}},
  localSpace:{positions:{mia:{tile:clone(place),goal:null},lea:{tile:clone(place),goal:null}}},
  life:{schemaVersion:2,residents:{mia:{hungerBase:5,atMinute:100},lea:{hungerBase:5,atMinute:100}},supply:{task:null}},
  construction:{structures:{[structure.id]:structure},project:null},garden:{seeds:6},
  structure,place};
}
function apply(s,action){
 const change=prepareCivicGreenAction(s,action);applyCivicGreenEvent(s,change.type,change.payload);
 s.version++;validateCivicGreen(s);return change;
}
function finish(s,action='CIVIC_GREEN_STEP'){
 const phase=s.civicGreen.job.phase;
 for(let i=0;i<=CIVIC_GREEN_WORK_MINUTES[phase];i++){
  s.simMinute++;apply(s,{type:action,actorId:'mia'});
 }
}
for(const blueprintId of [COMMUNITY_SEATING_BLUEPRINT_ID,COMMUNITY_PERGOLA_BLUEPRINT_ID]){
 test(`${blueprintId}: finite seeds, real worker minutes, stage growth, decay, maintenance, replant`,()=>{
  const s=setup(blueprintId);
  assert.equal(civicGreenCandidates(s)[0].phase,'PLANT');
  assert.equal(s.structure.wallTiles.some(t=>t.x===s.place.x&&t.y===s.place.y),false);
  const assigned=apply(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:s.structure.id});
  assert.equal(assigned.type,'CivicGreenAssignedV1');
  assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'lea',structureId:s.structure.id}),
    /CIVIC_GREEN_ASSIGN_UNAVAILABLE/);
  s.localSpace.positions.mia.tile={x:10,y:10};
  assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_STEP',actorId:'mia'}),/WORK_NOT_AT_SITE/);
  s.localSpace.positions.mia.tile=clone(s.place);
  s.simMinute++;const first=apply(s,{type:'CIVIC_GREEN_STEP',actorId:'mia'});
  assert.equal(first.payload.increment,0,'first observation never fabricates an elapsed minute');
  assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_STEP',actorId:'mia'}),/DUPLICATE_MINUTE/);
  for(let i=0;i<CIVIC_GREEN_WORK_MINUTES.PLANT;i++){s.simMinute++;apply(s,{type:'CIVIC_GREEN_STEP',actorId:'mia'});}
  assert.equal(s.garden.seeds,5);assert.equal(s.civicGreen.plantedTotal,1);
  assert.equal(Object.keys(s.civicGreen.beds).length,1);
  assert.equal(civicGreenStage(s.civicGreen.beds[s.structure.id],s.simMinute),'SEEDLING');
  assert.equal(civicGreenCandidates(s).length,0);
  s.simMinute+=1440;
  assert.equal(civicGreenStage(s.civicGreen.beds[s.structure.id],s.simMinute),'NEEDS_CARE');
  assert.equal(civicGreenCandidates(s)[0].phase,'TEND');
  s.life.residents.mia.atMinute=s.simMinute;
  apply(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:s.structure.id});
  finish(s);
  assert.equal(s.garden.seeds,5,'tending must not print or consume extra seeds');
  assert.equal(s.civicGreen.tendedTotal,1);
  s.simMinute+=1500;assert.equal(civicGreenStage(s.civicGreen.beds[s.structure.id],s.simMinute),'NEEDS_CARE');
  s.simMinute+=3000;assert.equal(civicGreenStage(s.civicGreen.beds[s.structure.id],s.simMinute),'WITHERED');
  assert.equal(civicGreenCandidates(s)[0].phase,'REPLANT');
  s.life.residents.mia.atMinute=s.simMinute;
  apply(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:s.structure.id});finish(s);
  assert.equal(s.garden.seeds,4);assert.equal(s.civicGreen.plantedTotal,2);assert.equal(s.civicGreen.replantedTotal,1);
 });
}
test('unbuilt or wrong blueprint site is not eligible; food seed reserve cannot be depleted',()=>{
 const s=setup();
 s.construction.structures={};
 assert.deepEqual(civicGreenCandidates(s),[]);
 assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:'public-park-1'}),/SITE_NOT_ELIGIBLE/);
 s.construction.structures={[s.structure.id]:s.structure};s.garden.seeds=2;
 assert.deepEqual(civicGreenCandidates(s),[]);
 assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:'public-park-1'}),/SITE_NOT_ELIGIBLE/);
 s.garden.seeds=6;s.structure.blueprintId='yard-tool-shed-v1';
 assert.deepEqual(civicGreenCandidates(s),[]);
});
test('working without domain presence, interruption and mutated event action is rejected',()=>{
 const s=setup();
 apply(s,{type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:s.structure.id});
 assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_RELEASE',actorId:'mia'}),/RELEASE_TOO_EARLY/);
 assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_STEP',actorId:'lea'}),/JOB_NOT_OWNED/);
 s.people.mia.contextId='cafe';
 assert.throws(()=>prepareCivicGreenAction(s,{type:'CIVIC_GREEN_STEP',actorId:'mia'}),/WORK_NOT_AT_SITE/);
 s.people.mia.contextId='park';
 const change=prepareCivicGreenAction(s,{type:'CIVIC_GREEN_STEP',actorId:'mia'});
 assert.equal(change.actorId,'mia');assert.equal(change.visibility,'INTERNAL');
 s.simMinute+=181;apply(s,{type:'CIVIC_GREEN_RELEASE',actorId:'mia'});
 assert.equal(s.civicGreen.job,null);assert.equal(s.garden.seeds,6);
});

test('garden conservation counts each planted public bed as a spent finite seed',()=>{
 const s=setup();
 const plots=[{id:'y-garden-1',x:60,y:38,contextId:'park',plantedAt:null,tendedAt:null,harvested:0},
  {id:'y-garden-2',x:61,y:38,contextId:'park',plantedAt:null,tendedAt:null,harvested:0}];
 s.localSpace.config={schemaVersion:9};
 s.garden={schemaVersion:1,openedAt:0,initialSeeds:6,seeds:5,plots,job:null,harvested:0,
  stored:0,consumed:0,records:[]};
 s.life.schemaVersion=2;
 s.civicGreen={schemaVersion:1,job:null,plantedTotal:1,tendedTotal:0,replantedTotal:0,
  beds:{[s.structure.id]:{structureId:s.structure.id,...s.place,plantedAt:99,tendedAt:null,
   plantingCount:1,tendingCount:0,lastWorkerId:'mia'}}};
 assert.doesNotThrow(()=>validateGarden(s));
 assert.doesNotThrow(()=>validateCivicGreen(s));
 s.garden.seeds=6;
 assert.throws(()=>validateGarden(s),/GARDEN_CONSERVATION_INVALID/,
  'a seed cannot be in the food garden and in the public bed simultaneously');
});


test('public greenery only admits authenticated NPC actions; system and external callers cannot bypass it',()=>{
 const s=setup();
 for(const action of [
  {type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:s.structure.id},
  {type:'CIVIC_GREEN_STEP',actorId:'mia'},
  {type:'CIVIC_GREEN_RELEASE',actorId:'mia'}
 ]){
  assert.equal(authorizeDomain(s,action,'npc'),false);
  assert.throws(()=>authorizeDomain(s,action,'system'),error=>error.code==='POLICY_DENIED');
  assert.throws(()=>authorizeDomain(s,action,'principal'),error=>error.code==='POLICY_DENIED');
  assert.throws(()=>authorizeDomain(s,{...action,actorId:'world'},'npc'),error=>error.code==='POLICY_DENIED');
 }
});
