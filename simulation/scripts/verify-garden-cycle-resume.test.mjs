import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('./verify-long-run.mjs',import.meta.url));
const run=flags=>spawnSync(process.execPath,[script,...flags],{encoding:'utf8',timeout:60_000,
 env:{...process.env,NODE_NO_WARNINGS:'1'}});

test('72h garden requirement keeps a valid short checkpoint PARTIAL and resumes same world', {timeout:120_000},()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-garden-cycle-resume-')),dir=join(root,'fixture');
 const flags=['--layout','P07','--minutes','4320','--seeds','17','--chunk-minutes','2',
  '--state-dir',dir,'--max-steps','1','--goal-pilot-people','mia,lea','--goal-pilot-goal','AUTO',
  '--require-garden-cycle'];
 try{
  const one=run(flags);
  assert.equal(one.status,0,one.stderr);
  assert.match(one.stdout,/PARTIAL: 0\/1/);
  const manifestPath=join(dir,'alw-longrun-fixture-v1.json');
  const first=JSON.parse(readFileSync(manifestPath,'utf8'));
  assert.equal(first.checkpoints['17'].elapsed,2);
  assert.equal(first.requireGardenCycle,true);
  assert.deepEqual(first.goalPilotPeople,['mia','lea']);
  const two=run([...flags,'--resume']);
  assert.equal(two.status,0,two.stderr);
  assert.match(two.stdout,/PARTIAL: 0\/1/);
  assert.equal(JSON.parse(readFileSync(manifestPath,'utf8')).checkpoints['17'].elapsed,4);
  const wrongCohort=run([...flags.filter((x,i,a)=>x!=='--goal-pilot-people'&&a[i-1]!=='--goal-pilot-people'),
   '--goal-pilot-people','tim','--resume']);
  assert.notEqual(wrongCohort.status,0);
  assert.match(wrongCohort.stderr,/Garden pilot cohort mismatch/);
  const wrongRequirement=run([...flags.filter(x=>x!=='--require-garden-cycle'),'--resume']);
  assert.notEqual(wrongRequirement.status,0);
  assert.match(wrongRequirement.stderr,/Garden cycle requirement mismatch/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('full harvest proof refuses durations shorter than real two-day growth',()=>{
 const result=run(['--layout','P07','--minutes','120','--seeds','17',
  '--goal-pilot-people','mia','--require-garden-cycle']);
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/Invalid garden pilot options or garden cycle horizon/);
});
