import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {admitHttpRequest} from './http-authority.mjs';
import {createSandboxServer} from './server.mjs';
import {prepareAlphaSave} from './alpha-home-save.mjs';
import {alphaHomeOptions,ALPHA_HOME_ID} from './alpha-home-profile.mjs';
const token='operator-test-token-123456789',mindToken='mind-test-token-1234567890123456789';
function admit(method,target,credential,observationOnly=true,extra={},offlineClockControl=false){return admitHttpRequest({method,target,headers:{host:'127.0.0.1:4242',...(credential?{authorization:'Bearer '+credential}:{}),...extra},port:4242,token,mindToken,observationOnly,offlineClockControl});}
function call(port,path,method='GET',credential,body){return new Promise((resolve,reject)=>{
 const req=http.request({hostname:'127.0.0.1',port,path,method,headers:{...(credential?{Authorization:'Bearer '+credential}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})}},res=>{let text='';res.on('data',x=>text+=x);res.on('end',()=>{try{resolve({status:res.statusCode,data:JSON.parse(text)});}catch(e){reject(e);}});});req.on('error',reject);req.end(body);
});}
test('method and credential matrix',()=>{
 for(const path of ['/api/cognition/perceive','/api/cognition/opportunities','/api/cognition/recall','/api/cognition/claims']){assert.equal(admit('GET',path,mindToken).role,'mind');assert.equal(admit('POST',path,mindToken).status,403);assert.equal(admit('GET',path).status,401);}
 for(const path of ['/api/cognition/heartbeat','/api/cognition/intent','/api/cognition/record']){assert.equal(admit('POST',path,mindToken).role,'mind');assert.equal(admit('GET',path,mindToken).status,403);assert.equal(admit('POST',path,token).status,403);}
 for(const path of ['/api/advance','/api/clock','/api/local/move','/api/life/open','/api/residency/vote','/api/cognition/speak','/api/unknown']){assert.equal(admit('POST',path,mindToken).status,403);assert.equal(admit('POST',path,token).status,403);assert.equal(admit('POST',path,token,false).role,'operator');assert.equal(admit('POST',path,null,false).status,401);}
 assert.equal(admit('GET','/api/state').role,'anonymous');assert.equal(admit('GET','/api/state',mindToken).status,403);assert.equal(admit('GET','/api/verify',token).role,'operator');assert.equal(admit('GET','/api/verify').status,401);
});
test('canonical targets, host and origin',()=>{
 for(const path of ['http://127.0.0.1:4242/api/state','//','//evil.invalid/api/state','/api/../api/state','/api/%2e%2e/api/state','/api/%73tate','/api\\state','/api/state#x'])assert.equal(admit('GET',path,token).error,'INVALID_PATH',path);
 assert.equal(admit('GET','/api/events?after=0').url.searchParams.get('after'),'0');assert.equal(admit('GET','/api/state',null,true,{host:'evil.invalid'}).error,'HOST_NOT_ALLOWED');assert.equal(admit('GET','/api/state',null,true,{origin:'https://evil.invalid'}).error,'ORIGIN_NOT_ALLOWED');
});
test('offline clock grants exactly two same-origin POST requests to the local operator',()=>{
 const origin={origin:'http://127.0.0.1:4242'};
 for(const path of ['/api/clock','/api/advance']){
  assert.equal(admit('POST',path,token,true,origin,true).role,'operator');
  assert.equal(admit('POST',path,undefined,true,origin,true).status,401);
  assert.equal(admit('POST',path,mindToken,true,origin,true).error,'MIND_SCOPE_DENIED');
  assert.equal(admit('POST',path,token,true,{},true).error,'ORIGIN_NOT_ALLOWED');
  assert.equal(admit('POST',path,token,true,{origin:'https://example.invalid'},true).error,'ORIGIN_NOT_ALLOWED');
  assert.equal(admit('POST',path+'?extra=1',token,true,origin,true).error,'OBSERVATION_READ_ONLY');
  assert.equal(admit('PUT',path,token,true,origin,true).error,'OBSERVATION_READ_ONLY');
 }
 assert.equal(admit('POST','/api/local/move',token,true,origin,true).error,'OBSERVATION_READ_ONLY');
 assert.throws(()=>createSandboxServer({autoTickMs:1000,offlineClockControl:true}),/INVALID_OFFLINE_CLOCK_MODE/);
 assert.throws(()=>createSandboxServer({autoTickMs:1000,observationOnly:true,alphaHomeProfile:ALPHA_HOME_ID,token,observationMindToken:mindToken,offlineClockControl:true}),/INVALID_OFFLINE_CLOCK_MODE/);
});
test('real observation host: denied routes never mutate journal',async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-http-authority-'));let app;
 try{const {db}=prepareAlphaSave(root);app=createSandboxServer({databaseFile:db,port:0,token,observationMindToken:mindToken,observationOnly:true,autoTickMs:600000,alphaHomeProfile:ALPHA_HOME_ID,...alphaHomeOptions()});const port=await app.start();const before=app.world.frame().worldVersion;
 for(const cred of [undefined,token,mindToken])for(const path of ['/api/advance','/api/local/move','/api/life/open','/api/residency/vote','/api/cognition/speak','/api/property/action'])assert.equal((await call(port,path,'POST',cred,'{}')).status,403,path);
 assert.equal((await call(port,'/api/state')).status,200);assert.equal((await call(port,'/api/cognition/perceive','GET',mindToken)).status,200);assert.equal((await call(port,'/api/cognition/state','GET',mindToken)).status,403);
 for(const path of ['//','/api/../api/state','/api/%73tate'])assert.equal((await call(port,path,'GET',token)).status,400);
 assert.equal((await call(port,'/api/cognition/heartbeat','POST',mindToken,'null')).data.error,'INVALID_JSON');assert.equal((await call(port,'/api/cognition/heartbeat','POST',mindToken,'{"active":true}')).status,200);
 assert.equal(app.world.frame().worldVersion,before);assert.ok(app.world.verify().ok!==false);
 }finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}
});
test('isolated operator host preserves commands but rejects malformed JSON',async()=>{
 const app=createSandboxServer({port:0,token});try{const port=await app.start(),before=app.world.frame().worldVersion;
 for(const body of ['null','[]','1','"text"','{'])assert.equal((await call(port,'/api/advance','POST',token,body)).data.error,'INVALID_JSON');
 assert.equal((await call(port,'/api/reset','POST',token,'{}')).status,404);assert.equal((await call(port,'/api/advance','POST',undefined,'{}')).status,401);assert.equal(app.world.frame().worldVersion,before);
 assert.equal((await call(port,'/api/advance','POST',token,JSON.stringify({minutes:1,expectedVersion:before}))).status,200);assert.ok(app.world.frame().worldVersion>before);
 }finally{await app.stop();}
});

