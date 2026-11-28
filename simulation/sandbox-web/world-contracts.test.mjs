import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HOUSE_LAYOUTS} from './layout-registry.mjs';
import {CONSTRUCTION_BLUEPRINTS,CONSTRUCTION_PARCELS,constructionSite} from '../dist/core/construction-catalog.js';
import {createSandboxServer} from './server.mjs';
import {verifyPlaceLayout,verifyBuildingBlueprint,verifySiteGeometry,verifyProductionSite} from './world-contracts.mjs';

const contract=JSON.parse(readFileSync(new URL('../../architecture/contracts/world-capabilities.json',import.meta.url)));

test('world-contract registry is versioned and cannot pretend to grant world authority',()=>{
 assert.equal(contract.schemaVersion,1);
 assert.equal(contract.rules.worldMutations,'CANONICAL_DOMAIN_ONLY');
 assert.equal(contract.rules.runtimePermissions,'EXISTING_WORLDSTORE_AUTHORITY');
 assert.equal(contract.rules.unknownCapabilities,'REJECT');
 assert.deepEqual(Object.keys(contract.entityCategories).sort(),['ACTOR','BUILDING','OBJECT','PLACE','PRODUCTION_SITE']);
});

// The data sources, not hand-maintained name lists, drive the generated tests.
for(const [revision,{HOUSE_LAYOUT:layout}] of Object.entries(HOUSE_LAYOUTS)){
 test(`${revision}: common place/room/object/door contract`,()=>{
  const checked=verifyPlaceLayout(layout);
  assert.equal(checked.category,'PLACE');
  assert.ok(checked.objectCount>0&&checked.roomCount>0);
 });
}
for(const recipe of CONSTRUCTION_BLUEPRINTS){
 test(`${recipe.id}: common blueprint and service contract`,()=>{
  const result=verifyBuildingBlueprint(recipe,contract);
  assert.deepEqual(result.services,recipe.services.map(s=>s.kind));
 });
 for(const [revision,{HOUSE_LAYOUT:layout}] of Object.entries(HOUSE_LAYOUTS)){
  test(`${recipe.id}: generated site footprints across all ${CONSTRUCTION_PARCELS.length} parcels in ${revision}`,()=>{
   for(const parcel of CONSTRUCTION_PARCELS){
    const geometry=constructionSite(recipe,parcel);
    assert.equal(verifySiteGeometry(recipe,parcel,geometry,layout).category,'BUILDING');
   }
  });
 }
}

test('all live productive sites satisfy the same spatial contract without knowing their IDs',async()=>{
 const world=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const plots=world.world.gardenState().plots;
  assert.ok(plots.length>0);
  for(const plot of plots)assert.equal(verifyProductionSite(plot,HOUSE_LAYOUTS.P07.HOUSE_LAYOUT).category,'PRODUCTION_SITE');
 }finally{await world.stop();}
});

test('new synthetic blueprints and objects are automatically accepted by shape, not name',()=>{
 const layout=structuredClone(HOUSE_LAYOUTS.P07.HOUSE_LAYOUT);
 const room=layout.sharedRooms.find(r=>r.id==='shared-utility');
 layout.furniture.push({id:'new-shelf-from-city',kind:'shelf',room:room.id,x:room.x+1,y:room.y+1,w:1,h:1});
 assert.ok(verifyPlaceLayout(layout).objectCount>67);
 const b={id:'other-town-atelier-v1',kind:'WORKSHOP',w:4,h:3,materials:{planks:8},
  costCents:9600,workMinutes:80,deliveryMinutes:60,
  services:[{kind:'PAID_WORK',dailyOffers:2,offset:{x:2,y:1}}]};
 assert.equal(verifyBuildingBlueprint(b,contract).id,b.id);
});

test('broken geometry, foreign references and invalid services fail closed',()=>{
 const layout=structuredClone(HOUSE_LAYOUTS.P07.HOUSE_LAYOUT);
 const originalCount=layout.furniture.length;
 layout.furniture.push({...layout.furniture[0]});
 assert.throws(()=>verifyPlaceLayout(layout),/CONTRACT_ID/);
 layout.furniture.length=originalCount;
 layout.furniture[0].room='missing-room';
 assert.throws(()=>verifyPlaceLayout(layout),/CONTRACT_REFERENCE/);
 const blueprint=structuredClone(CONSTRUCTION_BLUEPRINTS[0]);
 blueprint.services.push({kind:'UNAUTHORIZED_TELEPORT'});
 assert.throws(()=>verifyBuildingBlueprint(blueprint,contract),/CONTRACT_CAPABILITY/);
 const original=CONSTRUCTION_BLUEPRINTS[0];
 const parcel=CONSTRUCTION_PARCELS[0];
 const site=constructionSite(original,parcel);
 site.wallTiles.push({...site.wallTiles[0]});
 assert.throws(()=>verifySiteGeometry(original,parcel,site,HOUSE_LAYOUTS.P07.HOUSE_LAYOUT),/CONTRACT_SITE/);
});
