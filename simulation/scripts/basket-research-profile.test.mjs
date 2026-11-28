import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,existsSync,copyFileSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {ALPHA_HOME_ID,BASKET_RESEARCH_ID,alphaHomeOptions} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareAlphaSave,prepareBasketResearchSave,alphaMarkerName} from '../sandbox-web/alpha-home-save.mjs';

test('research profile is offline and bound to seed and mode, standard save unaffected',async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-research-profile-'));let app;
 try{
  const standard=prepareAlphaSave(root).db,pilot=prepareBasketResearchSave(root,41,'PILOT').db,control=prepareBasketResearchSave(root,41,'CONTROL').db,predictive=prepareBasketResearchSave(root,41,'PREDICTIVE').db;
  const options=(db,seed,mode)=>({databaseFile:db,port:0,seed,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
  assert.throws(()=>createSandboxServer(options(standard,41,'PILOT')),/ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);assert.equal(existsSync(standard),false);
  assert.throws(()=>createSandboxServer(options(pilot,73,'PILOT')),/ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);assert.equal(existsSync(pilot),false);
  assert.throws(()=>createSandboxServer({...options(pilot,41,'PILOT'),port:4242}),/INVALID_BASKET_RESEARCH_PROFILE/);
  app=createSandboxServer(options(pilot,41,'PILOT'));assert.equal(app.world.localSpaceState().config.autonomy.basketSupply,1);await assert.rejects(app.start(),/BASKET_RESEARCH_OFFLINE_ONLY/);app.advance(2);const proof=app.world.verify();await app.stop();app=null;
  app=createSandboxServer(options(pilot,41,'PILOT'));assert.deepEqual(app.world.verify(),proof);await app.stop();app=null;
  assert.throws(()=>createSandboxServer({databaseFile:pilot,port:0,seed:17,alphaHomeProfile:ALPHA_HOME_ID,...alphaHomeOptions()}),/ALPHA_PROFILE_MISMATCH/);
  assert.throws(()=>createSandboxServer(options(pilot,41,'PREDICTIVE')), /ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);
  assert.throws(()=>createSandboxServer(options(predictive,41,'PILOT')), /ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);
  app=createSandboxServer(options(predictive,41,'PREDICTIVE'));assert.equal(app.world.localSpaceState().config.autonomy.basketSupply,1);await assert.rejects(app.start(),/BASKET_RESEARCH_OFFLINE_ONLY/);app.advance(2);const predictiveProof=app.world.verify();await app.stop();app=null;
  app=createSandboxServer(options(predictive,41,'PREDICTIVE'));assert.deepEqual(app.world.verify(),predictiveProof);await app.stop();app=null;
  // Even copying the pilot DB under a valid CONTROL marker must fail canonical seed validation.
  copyFileSync(pilot,control);assert.throws(()=>createSandboxServer(options(control,41,'CONTROL')),/WORLD_SEED_MISMATCH/);
  rmSync(control);app=createSandboxServer(options(control,41,'CONTROL'));assert.equal(app.world.localSpaceState().config.autonomy.basketSupply,undefined);await app.stop();app=null;
  assert.equal(JSON.parse(readFileSync(join(dirname(standard),alphaMarkerName),'utf8')).profile,ALPHA_HOME_ID);
  const marker=join(dirname(control),alphaMarkerName);renameSync(marker,marker+'.bak');
  assert.throws(()=>createSandboxServer({databaseFile:control,port:0,seed:41,...alphaHomeOptions()}),/ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);
 }finally{try{await app?.stop();}finally{rmSync(root,{recursive:true,force:true});}}
});


test('host mode switches require explicit booleans, even in trusted legacy configurations',()=>{
 for(const flag of ['verificationRun','radiumPreview','requireNewWorld','fastResume','waterSupply','autoDevelopment','enableGovernance']){
  for(const value of ['false',1,null])assert.throws(()=>createSandboxServer({[flag]:value}),/INVALID_HOST_MODE_FLAG/);
 }
});
