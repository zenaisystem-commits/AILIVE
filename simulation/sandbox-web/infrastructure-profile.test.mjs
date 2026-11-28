import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {selectHouseRuntime} from './house-seed-compat.mjs';
import {prepareBasketResearchSave,isBasketResearchDir,rejectAlphaSaveInLegacyLauncher} from './alpha-home-save.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID,validBasketResearch} from './alpha-home-profile.mjs';
import {createSandboxServer} from './server.mjs';
const runtime=(db=':memory:',infrastructure=false,scarcity=false)=>selectHouseRuntime(db,73,'everyday','P07',4,3,true,true,true,scarcity,infrastructure);
const options=(db,mode)=>({databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
test('only the shared depot seed coordinates differ; all resources and layout geometry unchanged',()=>{
 const baseline=runtime().seed,pilot=runtime(':memory:',true).seed;
 assert.deepEqual(pilot.localSpace.houseProfile.foodDepot,{x:46,y:37,contextId:'park',opening:{bread:48,apple:48}});
 pilot.localSpace.houseProfile.foodDepot.x=10;assert.deepEqual(pilot,baseline);
});
test('research anchor incompatible with ordinary or scarcity seeds',()=>{
 assert.throws(()=>runtime(':memory:',true,true),/INVALID_INFRASTRUCTURE_SEED/);
 assert.throws(()=>selectHouseRuntime(':memory:',73,'everyday','P07',4,3,true,true,false,false,true),/INVALID_INFRASTRUCTURE_SEED/);
 assert.throws(()=>selectHouseRuntime(':memory:',73,'delivery_delay','P07',4,3,true,true,true,false,true),/INVALID_INFRASTRUCTURE_SEED/);
});
test('isolated profile recognized and legacy launcher rejected',()=>{const root=mkdtempSync(join(tmpdir(),'alw-infra-'));try{
 assert.equal(validBasketResearch(73,'INFRASTRUCTURE'),true);assert.equal(validBasketResearch(99,'INFRASTRUCTURE'),false);
 const c=prepareBasketResearchSave(root,73,'SOCIAL'),p=prepareBasketResearchSave(root,73,'INFRASTRUCTURE');
 assert.notEqual(c.db,p.db);assert.ok(isBasketResearchDir(dirname(p.db)));assert.throws(()=>rejectAlphaSaveInLegacyLauncher(p.db),/ALPHA_SAVE_REQUIRES/);
 }finally{rmSync(root,{recursive:true,force:true});}});
test('canonical depot survives real steps and cold reopen; cross-profile copied databases rejected',async()=>{const root=mkdtempSync(join(tmpdir(),'alw-infra-'));let app;try{
 const p=prepareBasketResearchSave(root,73,'INFRASTRUCTURE'),c=prepareBasketResearchSave(root,73,'SOCIAL');
 app=createSandboxServer(options(p.db,'INFRASTRUCTURE'));
 assert.deepEqual(app.world.lifeState().supply.depot,{id:'hof-vorrat',x:46,y:37,contextId:'park'});
 assert.deepEqual(app.world.lifeState().supply.opening,{bread:48,apple:48});app.advance(3);
 const proof=app.world.verify();await app.stop();app=null;
 app=createSandboxServer(options(p.db,'INFRASTRUCTURE'));assert.deepEqual(app.world.verify(),proof);assert.equal(app.world.lifeState().supply.depot.x,46);await app.stop();app=null;
 copyFileSync(p.db,c.db);assert.throws(()=>createSandboxServer(options(c.db,'SOCIAL')),/WORLD_SEED_MISMATCH/);
 rmSync(c.db);app=createSandboxServer(options(c.db,'SOCIAL'));assert.equal(app.world.lifeState().supply.depot.x,10);await app.stop();app=null;
 rmSync(p.db);copyFileSync(c.db,p.db);assert.throws(()=>createSandboxServer(options(p.db,'INFRASTRUCTURE')),/WORLD_SEED_MISMATCH/);
 }finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}});

test('GOODLIFE is isolated and uses the same canonical depot and initial resources as INFRASTRUCTURE',async()=>{const root=mkdtempSync(join(tmpdir(),'alw-goodlife-'));let a,b;try{
 const p=prepareBasketResearchSave(root,73,'GOODLIFE'),c=prepareBasketResearchSave(root,73,'INFRASTRUCTURE');
 assert.notEqual(p.db,c.db);assert.ok(isBasketResearchDir(dirname(p.db)));assert.throws(()=>rejectAlphaSaveInLegacyLauncher(p.db),/ALPHA_SAVE_REQUIRES/);
 assert.throws(()=>prepareBasketResearchSave(root,99,'GOODLIFE'),/INVALID_BASKET_RESEARCH_PROFILE/);
 a=createSandboxServer(options(p.db,'GOODLIFE'));b=createSandboxServer(options(c.db,'INFRASTRUCTURE'));
 assert.deepEqual(a.world.verify(),b.world.verify());assert.deepEqual(a.world.lifeState(),b.world.lifeState());
 a.advance(1);b.advance(1);const counts=a.performanceDiagnostics().workshopReadiness;
 assert.ok(Object.values(counts).reduce((n,v)=>n+v,0)>0);assert.deepEqual(counts,b.performanceDiagnostics().workshopReadiness);
 const proof=a.world.verify();await a.stop();a=null;a=createSandboxServer(options(p.db,'GOODLIFE'));assert.deepEqual(a.world.verify(),proof);
 }finally{if(a)await a.stop();if(b)await b.stop();rmSync(root,{recursive:true,force:true});}});

test('CUSTODY has its own profile with GOODLIFE initial state and restart',async()=>{const root=mkdtempSync(join(tmpdir(),'alw-custody-'));let a,b;try{
 const p=prepareBasketResearchSave(root,73,'CUSTODY'),c=prepareBasketResearchSave(root,73,'GOODLIFE');assert.notEqual(p.db,c.db);assert.ok(isBasketResearchDir(dirname(p.db)));assert.throws(()=>rejectAlphaSaveInLegacyLauncher(p.db),/ALPHA_SAVE_REQUIRES/);
 a=createSandboxServer(options(p.db,'CUSTODY'));b=createSandboxServer(options(c.db,'GOODLIFE'));assert.deepEqual(a.world.verify(),b.world.verify());a.advance(1);b.advance(1);assert.deepEqual(a.world.verify(),b.world.verify());const proof=a.world.verify();await a.stop();a=null;a=createSandboxServer(options(p.db,'CUSTODY'));assert.deepEqual(a.world.verify(),proof);
 }finally{if(a)await a.stop();if(b)await b.stop();rmSync(root,{recursive:true,force:true});}});

test('CONTINUITY is separate from CUSTODY and preserves the canonical initial world on restart',async()=>{const root=mkdtempSync(join(tmpdir(),'alw-continuity-'));let a,b;try{
 const p=prepareBasketResearchSave(root,73,'CONTINUITY'),c=prepareBasketResearchSave(root,73,'CUSTODY');assert.notEqual(p.db,c.db);assert.ok(isBasketResearchDir(dirname(p.db)));assert.throws(()=>rejectAlphaSaveInLegacyLauncher(p.db),/ALPHA_SAVE_REQUIRES/);
 a=createSandboxServer(options(p.db,'CONTINUITY'));b=createSandboxServer(options(c.db,'CUSTODY'));assert.deepEqual(a.world.verify(),b.world.verify());a.advance(1);b.advance(1);assert.deepEqual(a.world.verify(),b.world.verify());const proof=a.world.verify();await a.stop();a=null;a=createSandboxServer(options(p.db,'CONTINUITY'));assert.deepEqual(a.world.verify(),proof);
 }finally{if(a)await a.stop();if(b)await b.stop();rmSync(root,{recursive:true,force:true});}});
