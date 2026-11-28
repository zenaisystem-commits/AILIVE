import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {supervise} from './alpha-watchdog.mjs';
const send="process.send({channel:'alw-observation-v1',phase:'sample',minute:1,version:2});";
async function run(code,overrides={}){
 const root=mkdtempSync(join(tmpdir(),'alw-watchdog-'));const entry=join(root,'fixture.mjs');writeFileSync(entry,code);
 try{const result=await supervise({root,entry,args:[],startupMs:1000,heartbeatMs:250,progressMs:500,shutdownMs:500,killGraceMs:1000,pollMs:20,...overrides});
  const records=readFileSync(join(result.directory,'watchdog.jsonl'),'utf8').trim().split('\n').map(JSON.parse);assert.deepEqual(records.map(r=>r.sequence),records.map((_,i)=>i+1));return {result,records,status:JSON.parse(readFileSync(join(result.directory,'status.json'),'utf8'))};
 }finally{rmSync(root,{recursive:true,force:true});}
}
test('clean shutdown preserves independent evidence',async()=>{
 const {result,records}=await run(send+"setTimeout(()=>{process.send({channel:'alw-observation-v1',phase:'shutdown'});setTimeout(()=>process.exit(0),30)},60)");
 assert.equal(result.code,0);assert.equal(result.reason,'CHILD_CLOSED');assert.ok(records.some(r=>r.kind==='READY'));assert.ok(records.some(r=>r.kind==='SHUTDOWN'));
});
test('frozen child is terminated after missed heartbeat; no restart',async()=>{
 const {result,records}=await run(send+"process.on('SIGTERM',()=>{});setTimeout(()=>{while(true){}},30)");
 assert.equal(result.code,1);assert.equal(result.reason,'HEARTBEAT_TIMEOUT');assert.equal(result.signal,'SIGKILL');assert.equal(records.filter(r=>r.kind==='START').length,1);assert.ok(records.some(r=>r.kind==='FORCE_KILL'));
});
test('responsive child without simulation progress is stopped distinctly',async()=>{
 const {result}=await run(`process.on('SIGTERM',()=>process.exit(0));${send}setInterval(()=>{${send}},40);`);
 assert.equal(result.reason,'NO_SIMULATION_PROGRESS');assert.equal(result.code,1);assert.equal(result.childCode,0);
});
test('a deliberate offline pause resets the progress deadline on resume',async()=>{
 const code=`
 let running=false;
 const sample=()=>process.send({channel:'alw-observation-v1',phase:'sample',minute:1,version:2,clockRunning:running});
 process.on('SIGTERM',()=>process.exit(0));sample();setInterval(sample,30);
 setTimeout(()=>{running=true;sample();},600);
 `;
 const {result,records}=await run(code,{args:['--alpha-play'],progressMs:260});
 assert.equal(result.reason,'NO_SIMULATION_PROGRESS');
 const heartbeats=records.filter(record=>record.kind==='HEARTBEAT');
 assert.ok(heartbeats.length>=12);
 assert.ok(Date.parse(heartbeats.at(-1).time)-Date.parse(heartbeats[0].time)>=750);
});
test('a deliberate offline pause still needs a regular heartbeat',async()=>{
 const paused=send.replace('version:2','version:2,clockRunning:false');
 const {result}=await run(paused+'process.on("SIGTERM",()=>process.exit(0));setInterval(()=>{},50);',{args:['--alpha-play'],progressMs:100});
 assert.equal(result.reason,'HEARTBEAT_TIMEOUT');
});
test('startup without readiness and child error remain failed',async()=>{
 const stalled=await run('setInterval(()=>{},100)',{startupMs:250});assert.equal(stalled.result.reason,'STARTUP_TIMEOUT');
 const failed=await run('process.exit(7)');assert.equal(failed.result.reason,'CHILD_EXIT_ERROR');assert.equal(failed.result.childCode,7);
});
test('regressing heartbeat is rejected',async()=>{
 const {result}=await run(send+"setTimeout(()=>process.send({channel:'alw-observation-v1',phase:'sample',minute:0,version:1}),30);setInterval(()=>{},100)");assert.equal(result.reason,'HEARTBEAT_REGRESSION');
});
test('zero exit without readiness is not a successful run',async()=>{
 const {result}=await run('process.exit(0)');assert.equal(result.code,1);assert.equal(result.reason,'EXIT_BEFORE_READY');
});
test('critical disk space blocks launch without touching world',async()=>{
 const {result,records}=await run('throw Error("must not start")',{storageProbe:()=>10,storageStopBytes:20,storageWarnBytes:50});
 assert.equal(result.reason,'LOW_DISK_SPACE');assert.equal(result.code,1);assert.ok(!records.some(r=>r.kind==='CHILD_STARTED'));
});
test('disk reserve crossed during live run stops child without restart',async()=>{
 let probes=0;const {result,records}=await run(`process.on('SIGTERM',()=>process.exit(0));${send}setInterval(()=>{${send}},40);`,{storageProbe:()=>++probes<7?100:10,storagePollMs:100,storageStopBytes:20,storageWarnBytes:50});
 assert.equal(result.reason,'LOW_DISK_SPACE');assert.equal(result.code,1);assert.equal(records.filter(r=>r.kind==='CHILD_STARTED').length,1);
});
test('unexpected zero exit after readiness is a failure without shutdown handshake',async()=>{
 const {result}=await run(send+'setTimeout(()=>process.exit(0),30)');assert.equal(result.code,1);assert.equal(result.reason,'UNEXPECTED_CLEAN_EXIT');
});
test('RSS telemetry is sampled and peak stays monotonic',async()=>{
 const {result,records,status}=await run(`process.send({channel:'alw-observation-v1',phase:'sample',minute:1,version:2,rssBytes:100});setTimeout(()=>process.send({channel:'alw-observation-v1',phase:'sample',minute:2,version:3,rssBytes:50}),30);setTimeout(()=>{process.send({channel:'alw-observation-v1',phase:'shutdown'});setTimeout(()=>process.exit(0),30)},70)`);
 assert.equal(result.code,0);assert.deepEqual(records.filter(r=>r.kind==='HEARTBEAT').map(r=>r.rssBytes),[100,50]);assert.equal(status.worldRssBytes,50);assert.equal(status.peakRssBytes,100);
});
