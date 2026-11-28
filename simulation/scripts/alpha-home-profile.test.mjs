import test from 'node:test';
import assert from 'node:assert/strict';
import {freeOptions} from './verify-free-practice.mjs';
import {alphaHomeOptions} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareAlphaSave,alphaManifest,rejectAlphaSaveInLegacyLauncher} from '../sandbox-web/alpha-home-save.mjs';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('shared profile is the complete open-interests configuration, with independent actor lists',()=>{
 const {databaseFile,port,seed,...rules}=freeOptions({seed:41,mode:'open-interests'},':memory:');
 assert.deepEqual(rules,alphaHomeOptions());assert.equal(seed,41);
 assert.equal(rules.layoutRevision,'P07');assert.equal(rules.goalPilotGoalId,'OPEN_CURIOUS');
 assert.equal(rules.goalPilotPersonIds.length,6);assert.equal(rules.autoDevelopment,false);assert.equal(rules.enableGovernance,false);
 assert.ok(rules.includeInterests&&rules.includeLeisure&&rules.enableHousePractice&&rules.enableWorkLearning);
 rules.goalPilotPersonIds.pop();assert.equal(alphaHomeOptions().goalPilotPersonIds.length,6);
});
test('alpha save initialization is recoverable; profile mismatch never replaces an existing database',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-alpha-profile-'));
 try{
  const start=prepareAlphaSave(dir);assert.equal(start.create,true);
  assert.deepEqual(prepareAlphaSave(dir),{db:start.db,create:true});
  writeFileSync(start.db,'test placeholder');
  assert.deepEqual(prepareAlphaSave(dir),{db:start.db,create:false});
  assert.throws(()=>rejectAlphaSaveInLegacyLauncher(start.db),/ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);
  const marker=join(dir,'simulation','data','alpha-home-v1','alpha-home-profile.json');
  assert.deepEqual(JSON.parse(readFileSync(marker)),alphaManifest());
  writeFileSync(marker,JSON.stringify({...alphaManifest(),seed:41}));
  assert.throws(()=>prepareAlphaSave(dir),/ALPHA_PROFILE_MISMATCH/);
  assert.equal(readFileSync(start.db,'utf8'),'test placeholder');
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Alpha 0.1 profile is frozen to one offline household strategy; new research does not change it',()=>{
 const actors=['jonas','lea','mia','nora','sarah','tim'];
 assert.deepEqual(alphaManifest(),{format:1,profile:'ALPHA_HOME_V1',seed:17,options:{
  layoutRevision:'P07',memoryRuleVersion:4,autonomyVersion:3,goalPilotPersonIds:actors,
  goalPilotGoalId:'OPEN_CURIOUS',workshopPilotPersonIds:actors,workshopPilotPurpose:'PRACTICE',
  workshopPracticeVersion:2,enableWorkLearning:true,enableHousePractice:true,
  autoDevelopment:false,enableGovernance:false,coordinateActivities:true,purposeDrivenProperty:true,
  includeLeisure:true,includeInterests:true,auditStudy:true,auditMovement:true}});
});
