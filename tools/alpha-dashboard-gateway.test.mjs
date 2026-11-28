import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync,cpSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,relative,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {createDashboardGateway} from './alpha-dashboard-gateway.mjs';
const token='gateway-local-test-token-123456',headers={Authorization:'Bearer '+token};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const root=resolve(import.meta.dirname,'..');
test('gateway rejects cross-origin, non-loopback host, writes, missing token; fixed proxy destination; recovery after disconnect',async t=>{
 const tmp=mkdtempSync(join(tmpdir(),'alw-gateway-'));t.after(()=>rmSync(tmp,{recursive:true,force:true}));const dir=join(tmp,'logs','alpha-watchdog','run-abc123');mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'status.json'),JSON.stringify({phase:'running',minute:10,updatedAt:new Date().toISOString()}));
 let seen;const child=createServer((req,res)=>{seen=req.headers;res.end('world');});await new Promise(r=>child.listen(0,'127.0.0.1',r));t.after(()=>{child.close();child.closeAllConnections();});
 const g=await createDashboardGateway({root:tmp,port:0,token,gemini:true});t.after(()=>g.close());g.attach(dir);const url=`http://127.0.0.1:${g.port}`;assert.match(await fetch(url).then(r=>r.text()),/Betriebsdiagnose/);assert.equal((await fetch(url+'/api/alpha/operations')).status,401);assert.equal((await fetch(url,{headers:{Origin:'https://evil.invalid'}})).status,403);assert.equal((await fetch(url,{method:'POST',headers})).status,403);
 g.ready(child.address().port);assert.equal(await fetch(url,{headers:{...headers,Cookie:'secret'}}).then(r=>r.text()),'world');assert.equal(seen.authorization,headers.Authorization);assert.equal(seen.cookie,undefined);await fetch(url,{headers:{Authorization:'Bearer wrong'}});assert.equal(seen.authorization,undefined);
 g.budget({model:'gemini-3.1-flash-lite',daily:60,dayMicro:50000,monthMicro:1000000,day:{calls:1,micro:70},month:{calls:1,micro:70}});g.end();writeFileSync(join(dir,'status.json'),JSON.stringify({phase:'ended',reason:'CHILD_EXIT_ERROR',minute:10,updatedAt:new Date().toISOString()}));writeFileSync(join(dir,'abschluss.json'),JSON.stringify({supervisor:{reason:'CHILD_EXIT_ERROR',clean:false},observation:{status:'PARTIAL_OR_ERROR',samples:2,private:'SECRET'}}));
 const data=await fetch(url+'/api/alpha/operations',{headers}).then(r=>r.json());assert.equal(data.operations.run.phase,'ended');assert.equal(data.operations.run.fresh,false);assert.equal(data.operations.report.clean,false);assert.equal(data.operations.report.samples,2);assert.equal(data.operations.gemini.day.microUSD,70);assert.doesNotMatch(JSON.stringify(data),/SECRET/);assert.equal((await fetch(url+'/api/state')).status,503);assert.match(await fetch(url).then(r=>r.text()),/Betriebsdiagnose/);assert.match(await fetch(url+'/recovery.js').then(r=>r.text()),/sessionStorage/);
});
test('real public launcher survives a killed world, retains diagnostics at the same URL, and resumes the saved world', {timeout:90000},async()=>{
 const tmp=mkdtempSync(join(tmpdir(),'alw-gateway-live-')),target=join(tmp,'app');let child;
 try{cpSync(root,target,{recursive:true,filter:p=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|test-reports|data|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,p))&&!p.endsWith('.env.local')});
 const env={...process.env,HOME:tmp,ALW_SANDBOX_PORT:'0',ALW_SIM_TOKEN:token,ALW_OPEN_BROWSER:'0',ALW_AUTO_TICK_MS:'200',GEMINI_API_KEY:'',RADIUM_API_KEY:''};
 async function start(){let output='',ended=false;child=spawn('bash',['Starten.command','--offline'],{cwd:target,env,stdio:['ignore','pipe','pipe']});child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>output+=x);const done=new Promise(r=>child.once('close',(code,signal)=>{ended=true;r({code,signal});}));for(let i=0;i<300;i++){const p=/Oberflaeche: http:\/\/127\.0\.0\.1:(\d+)/.exec(output)?.[1];if(p)return {url:'http://127.0.0.1:'+p,done};if(ended)throw Error(output);await wait(100);}throw Error(output);}
 const first=await start();const get=path=>fetch(first.url+path,{headers}).then(r=>r.json());const state=await get('/api/state');assert.equal(state.world.residents.length,6);let later=state;for(let i=0;i<50&&later.world.simMinute<=state.world.simMinute;i++){await wait(100);later=await get('/api/state');}assert.ok(later.world.simMinute>state.world.simMinute);
 const runs=join(target,'logs','alpha-watchdog'),dir=join(runs,readdirSync(runs)[0]);const pid=readFileSync(join(dir,'watchdog.jsonl'),'utf8').trim().split('\n').map(JSON.parse).find(x=>x.kind==='CHILD_STARTED').pid;process.kill(pid,'SIGKILL');
 let d;for(let i=0;i<150;i++){d=(await get('/api/alpha/operations')).operations;if(d.run.phase==='ended'&&d.report&&d.developer.process==='ended')break;await wait(100);}assert.equal(d.run.reason,'CHILD_EXIT_ERROR');assert.equal(d.report.clean,false);assert.equal(d.developer.process,'ended');assert.ok(d.developer.incidents.some(i=>i.code==='CHILD_EXIT_ERROR'));assert.equal((await fetch(first.url+'/api/state')).status,503);assert.match(await fetch(first.url).then(r=>r.text()),/Betriebsdiagnose/);assert.equal(child.exitCode,null);child.kill('SIGTERM');assert.equal((await first.done).code,1);child=null;
 const second=await start();const restored=await fetch(second.url+'/api/state').then(r=>r.json());assert.ok(restored.world.simMinute>=later.world.simMinute);assert.equal(restored.world.residents.length,6);child.kill('SIGTERM');assert.equal((await second.done).code,0);child=null;
 }finally{if(child&&child.exitCode===null&&child.signalCode===null){const done=new Promise(r=>child.once('close',r));child.kill('SIGTERM');await done;}rmSync(tmp,{recursive:true,force:true});}
});

