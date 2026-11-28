import test from 'node:test';
import assert from 'node:assert/strict';
import {CONSTRUCTION_BLUEPRINTS,PUBLIC_SPACE_BLUEPRINT_IDS,COMMUNITY_PERGOLA_BLUEPRINT_ID,
 blueprintById,constructionSite} from '../dist/core/construction-catalog.js';
import {cityBuildLots} from '../dist/core/city-construction.js';
import {constructionNeeds,civicSpaceDistricts,civicSpaceParcels,rankCivicAlternatives} from './settlement-needs.mjs';
import {availableConstructionParcels} from './construction-policy.mjs';
import {publicSpaceArtKind} from '../../render/architecture.mjs';

const park={id:'park-1',type:'park',x:2,y:2,w:10,h:10};
const home={id:'home-1',type:'building',x:13,y:2,w:10,h:10};
const survey={schemaVersion:1,districts:{north:{districtId:'north',status:'SURVEY_ONLY',landRights:'UNASSIGNED',buildings:'NOT_BUILT',
 parcels:[park,home]}}};
const property={items:{},storages:{}};
const built={project:null,structures:{home:{id:'home',blueprintId:'yard-tool-shed-v1',footprint:{x:14,y:3,w:4,h:3},workTile:{x:15,y:6}}}};
const world={citySurveyState:()=>survey};

test('two authored civic designs share the real public-land construction rules and differ in collision geometry',()=>{
 assert.equal(PUBLIC_SPACE_BLUEPRINT_IDS.length,2);
 const sites=PUBLIC_SPACE_BLUEPRINT_IDS.map(id=>{
  const recipe=blueprintById(id);
  assert.equal(recipe.kind,'PUBLIC_SPACE');
  assert.equal(publicSpaceArtKind(recipe.id),recipe.civicStyle==='SHELTER'?'PERGOLA':'SEATING');
  assert.equal(cityBuildLots(survey,recipe).length,1);
  const options=availableConstructionParcels(null,built,recipe,world);
  assert.equal(options.length,1);
  const site=options[0].site;
  assert.equal(site.wallTiles.length,recipe.civicStyle==='SHELTER'?4:3);
  for(const tile of site.wallTiles){
   assert.ok(tile.x>=site.x&&tile.x<site.x+site.w&&tile.y>=site.y&&tile.y<site.y+site.h);
   assert.notDeepEqual(tile,site.storageTile);
   assert.notDeepEqual(tile,site.workTile);
  }
  assert.ok(site.workTile.y<park.y+park.h);
  return site;
 });
 assert.notDeepEqual(sites[0].wallTiles,sites[1].wallTiles);
 const other=CONSTRUCTION_BLUEPRINTS.find(r=>r.kind!=='PUBLIC_SPACE');
 assert.ok(other);
 assert.equal(cityBuildLots(survey,other)[0].parcelId,home.id);
});

test('residents have distinct stable preferences, without reordering essential needs',()=>{
 const needs=constructionNeeds(property,null,built,100,null,false,survey);
 const civic=needs.filter(n=>PUBLIC_SPACE_BLUEPRINT_IDS.includes(n.blueprintId));
 assert.equal(civic.length,2);
 const supply={blueprintId:'yard-tool-shed-v1',score:90,label:'Vorrat sichern'};
 const ranked=[supply,...civic];
 const outgoing=rankCivicAlternatives(ranked,{quietPreference:1,curiosity:1});
 const quiet=rankCivicAlternatives(ranked,{quietPreference:9,curiosity:8});
 assert.equal(outgoing[0].blueprintId,supply.blueprintId);
 assert.equal(quiet[0].blueprintId,supply.blueprintId);
 assert.equal(blueprintById(outgoing[1].blueprintId).civicStyle,'GATHERING');
 assert.equal(quiet[1].blueprintId,COMMUNITY_PERGOLA_BLUEPRINT_ID);
 assert.deepEqual(rankCivicAlternatives(ranked,{quietPreference:9,curiosity:8}),quiet);
 const builtFavorite={structures:{civic:{blueprintId:outgoing[1].blueprintId}}};
 const fresh=rankCivicAlternatives(ranked,{quietPreference:1,curiosity:1},builtFavorite);
 assert.equal(fresh[1].blueprintId,COMMUNITY_PERGOLA_BLUEPRINT_ID,
  'after a social seating area, the same resident should consider a visibly different design');
 assert.deepEqual(ranked,[supply,...civic], 'personal preference must not mutate the shared ledger');
});

test('once any public amenity is completed, the common need is satisfied in that district',()=>{
 assert.deepEqual(civicSpaceDistricts(built,survey),['north']);
 for(const id of PUBLIC_SPACE_BLUEPRINT_IDS){
  const recipe=blueprintById(id); const site=constructionSite(recipe,{x:4,y:4});
  const post={...built,structures:{...built.structures,civic:{id:'civic',blueprintId:id,footprint:site}}};
  assert.deepEqual(civicSpaceDistricts(post,survey),[]);
  assert.equal(constructionNeeds(property,null,post,100,null,false,survey).some(n=>PUBLIC_SPACE_BLUEPRINT_IDS.includes(n.blueprintId)),false);
  for(const other of PUBLIC_SPACE_BLUEPRINT_IDS)
   assert.equal(availableConstructionParcels(null,post,blueprintById(other),world).length,0);
 }
});

test('a completed park does not block development of a second surveyed public lot',()=>{
 const two=structuredClone(survey);
 two.districts.north.parcels.push({id:'park-2',type:'park',x:2,y:14,w:10,h:10});
 const seating=blueprintById(PUBLIC_SPACE_BLUEPRINT_IDS[0]);
 const completed={...built,structures:{...built.structures,civic:{id:'civic',blueprintId:seating.id,
  footprint:constructionSite(seating,{x:4,y:4}),workTile:{x:5,y:8}}}};
 assert.deepEqual(civicSpaceParcels(completed,two),[{districtId:'north',parcelId:'park-2'}]);
 const eligible=availableConstructionParcels(null,completed,blueprintById(COMMUNITY_PERGOLA_BLUEPRINT_ID),
  {citySurveyState:()=>two});
 assert.deepEqual(eligible.map(p=>p.parcelId),['park-2']);
 assert.deepEqual(civicSpaceDistricts(completed,two),['north']);
});

test('open civic spaces never fabricate a building door and cannot use legacy lots',()=>{
 for(const id of PUBLIC_SPACE_BLUEPRINT_IDS){
  const recipe=blueprintById(id),site=constructionSite(recipe,{x:6,y:6});
  assert.ok(site.wallTiles.length>0&&site.wallTiles.length<2*recipe.w);
  assert.equal(availableConstructionParcels(null,built,recipe,{citySurveyState:()=>null}).length,0);
 }
});
