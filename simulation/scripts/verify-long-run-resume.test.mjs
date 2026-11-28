import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('./verify-long-run.mjs',import.meta.url));

function run(args){
  return execFileSync(process.execPath,[script,...args],{encoding:'utf8',timeout:30_000,
    env:{...process.env,NODE_NO_WARNINGS:'1'}});
}

test('interrupted multi-seed test resumes from verified SQLite journals and retains canonical hashes', {timeout:60_000},()=>{
  const parent=mkdtempSync(join(tmpdir(),'alw-resume-test-'));
  const dir=join(parent,'fixture');
  const flags=['--layout','P07','--minutes','4','--seeds','17,41','--chunk-minutes','2',
    '--state-dir',dir,'--max-steps','1'];
  try{
    const initial=run(flags);
    assert.match(initial,/PARTIAL: 0\/2/);
    const marker=join(dir,'alw-longrun-fixture-v1.json');
    const first=JSON.parse(readFileSync(marker,'utf8'));
    assert.equal(first.layoutRevision,'P07');
    assert.equal(first.checkpoints['17'].elapsed,2);
    assert.match(first.codeFingerprint,/^[a-f0-9]{64}$/);
    const next=run([...flags,'--resume']);
    assert.match(next,/PARTIAL: 0\/2/);
    assert.equal(JSON.parse(readFileSync(marker,'utf8')).checkpoints['17'].elapsed,2);
    assert.equal(JSON.parse(readFileSync(marker,'utf8')).checkpoints['41'].elapsed,2);
    const complete=run([...flags.slice(0,-2),'--max-steps','10','--resume']);
    assert.match(complete,/PASS: 2 test seeds x 4 simulation minutes/);
    const manifest=JSON.parse(readFileSync(marker,'utf8'));
    assert.equal(manifest.checkpoints['17'].elapsed,4);
    assert.equal(manifest.checkpoints['41'].elapsed,4);
    assert.match(manifest.checkpoints['17'].stateHash,/^[a-f0-9]{64}$/);
    assert.match(manifest.checkpoints['41'].stateHash,/^[a-f0-9]{64}$/);
    const repeated=run([...flags.slice(0,-2),'--max-steps','10','--resume']);
    assert.match(repeated,/PASS: 2 test seeds x 4 simulation minutes/);
    assert.equal(JSON.parse(readFileSync(marker,'utf8')).checkpoints['17'].stateHash,
      manifest.checkpoints['17'].stateHash);
    const overwrite=spawnSync(process.execPath,[script,...flags],{encoding:'utf8',timeout:10_000,
      env:{...process.env,NODE_NO_WARNINGS:'1'}});
    assert.notEqual(overwrite.status,0,'existing fixture cannot be silently replaced');
    assert.match(overwrite.stderr,/Refusing to overwrite existing fixture directory/);
    const mismatch=spawnSync(process.execPath,[script,'--minutes','5','--seeds','17,41',
      '--state-dir',dir,'--resume'],{encoding:'utf8',timeout:10_000,
      env:{...process.env,NODE_NO_WARNINGS:'1'}});
    assert.notEqual(mismatch.status,0,'resume must not silently change target');
    assert.match(mismatch.stderr,/Target duration mismatch/);
    const wrongLayout=spawnSync(process.execPath,[script,'--layout','P06',...flags.slice(2,-2),'--resume'],
      {encoding:'utf8',timeout:10_000,env:{...process.env,NODE_NO_WARNINGS:'1'}});
    assert.notEqual(wrongLayout.status,0,'resume must keep the same layout');
    assert.match(wrongLayout.stderr,/Layout mismatch/);
    const corrupt={...manifest,checkpoints:{...manifest.checkpoints,'17':{...manifest.checkpoints['17'],elapsed:999999}}};
    writeFileSync(marker,JSON.stringify(corrupt));
    const corruptResult=spawnSync(process.execPath,[script,...flags.slice(0,-2),'--resume'],
      {encoding:'utf8',timeout:10_000,env:{...process.env,NODE_NO_WARNINGS:'1'}});
    assert.notEqual(corruptResult.status,0,'corrupt checkpoint must be rejected');
    assert.match(corruptResult.stderr,/Invalid elapsed checkpoint/);
    const altered={...manifest,codeFingerprint:'0'.repeat(64)};
    writeFileSync(marker,JSON.stringify(altered));
    const runtimeMismatch=spawnSync(process.execPath,[script,...flags.slice(0,-2),'--resume'],
      {encoding:'utf8',timeout:10_000,env:{...process.env,NODE_NO_WARNINGS:'1'}});
    assert.notEqual(runtimeMismatch.status,0,'runtime mismatch must not be replayed silently');
    assert.match(runtimeMismatch.stderr,/Runtime changed since fixture creation/);
  }finally{
    rmSync(parent,{recursive:true,force:true});
  }
});
