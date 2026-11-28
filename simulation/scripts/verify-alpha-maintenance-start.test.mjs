import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {ALPHA_HOME_ID,alphaHomeOptions} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareAlphaSave} from '../sandbox-web/alpha-home-save.mjs';
test('fresh Alpha activates every maintenance subsystem and reopens without duplicate activation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-maintenance-start-'));
 let app;
 try{
  const {db}=prepareAlphaSave(dir);
  const open=()=>createSandboxServer({databaseFile:db,port:0,seed:17,alphaHomeProfile:ALPHA_HOME_ID,...alphaHomeOptions()});
  app=open();const m=app.world.propertyState().maintenance;
  for(const k of ['diagnostics','manufacturing','trade','services','infrastructure'])assert.ok(m[k],k);
  const e=m.infrastructure.equipment;
  for(const k of ['workbench','stove','pump','computer'])assert.equal(e.condition[k],120,k);
  assert.deepEqual(Object.keys(e.condition).filter(k=>k.startsWith('door:')).sort(),Object.keys(app.world.frame().localDoors).map(k=>'door:'+k).sort());
  assert.ok(app.world.gardenState().advanced&&app.world.gardenState().cooking);
  const proof=app.world.verify();await app.stop();app=open();assert.deepEqual(app.world.verify(),proof);
 }finally{try{await app?.stop();}finally{rmSync(dir,{recursive:true,force:true});}}
});
