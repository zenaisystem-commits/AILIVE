import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const script=new URL('./verify-long-run.mjs',import.meta.url).pathname;
const args=['--minutes','4320','--seeds','17,41,73','--chunk-minutes','1'];
function run(extra){return spawnSync(process.execPath,[script,...args,...extra],{encoding:'utf8',timeout:30000});}
test('bounded budget 3 advances exactly one segment per seed and resumes',()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-fairness-'));
  try{
    const first=run(['--state-dir',join(dir,'fixture'),'--max-steps','3']);
    assert.equal(first.status,0,first.stderr);
    let marker=JSON.parse(readFileSync(join(dir,'fixture','alw-longrun-fixture-v1.json')));
    assert.deepEqual(Object.fromEntries(Object.entries(marker.checkpoints).map(([k,v])=>[k,v.elapsed])),{'17':1,'41':1,'73':1});
    const second=run(['--state-dir',join(dir,'fixture'),'--resume','--max-steps','3']);
    assert.equal(second.status,0,second.stderr);
    marker=JSON.parse(readFileSync(join(dir,'fixture','alw-longrun-fixture-v1.json')));
    assert.deepEqual(Object.fromEntries(Object.entries(marker.checkpoints).map(([k,v])=>[k,v.elapsed])),{'17':2,'41':2,'73':2});
    const verify=run(['--state-dir',join(dir,'fixture'),'--resume','--verify-only']);
    assert.equal(verify.status,0,verify.stderr);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('bounded multi-seed run can complete multiple fair sweeps within ONE invocation',()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-fair-multi-sweep-'));
  const fixture=join(dir,'fixture');
  try{
    const attempt=spawnSync(process.execPath,[script,'--minutes','8','--seeds','17,41',
      '--chunk-minutes','2','--state-dir',fixture,'--max-steps','4'],
      {encoding:'utf8',timeout:30000});
    assert.equal(attempt.status,0,attempt.stderr);
    assert.match(attempt.stdout,/PARTIAL: 0\/2/);
    const marker=JSON.parse(readFileSync(join(fixture,'alw-longrun-fixture-v1.json')));
    assert.equal(marker.checkpoints['17'].elapsed,4);
    assert.equal(marker.checkpoints['41'].elapsed,4);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