test('hosted bridge requires separate credential and denies private routes even with it',async t=>{
 const bridgeToken='b'.repeat(64),bridge={Authorization:'Bearer '+bridgeToken};let seen=[];
 const child=createServer((req,res)=>{seen.push(req.headers);res.end('world');});await new Promise(r=>child.listen(0,'127.0.0.1',r));t.after(()=>{child.close();child.closeAllConnections();});
 const g=await createDashboardGateway({root,port:0,token,bridgeToken});t.after(()=>g.close());g.ready(child.address().port);const url=`http://127.0.0.1:${g.port}`;
 assert.equal((await fetch(url+'/api/state')).status,401);assert.equal((await fetch(url+'/api/state',{headers})).status,401);
 for(const p of ['/','/recovery.js','/api/alpha/operations','/api/water/state','/api/cognition','/api/advance','/api/state?after=0','/api/events?after=x','/api/events?after=0&after=1','/api/%73tate'])assert.equal((await fetch(url+p,{headers:bridge})).status,403,p);
 assert.equal((await fetch(url+'/api/state',{method:'POST',headers:bridge})).status,403);assert.equal(seen.length,0);
 for(const p of ['state','events?after=0','health','clock'])assert.equal(await fetch(url+'/api/'+p,{headers:{...bridge,Cookie:'secret'}}).then(r=>r.text()),'world');
 assert.equal(seen.length,4);assert.ok(seen.every(h=>!h.authorization&&!h.cookie));
});

test('bridge credentials cannot reuse the operator secret or a weak value',async()=>{
 const strong='a'.repeat(64);
 for(const bridgeToken of [strong,'short',123])await assert.rejects(createDashboardGateway({root,port:0,token:strong,bridgeToken}),/INVALID_BRIDGE_TOKEN/);
 for(const extra of [{gemini:true},{bridgeToken:'b'.repeat(64)}]){
  await assert.rejects(createDashboardGateway({root,port:0,token:strong,offlineClockControl:true,...extra}),/INVALID_OFFLINE_CLOCK_MODE/);
 }
});