test('all browser ES module imports in dashboard are admitted without auth and registered in server.mjs and server.py',()=>{
 const dashDir=resolve(dirname(fileURLToPath(import.meta.url)),'../../dashboard');
 const serverSrc=readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'./server.mjs'),'utf8');
 const serverPySrc=readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'../../web-preview/backend/server.py'),'utf8');
 const importRe=/\bimport\s+(?:[^'"]*from\s+)?['"](\.[^'"]+)['"]/g;
 const entryFiles=readdirSync(dashDir).filter(f=>/\.(?:js|mjs)$/.test(f)&&!f.endsWith('.test.mjs'));
 const requiredPaths=new Set(['/','/dashboard.js','/editor.js']);
 for(const f of entryFiles){
  const src=readFileSync(join(dashDir,f),'utf8');
  for(const m of src.matchAll(importRe)){
   const rel=m[1].replace(/^\.\//,'/');
   requiredPaths.add(rel);
  }
 }
 for(const p of requiredPaths){
  assert.equal(admit('GET',p).role,'anonymous',`anonymous browser GET must be admitted for ${p}`);
  if(!p.startsWith('/render/')){
   assert.ok(serverSrc.includes(`'${p}'`),`server.mjs static allowlist must include ${p}`);
   if(p!=='/')assert.ok(serverPySrc.includes(`"${p.slice(1)}"`),`server.py DASHBOARD_ASSETS must include ${p.slice(1)}`);
  }else{
   const mod=p.slice('/render/'.length);
   assert.ok(serverSrc.includes(`'${mod}'`),`server.mjs RENDER_ASSETS must include ${mod}`);
   assert.ok(serverPySrc.includes(`"${mod}"`),`server.py RENDER_ASSETS must include ${mod}`);
  }
 }
 assert.equal(admit('GET','/api/expansion/diagnostics').role,'anonymous');
});
