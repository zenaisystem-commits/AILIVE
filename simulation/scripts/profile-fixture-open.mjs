#!/usr/bin/env node
/** Read-only-to-source cold-open profiler. Copies each fixture DB before opening it. */
import {copyFileSync,existsSync,mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {createSandboxServer} from '../sandbox-web/server.mjs';
const dir=process.argv[2];
if(!dir)throw new Error('Usage: node scripts/profile-fixture-open.mjs /absolute/fixture-directory');
const root=resolve(dir),marker=JSON.parse(readFileSync(join(root,'alw-longrun-fixture-v1.json'),'utf8'));
if(marker.format!=='alw-longrun-fixture-v1'||!Array.isArray(marker.seeds)||marker.seeds.length===0)throw new Error('Invalid fixture marker');
const results=[];
for(const seed of marker.seeds){
 const source=join(root,`seed-${seed}.sqlite`);
 if(!existsSync(source))throw new Error(`Missing journal seed=${seed}`);
 const scratch=mkdtempSync(join(tmpdir(),'alw-profile-'));
 let app;
 try{
  const target=join(scratch,'world.sqlite');copyFileSync(source,target);
  const start=performance.now();
  app=createSandboxServer({databaseFile:target,seed,port:0,token:'profile-fixture-token-123456'});
  const openMs=performance.now()-start;
  const audit=app.world.verify();
  const elapsed=app.world.snapshot({after:0,limit:1}).simMinute-480;
  const recorded=marker.checkpoints?.[String(seed)];
  if(recorded&&elapsed<recorded.elapsed)throw new Error(`Rollback seed=${seed}`);
  if(recorded&&elapsed===recorded.elapsed&&audit.stateHash!==recorded.stateHash)throw new Error(`Digest mismatch seed=${seed}`);
  results.push({seed,elapsed,markerElapsed:recorded?.elapsed??0,openMs:+openMs.toFixed(2),journalBytes:statSync(source).size,events:audit.events,heapUsedBytes:process.memoryUsage().heapUsed});
 }finally{if(app)await app.stop();rmSync(scratch,{recursive:true,force:true});}
}
console.log(JSON.stringify({status:'PASS',sourceUnmodified:true,results},null,2));
