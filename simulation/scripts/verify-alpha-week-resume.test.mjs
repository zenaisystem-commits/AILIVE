import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,rmSync,existsSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {summarizeAlphaHome} from '../../tools/alpha-home-day-report.mjs';
const script=fileURLToPath(new URL('./verify-alpha-maintenance-freerun.mjs',import.meta.url));
const run=args=>spawnSync(process.execPath,[script,...args],{encoding:'utf8',timeout:60000});
const read=dir=>JSON.parse(readFileSync(join(dir,'progress.json'),'utf8'));
test('Alpha week fixture pauses, rejects target changes and resumes identically to one-shot', {timeout:120000},()=>{
 const dir=join(tmpdir(),'alw-alpha-week-test-'+randomUUID()), direct=dir+'-direct';
 const flags=['--state-dir',dir,'--minutes','30','--segment-minutes','15'];
 try{
  let r=run(flags);assert.equal(r.status,0,r.stderr);const first=read(dir);assert.equal(first.status,'PARTIAL_TIME_BUDGET');assert.equal(first.elapsedMinutes,15);assert.equal(first.verifiedCheckpoints[0].coldReopen,true);assert.equal(summarizeAlphaHome(first).technicalStatus,'NOT_FULLY_VERIFIED');
  r=run(flags);assert.notEqual(r.status,0);assert.deepEqual(read(dir),first);
  r=run([...flags,'--resume','--report',join(dir,'other.json')]);assert.notEqual(r.status,0);
  r=run(['--state-dir',dir,'--minutes','45','--resume']);assert.notEqual(r.status,0);assert.deepEqual(read(dir),first);
  const altered={...first,codeFingerprint:'0'.repeat(64)};writeFileSync(join(dir,'progress.json'),JSON.stringify(altered));r=run([...flags,'--resume']);assert.notEqual(r.status,0);assert.deepEqual(read(dir),altered);
  const fake=structuredClone(first);fake.verifiedCheckpoints[0].proof.stateHash='0'.repeat(64);writeFileSync(join(dir,'progress.json'),JSON.stringify(fake));r=run([...flags,'--resume']);assert.notEqual(r.status,0);assert.deepEqual(read(dir),fake);
  writeFileSync(join(dir,'progress.json'),JSON.stringify(first));mkdirSync(join(dir,'.run-lock'));r=run([...flags,'--resume']);assert.notEqual(r.status,0);assert.deepEqual(read(dir),first);rmSync(join(dir,'.run-lock'),{recursive:true});
  r=run([...flags,'--resume']);assert.equal(r.status,0,r.stderr);const final=read(dir);assert.equal(final.status,'PASS_INVARIANTS');assert.equal(summarizeAlphaHome(final).technicalStatus,'REPORTED_PASS');assert.equal(final.verifiedCheckpoints.length,2);
  r=run(['--state-dir',direct,'--minutes','30']);assert.equal(r.status,0,r.stderr);const baseline=read(direct);assert.deepEqual(final.samples,baseline.samples);assert.deepEqual(final.verifiedCheckpoints.at(-1).proof,baseline.verifiedCheckpoints.at(-1).proof);
  assert.equal(existsSync(join(dir,'.run-lock')),false);
 }finally{rmSync(dir,{recursive:true,force:true});rmSync(direct,{recursive:true,force:true});}
});
