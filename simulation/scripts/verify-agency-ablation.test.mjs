import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const executable=fileURLToPath(new URL('./verify-agency-ablation.mjs',import.meta.url));
test('existing decision-gate ablation is isolated, offline and survives a cold SQLite restart',()=>{
 const out=execFileSync(process.execPath,[executable,'--minutes','3','--seeds','17'],
  {encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024});
 const report=JSON.parse(out);
 assert.equal(report.status,'PASS');
 assert.equal(report.productionWorldUntouched,true);
 const [normal,open,pilot]=report.comparisons[0].arms;
 assert.deepEqual([normal.mode,open.mode,pilot.mode],
  ['CURRENT_AUTO','OPEN_NO_PILOT','OPEN_WITH_EXISTING_PILOT']);
 assert.equal(normal.result.governmentEstablished,true);
 assert.equal(open.result.governmentEstablished,false);
 assert.equal(pilot.result.governmentEstablished,false);
 assert.equal(normal.result.pilotRegistered,0);
 assert.equal(open.result.pilotRegistered,0);
 for(const arm of [normal,open,pilot]){
  assert.equal(arm.verified,true);assert.equal(arm.restarted,true);
  assert.match(arm.stateHash,/^[0-9a-f]{64}$/);
  assert.equal(arm.result.simMinute-arm.initial.simMinute,3);
  const m=arm.measurement;
  assert.ok(Number.isFinite(m.cpuMsPerSimMinute)&&m.cpuMsPerSimMinute>=0);
  assert.equal(m.storageDeltaBytes,m.storageAfterBytes-m.storageBeforeBytes);
  assert.equal(m.journalEventDelta,arm.result.worldVersion-arm.initial.worldVersion);
  assert.equal(m.dispatch.requestedMinutes,3);
  assert.ok(m.dispatch.phases.length>0);
 }
});
