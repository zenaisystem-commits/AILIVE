import test from 'node:test';
import assert from 'node:assert/strict';
import {createResourceMonitor} from './resource-monitor.mjs';
import {createStudioMenu} from './menu-server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const MiB=1048576;
function fixture(){let at=0,cpu=0,free=512,invalid=false;const m=createResourceMonitor({read:()=>invalid?null:{at,availableBytes:free*MiB,studioRssBytes:64*MiB,cpu:{user:cpu,system:0}}});return {m,step:(mb=free,ms=5000)=>{free=mb;at+=ms;cpu+=ms*100;return m.sample();},invalid:()=>{invalid=true;return m.sample();}};}
test('short pressure spike does not pause; sustained pressure pauses; hysteresis resumes',()=>{const {step}=fixture();assert.equal(step(512).state,'normal');assert.equal(step(100).state,'watch');assert.equal(step(512).backgroundPaused,false);step(100);step(100);assert.equal(step(100).backgroundPaused,true);for(let i=0;i<5;i++)assert.equal(step(300).backgroundPaused,true);step(512);step(512);assert.equal(step(512).backgroundPaused,false);});
test('CPU is measured against one core; long suspension is not counted as lag',()=>{const {step}=fixture();step();assert.equal(step().studioCpuPercent,10);assert.equal(step(512,100000).delayMs,null);assert.equal(step(512,6500).state,'watch');step(512,6500);assert.equal(step(512,6500).backgroundPaused,true);});
test('missing telemetry is unknown and cannot clear an existing pause',()=>{const {step,invalid}=fixture();step(100);step(100);step(100);const r=invalid();assert.equal(r.state,'unknown');assert.equal(r.availableBytes,null);assert.equal(r.backgroundPaused,true);});
test('resource status exposed only via authenticated Studio API; snapshots are isolated',async t=>{const root=mkdtempSync(join(tmpdir(),'alw-resources-'));const {m,step}=fixture();step();const snapshot=m.snapshot();snapshot.state='fake';assert.notEqual(m.snapshot().state,'fake');const menu=await createStudioMenu({root,home:root,env:{},resourceMonitor:m});t.after(async()=>{menu.close();if(menu.server.listening)await new Promise(r=>menu.server.once('close',r));rmSync(root,{recursive:true,force:true});});assert.equal((await fetch(menu.url+'/api/status')).status,401);const r=await (await fetch(menu.url+'/api/status',{headers:{Authorization:'Bearer '+menu.token}})).json();assert.equal(r.resources.studioRssBytes,64*MiB);assert.equal(r.resources.availableBytes,512*MiB);});
test('background worker waits under pressure and resumes without user interaction',async t=>{
 const {saveResearch}=await import('./research-store.mjs');const root=mkdtempSync(join(tmpdir(),'alw-pressure-jobs-'));const {m,step}=fixture();step(100);step(100);step(100);
 const item=saveResearch(root,{id:null,revision:0,source:null,fields:{title:'Beobachtung',kind:'observation',priority:'normal',status:'open',notes:'Test',reproduction:'',nextStep:'',outcome:''}});
 const menu=await createStudioMenu({root,home:root,env:{},resourceMonitor:m,resourcePollMs:60000});t.after(async()=>{menu.close();if(menu.server.listening)await new Promise(r=>menu.server.once('close',r));rmSync(root,{recursive:true,force:true});});
 const api=async data=>{const r=await fetch(menu.url+'/api/research-jobs',{method:data?'POST':'GET',headers:{Authorization:'Bearer '+menu.token,...(data?{Origin:menu.url,'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});assert.equal(r.status,200);return r.json();};
 let j=(await api({action:'create',researchId:item.id,researchRevision:item.revision})).jobs[0];await api({action:'resume',id:j.id,revision:j.revision});await new Promise(r=>setTimeout(r,2300));assert.equal((await api()).jobs[0].results.length,0);
 step(512);step(512);step(512);const deadline=Date.now()+6000;do{await new Promise(r=>setTimeout(r,100));j=(await api()).jobs[0];}while(j.results.length===0&&Date.now()<deadline);assert.ok(j.results.length>0);
});
