import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const script=new URL('./verify-long-run.mjs',import.meta.url).pathname;
function run(args){return spawnSync(process.execPath,[script,...args],{encoding:'utf8',timeout:25000});}
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');

test('a canonical audit is reused in the manifest without accepting a false checkpoint digest', {timeout:50000},()=>{
  const root=mkdtempSync(join(tmpdir(),'alw-one-audit-'));
  const stateDir=join(root,'fixture');
  const flags=['--layout','P07','--minutes','3','--seeds','17','--chunk-minutes','1','--state-dir',stateDir];
  const marker=join(stateDir,'alw-longrun-fixture-v1.json');
  const sqlite=join(stateDir,'seed-17.sqlite');
  try {
    const initial=run([...flags,'--max-steps','1']);
    assert.equal(initial.status,0,initial.stderr);
    const before=JSON.parse(readFileSync(marker,'utf8'));
    assert.equal(before.checkpoints['17'].elapsed,1);
    assert.match(before.checkpoints['17'].stateHash,/^[a-f0-9]{64}$/);
    const {foodLiveness}=before.checkpoints['17'];
    assert.equal(foodLiveness.simMinute,481);
    assert.equal(Object.keys(foodLiveness.residents).length,6);
    assert.ok(foodLiveness.residents.nora.hunger>=foodLiveness.hungerThreshold);
    const safeMarker=readFileSync(marker);
    const safeJournal=digest(sqlite);

    const forged=structuredClone(before);
    forged.checkpoints['17'].stateHash='0'.repeat(64);
    writeFileSync(marker,JSON.stringify(forged));
    const negative=run([...flags,'--resume','--verify-only']);
    assert.notEqual(negative.status,0,'forged marker cannot be accepted');
    assert.match(negative.stderr,/Fixture digest mismatch/);
    assert.equal(digest(sqlite),safeJournal,'rejected verification cannot modify the journal');

    writeFileSync(marker,safeMarker);
    const verify=run([...flags,'--resume','--verify-only']);
    assert.equal(verify.status,0,verify.stderr);
    assert.match(verify.stdout,/seed=17 journal minute=1\/3/);
    assert.equal(digest(sqlite),safeJournal,'verify-only must remain read-only');
    const next=run([...flags,'--resume','--max-steps','1']);
    assert.equal(next.status,0,next.stderr);
    const after=JSON.parse(readFileSync(marker,'utf8'));
    assert.equal(after.checkpoints['17'].elapsed,2);
    assert.equal(after.checkpoints['17'].foodLiveness.simMinute,482);
    assert.notEqual(after.checkpoints['17'].stateHash,before.checkpoints['17'].stateHash);
  }finally {rmSync(root,{recursive:true,force:true});}
});
