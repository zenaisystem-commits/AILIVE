/** Full offline free-run: after external surveying, no person is told to
 * plant, vote, work, or tend. The real town may choose other priorities. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {projectCivicGreen} from './civic-green-policy.mjs';
import {PUBLIC_SPACE_BLUEPRINT_IDS} from '../dist/core/construction-catalog.js';

test('residents can autonomously plant verified public greenery in a constructed quarter and replay it after restart',
 {timeout:900_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-civic-green-v8-'));
 const options={databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',autoTickMs:0,
  autoDevelopment:true,checkpointKey:Buffer.alloc(48,0x78)};
 let app=null;
 try{
  app=createSandboxServer(options);
  const terrain=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  app.commitCityTerrain(terrain);app.registerCityTerrainSurvey(terrain);
  let civicBuilt=false,planted=false;
  for(let elapsed=0;elapsed<4200;elapsed++){
   app.advance(1);
   const structures=Object.values(app.world.constructionState()?.structures??{});
   civicBuilt=civicBuilt||structures.some(s=>PUBLIC_SPACE_BLUEPRINT_IDS.includes(s.blueprintId));
   planted=Object.keys(app.world.civicGreenState()?.beds??{}).length>0;
   if(planted)break;
   if(elapsed%500===0)console.log('green-free-progress',JSON.stringify({elapsed,
    civicBuilt,seeds:app.world.gardenState()?.seeds,greenJob:app.world.civicGreenState()?.job}));
  }
  assert.equal(civicBuilt,true,'a genuinely completed public construction is prerequisite');
  assert.equal(planted,true,'no autonomous planting appeared in the observation window');
  const projected=projectCivicGreen(app.world);
  assert.equal(projected.beds.length,1);
  assert.equal(app.world.gardenState().seeds>=2,true,'food seed reserve must remain');
  assert.equal(app.world.civicGreenState().plantedTotal,1);
  const snapshot=app.world.snapshot();
  const closed=await app.stop();app=null;
  assert.ok(closed.checkpoint);
  app=createSandboxServer({...options,fastResume:true});
  assert.deepEqual(app.world.snapshot(),snapshot);
  assert.deepEqual(projectCivicGreen(app.world),projected);
  assert.ok(app.world.verify().stateHash);
  console.log('green-free-success',JSON.stringify({minute:app.world.frame().simMinute,
   bed:projected.beds[0],seeds:app.world.gardenState().seeds}));
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});
