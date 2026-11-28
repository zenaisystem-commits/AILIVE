import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,readdirSync,statSync,renameSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import http from 'node:http';
import {createStudioMenu} from './menu-server.mjs';
import {saveSetting} from '../alpha-local-settings.mjs';
import {defaultSettings} from './project-settings.mjs';
const root=resolve(import.meta.dirname,'../..'),wait=ms=>new Promise(r=>setTimeout(r,ms));
function client(url,token){return async(path,data,extra={})=>{const response=await fetch(url+path,{method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(data===undefined?{}:{'Content-Type':'application/json',Origin:url}),...extra},...(data===undefined?{}:{body:JSON.stringify(data)})});return {status:response.status,value:await response.json()};};}
async function until(get,condition,ms=30000){const end=Date.now()+ms;let value;while(Date.now()<end){value=await get();if(condition(value))return value;await wait(150);}throw Error('Timeout: '+JSON.stringify(value));}
test('Studio displays the current project release and rejects malformed version markup',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-menu-version-'));const menu=await createStudioMenu({root:dir,home:dir,env:{},launch:()=>{throw Error('MUST_NOT_SPAWN');}});t.after(()=>{menu.close();rmSync(dir,{recursive:true,force:true});});
 const page=async()=>{const r=await fetch(menu.url+'/');assert.equal(r.status,200);return r.text();};
 assert.match(await page(),/<span class="version">Entwicklung<\/span>/);
 writeFileSync(join(dir,'VERSION'),'Alpha 0.1 DEV70d18 — RC');assert.match(await page(),/<span class="version">DEV70d18<\/span>/);
 writeFileSync(join(dir,'VERSION'),'Alpha 0.1 RC1 — First Home');assert.match(await page(),/<span class="version">RC1<\/span>/);
 writeFileSync(join(dir,'VERSION'),'Alpha 0.1 RC1<script>');assert.match(await page(),/<span class="version">Entwicklung<\/span>/);
 writeFileSync(join(dir,'VERSION'),'Alpha 0.1 DEV70d18<script>');assert.match(await page(),/<span class="version">Entwicklung<\/span>/);
});
test('local menu: authentication, origin and host checks, fixed commands, settings and operating lock',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-menu-security-'));const menu=await createStudioMenu({root:dir,home:dir,env:{},launch:()=>{throw Error('MUST_NOT_SPAWN');}});t.after(()=>{menu.close();rmSync(dir,{recursive:true,force:true});});const api=client(menu.url,menu.token);
 const html=await fetch(menu.url);assert.equal(html.status,200);assert.match(await html.text(),/Deine lebendige Welt/);assert.match(html.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.equal((await fetch(menu.url+'/api/status')).status,401);assert.equal((await fetch(menu.url+'/api/lab')).status,401);assert.equal((await api('/api/lab',{kind:'repeat',minutes:2,id:null,revision:0},{Origin:'https://evil.example'})).status,403);assert.equal((await api('/api/lab',{kind:'repeat',minutes:2,id:null,revision:0})).value.error,'LAB_NO_WORLD');const catalog=await api('/api/lab');assert.equal(catalog.status,200);assert.ok(catalog.value.experiments.some(x=>x.id==='delivery-delay'));assert.equal((await api('/api/lab',{kind:'arbitrary',minutes:2,id:null,revision:0})).status,400);assert.equal((await api('/api/start',{action:'offline'},{Origin:'https://evil.example'})).status,403);assert.equal((await api('/api/start',{action:'offline'},{Origin:''})).status,403);const badHost=await new Promise((ok,fail)=>{const request=http.get(menu.url+'/api/status',{headers:{Host:'evil.example',Authorization:'Bearer '+menu.token}},r=>{r.resume();ok(r.statusCode);});request.on('error',fail);});assert.equal(badHost,403);assert.equal((await api('/api/start',{action:'constructor'})).status,400);assert.equal((await api('/api/start',{action:'offline',command:'anything'})).status,400);assert.equal((await api('/api/start',{action:'live'})).value.error,'NO_PROVIDER_CONFIGURED');assert.equal((await fetch(menu.url+'/../../.env')).status,401);
 const key='dummy-secret-not-returned';const saved=await api('/api/settings',{provider:'GEMINI',key});assert.equal(saved.status,200);assert.equal(saved.value.providers.GEMINI,'saved');assert.ok(!JSON.stringify(saved).includes(key));assert.equal(readFileSync(join(dir,'.ai-living-world','GEMINI'),'utf8'),key);assert.equal((await api('/api/settings',{provider:'RADIUM',key:'a b'})).status,400);assert.equal((await api('/api/settings',{provider:'QA',key:'no'})).status,400);assert.equal((await api('/api/settings',{provider:'GEMINI',key:null})).value.providers.GEMINI,'missing');assert.ok(!existsSync(join(dir,'.ai-living-world','GEMINI')));
 mkdirSync(join(dir,'.alpha-operation.lock'));assert.equal((await api('/api/start',{action:'offline'})).status,409);
});
test('real starter: offline clock, safe stop and resume, isolated sandbox, diagnosis, backup, report, exit',{timeout:90000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-menu-real-')),project=join(dir,'Alpha Test mit Leerzeichen'),home=join(dir,'home');mkdirSync(home);cpSync(root,project,{recursive:true,filter:p=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|test-reports|data|\.git|\.alpha-releases|\.alpha-operation.lock|__pycache__)(?:\/|$)/.test(relative(root,p))&&!p.endsWith('.env.local')});
 const child=spawn('bash',['Starten.command'],{cwd:project,env:{...process.env,HOME:home,ALW_STUDIO_NO_BROWSER:'1',ALW_AUTO_TICK_MS:'200',ALW_WORLD_DB:'',GEMINI_API_KEY:'must-not-use',RADIUM_API_KEY:'must-not-use'},stdio:['ignore','pipe','pipe']});let output='',ended=false;child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>output+=x);const done=new Promise(r=>child.once('close',(code,signal)=>{ended=true;r({code,signal});}));
 t.after(async()=>{if(!ended){child.kill('SIGTERM');await Promise.race([done,wait(35000)]);}if(ended)rmSync(dir,{recursive:true,force:true});});
 const address=await until(()=>Promise.resolve(/(http:\/\/127\.0\.0\.1:\d+)\/#studio=([a-f0-9]{64})/.exec(output)),Boolean,10000);const api=client(address[1],address[2]);const state=async()=>{const r=await api('/api/status');assert.equal(r.status,200);return r.value;};
 const css=join(project,'tools','studio','menu.css');renameSync(css,css+'.test-hidden');try{const missing=await fetch(address[1]+'/menu.css');assert.equal(missing.status,500);assert.deepEqual(await missing.json(),{error:'STUDIO_INTERNAL_ERROR'});assert.equal((await state()).busy,false);}finally{renameSync(css+'.test-hidden',css);}
 assert.equal((await state()).busy,false);assert.ok(!existsSync(join(project,'simulation','data','alpha-home-v1')));assert.equal((await api('/api/profile',{...defaultSettings(),offlineTick:1000})).status,200);
 assert.equal((await api('/api/start',{action:'offline'})).status,200);assert.equal((await api('/api/start',{action:'sandbox'})).status,409);assert.equal((await api('/api/start',{action:'shareReport'})).status,409);
 const active=await until(state,s=>s.job?.phase==='ready');assert.equal((await api('/api/journal-research',{after:0,limit:1})).status,409);assert.equal((await api('/api/lab',{kind:'repeat',minutes:2,id:null,revision:0})).status,409);const dashboardHTML=await fetch(active.job.dashboard+'/?studio=world&menu='+new URL(address[1]).port).then(r=>r.text());assert.match(dashboardHTML,/studioMenuLink/);const world=await fetch(active.job.dashboard+'/api/state').then(r=>r.json());assert.equal(world.world.residents.length,6);assert.equal(world.world.alphaHomeProfile,'ALPHA_HOME_V1');const ops=await fetch(active.job.dashboard+'/api/alpha/operations',{headers:{Authorization:'Bearer '+active.job.operator}}).then(r=>r.json());assert.equal(ops.operations.developer.enabled,true);assert.equal(ops.operations.gemini.enabled,false);assert.ok(!JSON.stringify(active).includes('must-not-use'));
 const player=client(active.job.dashboard,active.job.operator);
 const worldState=async()=>{const result=await player('/api/state');assert.equal(result.status,200);return result.value;};
 assert.equal(world.clock.offlineClockControl,true);
 assert.equal(world.clock.running,false);
 await wait(1100);
 assert.equal((await worldState()).world.version,world.world.version);
 assert.equal((await player('/api/clock',{running:true},{Origin:''})).status,403);
 assert.equal((await player('/api/clock',{running:true},{Authorization:'Bearer wrong'})).status,401);
 assert.equal((await player('/api/clock',{running:true},{Origin:address[1]})).status,403);
 assert.equal((await player('/api/clock',{speed:8})).status,400);
 assert.equal((await player('/api/clock',{running:true,actorId:'mia'})).status,400);
 assert.equal((await player('/api/local/move',{})).status,403);
 assert.equal((await player('/api/advance',{minutes:2,expectedVersion:world.world.version})).status,400);
 const step={minutes:1,expectedVersion:world.world.version};
 const steps=await Promise.all([player('/api/advance',step),player('/api/advance',step)]);
 assert.deepEqual(steps.map(result=>result.status).sort(),[200,409]);
 const stepped=await worldState();
 assert.equal(stepped.world.simMinute,world.world.simMinute+1);
 assert.equal(stepped.clock.running,false);
 const faster=await player('/api/clock',{speed:4});
 assert.equal(faster.value.secondsPerMinute,0.25);
 assert.equal(faster.value.running,false);
 assert.equal((await player('/api/clock',{running:true})).value.running,true);
 assert.equal((await player('/api/advance',{minutes:1,expectedVersion:stepped.world.version})).value.error,'CLOCK_MUST_BE_PAUSED');
 await until(worldState,s=>s.world.simMinute>=stepped.world.simMinute+3);
 assert.equal((await player('/api/clock',{running:false})).value.running,false);
 const paused=await worldState();
 await wait(600);
 assert.equal((await worldState()).world.version,paused.world.version);
 const liveRuns=(await api('/api/runs')).value.runs;assert.equal(liveRuns.length,1);const livePath='/api/live-evidence/'+liveRuns[0].id;const liveEvidence=await until(async()=>(await api(livePath)).value,e=>e.samples>=1);assert.equal(liveEvidence.latest.actors.length,6);assert.equal(liveEvidence.state==='PARTIAL',false);const livePlan=await api('/api/research-plan');assert.equal(livePlan.status,200);assert.equal(livePlan.value.coverage.liveRun,liveRuns[0].id);assert.equal(livePlan.value.coverage.runs,1);assert.equal((await api('/api/research')).value.items.length,0);
 const observation={title:'Live-Beobachtung',kind:'observation',priority:'normal',status:'open',notes:'Sechs Bewohner sichtbar.',reproduction:'',nextStep:'Laufbericht prüfen',outcome:''};const recorded=await api('/api/research',{id:null,revision:0,source:null,fields:observation});assert.equal(recorded.status,200);assert.equal((await api('/api/research')).value.items[0].id,recorded.value.item.id);assert.equal((await api('/api/exit',{})).status,409);assert.equal((await api('/api/stop',{})).status,200);const stopped=await until(state,s=>!s.busy);assert.equal(stopped.job.code,0,output);assert.equal(stopped.locked,false);const runs=(await api('/api/runs')).value.runs;assert.equal(runs.length,1);assert.equal(runs[0].status,'VERIFIED');assert.ok(runs[0].samples>=1);const finalEvidence=await until(async()=>(await api(livePath)).value,e=>e.state==='END_SEEN');assert.equal(finalEvidence.latest.version,runs[0].version);assert.equal(finalEvidence.latest.minute,runs[0].endMinute);assert.equal(finalEvidence.samples,runs[0].samples);assert.equal((await api('/api/start',{action:'shareReport'})).status,200);const shared=await until(state,s=>!s.busy);assert.equal(shared.job.code,0,shared.job.log);assert.equal(shared.job.phase,'finished');assert.match(shared.job.log,/ALPHA_TESTBERICHT\.json/);assert.equal(shared.locked,false);const exports=join(project,'logs','alpha-share');const sharedReport=JSON.parse(readFileSync(join(exports,readdirSync(exports)[0],'ALPHA_TESTBERICHT.json'),'utf8'));assert.equal(sharedReport.status,'CLOSED');assert.equal(sharedReport.runs.length,1);assert.equal(sharedReport.runs[0].residents.observed,6);assert.equal(sharedReport.runs[0].samples,runs[0].samples);assert.doesNotMatch(JSON.stringify(sharedReport),/must-not-use|private-token/);const linked=await api('/api/research',{id:null,revision:0,source:{runId:runs[0].id,type:'run',code:null,minute:null},fields:{...observation,title:'Abschlussanalyse'}});assert.equal(linked.status,200);assert.equal(linked.value.item.source.runId,runs[0].id);assert.equal((await api('/api/research')).value.items.length,2);assert.equal(stopped.sessions[0].phase,'finished');
 const alphaDir=join(project,'simulation','data','alpha-home-v1');const dbName=readdirSync(alphaDir).find(n=>n.endsWith('.sqlite'));assert.ok(dbName);const sha=()=>createHash('sha256').update(readFileSync(join(alphaDir,dbName))).digest('hex');const before=sha();const partialDir=join(project,'logs','alpha-observation','run-partialfixture');mkdirSync(partialDir);writeFileSync(join(partialDir,'part-000001.jsonl'),JSON.stringify({format:1,sequence:1,kind:'SESSION_START',mindMode:'rules'})+'\n');assert.equal((await api('/api/start',{action:'shareReport'})).status,200);const partial=await until(state,s=>!s.busy);assert.equal(partial.job.code,2,partial.job.log);assert.equal(partial.job.phase,'finished');assert.match(partial.job.log,/PARTIAL_OR_ERROR/);assert.equal(partial.locked,false);assert.equal(sha(),before);rmSync(partialDir,{recursive:true});const journal=await api('/api/journal-research',{after:0,limit:100});assert.equal(journal.status,200,JSON.stringify(journal.value));assert.equal(journal.value.head,runs[0].version);assert.ok(journal.value.events.length>0);assert.equal(sha(),before);
 const inquiry=await api('/api/research-jobs',{action:'createJournal',researchId:linked.value.item.id,researchRevision:linked.value.item.revision});assert.equal(inquiry.status,200);const plan=inquiry.value.jobs[0];assert.equal(plan.journal,true);assert.equal((await api('/api/research-jobs',{action:'resume',id:plan.id,revision:plan.revision})).status,200);const donePlan=await until(async()=>(await api('/api/research-jobs')).value.jobs.find(j=>j.id===plan.id),j=>j.phase==='completed'||j.phase==='blocked',15000);assert.equal(donePlan.phase,'completed',JSON.stringify(donePlan));assert.match(donePlan.results[2].detail,new RegExp('Journalstand '+journal.value.head+'[,]'));assert.equal(sha(),before);

 const lab=await api('/api/lab',{kind:'restart',minutes:2,id:linked.value.item.id,revision:linked.value.item.revision});assert.equal(lab.status,200,JSON.stringify(lab.value));assert.equal(lab.value.report.status,'completed',JSON.stringify(lab.value));assert.equal(lab.value.report.sourceUnchanged,true);const storedLab=(await api('/api/lab')).value;assert.equal(storedLab.reports[0].id,lab.value.report.id);assert.equal(storedLab.memory.records[0].validity,'matching-runtime');assert.equal(storedLab.memory.records[0].research.id,linked.value.item.id);assert.equal(sha(),before);
 assert.equal((await api('/api/start',{action:'sandbox'})).status,200);const sandbox=await until(state,s=>s.job?.phase==='ready');const temp=await fetch(sandbox.job.dashboard+'/api/state').then(r=>r.json());assert.notEqual(temp.world.alphaHomeProfile,'ALPHA_HOME_V1');assert.equal((await api('/api/stop',{})).status,200);const finished=await until(state,s=>!s.busy);assert.equal(finished.job.code,0,output);assert.equal(sha(),before);
 for(const action of ['diagnose','backup','report']){assert.equal((await api('/api/start',{action})).status,200);const result=await until(state,s=>!s.busy);assert.equal(result.job.code,0,output);assert.equal(result.locked,false);}
 const inventory=(await api('/api/project')).value;assert.equal(inventory.world.state,'present');assert.equal(inventory.backups.length,1);assert.equal(inventory.backups[0].manifestPresent,true);const backup=inventory.backups[0].name;assert.equal((await api('/api/restore',{backup})).status,400);renameSync(alphaDir,alphaDir+'-manual-test-preserved');assert.equal((await api('/api/restore',{backup})).status,200);const restored=await until(state,s=>!s.busy);assert.equal(restored.job.code,0,output);assert.equal((await api('/api/project')).value.world.state,'present');
 // Recovery validates the backup first, preserves the entire existing world and never auto-starts.
 const backupDb=join(project,'simulation','data','alpha-backups',backup,'world.sqlite'),goodBackup=readFileSync(backupDb);const currentBefore=sha();
 assert.equal((await api('/api/recover',{backup,confirmPreserve:false})).status,400);
 writeFileSync(backupDb,Buffer.from('invalid backup'));assert.equal((await api('/api/recover',{backup,confirmPreserve:true})).status,200);assert.notEqual((await until(state,s=>!s.busy)).job.code,0);assert.equal(sha(),currentBefore);assert.deepEqual((await api('/api/project')).value.preserved,[]);writeFileSync(backupDb,goodBackup);
 // Simulate corruption of the active test-world database; original bytes must be retained exactly.
 writeFileSync(join(alphaDir,dbName),'intentionally damaged test-world');const damaged=sha();
 assert.equal((await api('/api/recover',{backup,confirmPreserve:true})).status,200);assert.equal((await until(state,s=>!s.busy)).job.code,0,output);const afterRecover=(await api('/api/project')).value;assert.equal(afterRecover.world.state,'present');assert.equal(afterRecover.preserved.length,1);assert.equal(createHash('sha256').update(readFileSync(join(project,'simulation','data',afterRecover.preserved[0],dbName))).digest('hex'),damaged);assert.notEqual(sha(),damaged);
 assert.equal((await api('/api/start',{action:'offline'})).status,200);
 const resumed=await until(state,s=>s.job?.phase==='ready');
 const reopened=await client(resumed.job.dashboard,resumed.job.operator)('/api/state');
 assert.equal(reopened.value.world.version,paused.world.version);
 assert.equal(reopened.value.world.simMinute,paused.world.simMinute);
 assert.equal(reopened.value.clock.running,false);
 assert.equal(reopened.value.clock.speed,1);
 assert.equal((await api('/api/stop',{})).status,200);assert.equal((await until(state,s=>!s.busy)).job.code,0,output);
 assert.equal((await api('/api/exit',{})).status,200);assert.equal((await done).code,0,output);
});

test('project credentials persist across menu restarts, migration is explicit, project isolation and no disclosure',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-project-keys-')),home=join(dir,'home'),a=join(dir,'a'),b=join(dir,'b');for(const p of [home,a,b])mkdirSync(p);
 const menus=[];t.after(async()=>{for(const m of menus)m.close();rmSync(dir,{recursive:true,force:true});});
 const launch=()=>{throw Error('MUST_NOT_SPAWN')},open=async root=>{const m=await createStudioMenu({root,home,env:{},launch});menus.push(m);return m;};
 const legacy='fixture-legacy-key',secret='fixture-project-only-key';saveSetting(home,'GEMINI',legacy);
 let m=await open(a),api=client(m.url,m.token);let state=(await api('/api/status')).value;assert.equal(state.providers.GEMINI,'missing');assert.equal(state.legacyProviders.GEMINI,true);
 assert.equal((await api('/api/settings/import',{provider:'GEMINI'})).status,200);assert.equal(readFileSync(join(a,'.ai-living-world','GEMINI'),'utf8'),legacy);
 const result=await api('/api/settings',{provider:'GEMINI',key:secret});assert.equal(result.status,200);assert.ok(!JSON.stringify(result).includes(secret));assert.equal(statSync(join(a,'.ai-living-world')).mode&0o777,0o700);assert.equal(statSync(join(a,'.ai-living-world','GEMINI')).mode&0o777,0o600);
 assert.equal((await fetch(m.url+'/.ai-living-world/GEMINI')).status,401);assert.equal((await api('/.ai-living-world/GEMINI')).status,403);
 const style=await fetch(m.url+'/dashboard.css');assert.equal(style.status,200);assert.equal(await style.text(),readFileSync(join(root,'dashboard','dashboard.css'),'utf8'));
 m.close();m=await open(a);api=client(m.url,m.token);state=(await api('/api/status')).value;assert.equal(state.providers.GEMINI,'saved');assert.ok(!JSON.stringify(state).includes(secret));
 const other=await open(b);assert.equal((await client(other.url,other.token)('/api/status')).value.providers.GEMINI,'missing');
 mkdirSync(join(a,'.alpha-operation.lock'));assert.equal((await api('/api/settings',{provider:'GEMINI',key:'other'})).status,409);rmSync(join(a,'.alpha-operation.lock'),{recursive:true});
 assert.equal((await api('/api/settings',{provider:'GEMINI',key:null})).value.providers.GEMINI,'missing');assert.equal(readFileSync(join(home,'.ai-living-world','GEMINI'),'utf8'),legacy);
});


test('provider probe is a visible busy operation and cannot be interrupted by menu exit',async t=>{
 const root=mkdtempSync(join(tmpdir(),'alw-probe-exit-'));let unblock,entered;
 const started=new Promise(r=>entered=r),gate=new Promise(r=>unblock=r);
 const menu=await createStudioMenu({root,home:root,env:{GEMINI_API_KEY:'probe-fixture-key'},providerFetch:async()=>{entered();await gate;return new Response('{}');}});
 t.after(()=>{unblock();menu.close();rmSync(root,{recursive:true,force:true});});
 const api=client(menu.url,menu.token);const request=api('/api/provider-check',{provider:'GEMINI'});await started;
 const status=(await api('/api/status')).value;assert.equal(status.busy,true);assert.equal(status.probing,true);assert.equal(status.locked,true);
 assert.equal((await api('/api/exit',{})).status,409);
 assert.equal((await api('/api/start',{action:'offline'})).status,409);
 unblock();assert.equal((await request).value.result.status,'reachable');
 const after=(await api('/api/status')).value;assert.equal(after.busy,false);assert.equal(after.probing,false);assert.equal(after.locked,false);
 assert.equal((await api('/api/exit',{})).status,200);
});
