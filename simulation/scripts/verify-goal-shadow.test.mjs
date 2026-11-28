import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const executable=fileURLToPath(new URL('./verify-goal-shadow.mjs',import.meta.url));

test('P07 goal shadow is read-only, restart-stable and has referenced options only',()=>{
 const output=execFileSync(process.execPath,[executable,'--minutes','2','--seeds','17'],{
  encoding:'utf8',timeout:25_000});
 const report=JSON.parse(output.trim().split('\n').at(-1));
 assert.equal(report.status,'PASS');
 assert.equal(report.mode,'SHADOW_NO_AUTONOMY_CLAIM');
 assert.equal(report.results.length,1);
 assert.equal(report.results[0].observations,18);
 assert.match(report.results[0].hash,/^[a-f0-9]{64}$/);
 assert.ok(Object.values(report.results[0].goals).some(count=>count>0));
});
