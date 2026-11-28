import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepareAlphaSave,alphaManifest,alphaMarkerName} from '../simulation/sandbox-web/alpha-home-save.mjs';
import {supervise} from './alpha-watchdog.mjs';
import {ProjectIntelligence} from './developer-agent/project-intelligence.mjs';
import {AlphaResearchAgent} from './developer-agent/alpha-research-agent.mjs';
function fixture(t){const root=mkdtempSync(join(tmpdir(),'alw-hardening-'));t.after(()=>rmSync(root,{recursive:true,force:true}));return root;}
test('empty directory and marker-only initialization can recover without deleting data',t=>{
 const root=fixture(t),dir=join(root,'simulation/data/alpha-home-v1');mkdirSync(dir,{recursive:true});
 assert.equal(prepareAlphaSave(root).create,true);const marker=join(dir,alphaMarkerName),original=readFileSync(marker);
 assert.equal(prepareAlphaSave(root).create,true);assert.deepEqual(readFileSync(marker),original);
 writeFileSync(join(dir,'.alw-world-checkpoint.key'),Buffer.alloc(48));assert.equal(prepareAlphaSave(root).create,true);
 writeFileSync(join(dir,'world.sqlite'),'existing');assert.equal(prepareAlphaSave(root).create,false);assert.equal(readFileSync(join(dir,'world.sqlite'),'utf8'),'existing');
});
test('ambiguous partial database, missing marker and symlink fail closed',t=>{
 const root=fixture(t),dir=join(root,'simulation/data/alpha-home-v1');mkdirSync(dir,{recursive:true});
 writeFileSync(join(dir,'world.sqlite-wal'),'evidence');assert.throws(()=>prepareAlphaSave(root),/ALPHA_INCOMPLETE_SAVE/);
 writeFileSync(join(dir,alphaMarkerName),JSON.stringify(alphaManifest()));assert.throws(()=>prepareAlphaSave(root),/ALPHA_INCOMPLETE_SAVE/);
 assert.equal(readFileSync(join(dir,'world.sqlite-wal'),'utf8'),'evidence');
 rmSync(join(dir,'world.sqlite-wal'));symlinkSync('/dev/null',join(dir,'world.sqlite'));assert.throws(()=>prepareAlphaSave(root),/ALPHA_UNSAFE_FILE/);
});
test('large JS and TypeScript are bounded read-only evidence, never patch targets',async t=>{
 const root=fixture(t);mkdirSync(join(root,'src'));mkdirSync(join(root,'logs'));
 const large='// padding line\n'.repeat(3500)+'export const ERROR = "HEARTBEAT_TIMEOUT";\n';
 writeFileSync(join(root,'src/large.mjs'),large);writeFileSync(join(root,'src/core.ts'),'export const ERROR: string = "HEARTBEAT_TIMEOUT";\n');
 const index=new ProjectIntelligence(root,join(root,'logs/index.json'));index.refresh();
 const x=index.readSource('src/large.mjs',{code:'HEARTBEAT_TIMEOUT'});assert.equal(x.editable,false);assert.match(x.source,/HEARTBEAT_TIMEOUT/);assert.ok(Buffer.byteLength(x.source)<=16000);assert.ok(x.startLine>1);
 assert.equal(index.readSource('src/core.ts').editable,false);
 const agent=new AlphaResearchAgent({root,directory:join(root,'logs/run'),client:{isAvailable:()=>true,complete:async(_m,_s,p)=>{const prompt=JSON.parse(p);assert.deepEqual(prompt.event.metrics,{rssBytes:1234,heartbeatAgeMs:567});const c=prompt.candidates.find(x=>x.target==='src/large.mjs');assert.equal(c.editable,false);return {content:JSON.stringify({target:c.target,diagnosis:'hypothesis',testPlan:'test',edit:{before:'export const ERROR',after:'export const OTHER'}})};}}});
 const result=await agent.handle({code:'HEARTBEAT_TIMEOUT',metrics:{rssBytes:1234,heartbeatAgeMs:567,raw:'must not be forwarded'}});assert.equal(result.error,'READ_ONLY_SOURCE');assert.equal(readFileSync(join(root,'src/large.mjs'),'utf8'),large);
});
test('stuck sidecar cannot keep supervisor alive indefinitely',async t=>{
 const root=fixture(t),entry=join(root,'world.mjs'),developerEntry=join(root,'agent.mjs');
 writeFileSync(entry,`process.send({channel:'alw-observation-v1',phase:'sample',minute:1,version:2});setTimeout(()=>{process.send({channel:'alw-observation-v1',phase:'shutdown'});setTimeout(()=>process.exit(0),30)},100);`);
 writeFileSync(developerEntry,`process.on('disconnect',()=>{});process.on('SIGTERM',()=>{});setInterval(()=>{},100);`);
 const at=Date.now();const result=await supervise({root,entry,args:[],developerEntry,developerEnabled:true,developerGraceMs:100,pollMs:20,startupMs:2000});assert.equal(result.code,0);assert.ok(Date.now()-at<2500);assert.equal(JSON.parse(readFileSync(join(result.directory,'status.json'),'utf8')).developerProcess,'forced');
});

test('claimed clean exit with contradictory final checkpoint is rejected',async t=>{
 const root=fixture(t),entry=join(root,'world.mjs'),obs=join(root,'logs/alpha-observation/run-fixture');mkdirSync(obs,{recursive:true});
 const rows=[{kind:'SESSION_START'},{kind:'SAMPLE',simMinute:2,worldVersion:3},{kind:'SESSION_END',reason:'operator_stop',simMinute:2,worldVersion:3}];writeFileSync(join(obs,'part-000001.jsonl'),rows.map((r,i)=>JSON.stringify({format:1,sequence:i+1,...r})).join('\n')+'\n');
 writeFileSync(entry,`const send=(phase,data)=>process.send({channel:'alw-observation-v1',phase,...data});send('sample',{minute:1,version:2,observationDirectory:${JSON.stringify(obs)}});setTimeout(()=>{send('shutdown',{});send('final',{minute:2,version:3,checkpointVersion:2,clean:true});setTimeout(()=>process.exit(0),20)},50);`);
 const r=await supervise({root,entry,args:[],developerEnabled:false,startupMs:2000,pollMs:20});assert.equal(r.code,1);assert.equal(r.reason,'FINAL_STATE_UNVERIFIED');assert.equal(JSON.parse(readFileSync(join(r.directory,'abschluss.json'),'utf8')).supervisor.clean,false);
});
