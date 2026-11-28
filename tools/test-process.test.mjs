import test from 'node:test';
import assert from 'node:assert/strict';
import {runBoundedProcess,tapCounts,PROCESS_TIMEOUT_EXIT} from './test-process.mjs';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdtempSync,mkdirSync,copyFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

const root=fileURLToPath(new URL('../',import.meta.url));
test('TAP summary reports only completed actual test counts',()=>{
  assert.deepEqual(tapCounts('# tests 80\n# pass 80\n# fail 0\n# skipped 0\n'),
    {tests:80,passed:80,failed:0,skipped:0});
  assert.equal(tapCounts('test run did not complete').tests,null);
});
test('failed child process is never reported as success',async()=>{
 const result=await runBoundedProcess(process.execPath,['-e','console.error("failed");process.exit(7)'],
  {cwd:root,timeoutMs:3000});
 assert.equal(result.exitCode,7);
 assert.equal(result.timedOut,false);
 assert.match(result.tail,/failed/);
});
test('hung child is terminated, not silently marked as passed',async()=>{
 const result=await runBoundedProcess(process.execPath,['-e','setInterval(()=>{},1000)'],
  {cwd:root,timeoutMs:300});
 assert.equal(result.exitCode,PROCESS_TIMEOUT_EXIT);
 assert.equal(result.timedOut,true);
 assert.ok(result.durationMs<3000);
});
test('a real subprocess succeeds with an attributable duration',async()=>{
 const result=await runBoundedProcess(process.execPath,['-e','console.log("done")'],
  {cwd:root,timeoutMs:3000});
 assert.equal(result.exitCode,0);
 assert.ok(result.durationMs>0);
 assert.match(result.tail,/done/);
});

// Release guard: a passing short market unit suite must never substitute for
// the actual paid sale + cold SQLite replay in the FULL profile.
test('FULL QA includes the real market sale and replay with a feasible timeout',()=>{
 const plan=readFileSync(new URL('./test-runner.mjs',import.meta.url),'utf8');
 const pkg=JSON.parse(readFileSync(new URL('../simulation/package.json',import.meta.url),'utf8'));
 assert.match(plan,/npm\('market-integration',[^\n]*'test:local-market:integration',360_000\)/);
 assert.match(plan,/expectTests:.*startsWith\('test:'\)/,'npm test scripts must be TAP-counted');
 assert.equal(pkg.scripts['test:local-market:integration'],
  'node --test sandbox-web/local-market-integration.test.mjs');
 const quickExit=plan.indexOf("if(profile==='quick')return fast;");
 assert.notEqual(quickExit,-1,'the quick profile must remain isolated');
 assert.ok(quickExit<plan.indexOf("npm('market-integration'"),
  'extended market simulation may not delay the short QA profile');
});

// New Studio and agent modules must automatically be included in both profiles.
test('quick plan discovers all studio and developer agent test modules',()=>{
 const plan=readFileSync(new URL('./test-runner.mjs',import.meta.url),'utf8');
 assert.match(plan,/readdirSync\(join\(root,dir\)\).*endsWith\('\.test\.mjs'\)/);
 for(const dir of ['studio','developer-agent'])assert.ok(plan.includes(`'tools/${dir}',`));
 assert.ok(plan.indexOf("suite('studio-suite'")<plan.indexOf("if(profile==='quick')return fast;"));
});


test('interrupt escalates for a child that ignores SIGTERM without waiting for the original timeout',async()=>{
 let ready=false;
 const result=await runBoundedProcess(process.execPath,['-e',"process.on('SIGTERM',()=>{}); console.log('READY');setInterval(()=>{},1000)"],{cwd:root,timeoutMs:20000,onOutput:chunk=>{if(!ready&&chunk.includes('READY')){ready=true;process.emit('SIGINT');}}});
 assert.equal(ready,true);assert.equal(result.interrupted,true);assert.equal(result.exitCode,130);assert.equal(result.timedOut,false);assert.ok(result.durationMs<5000);
});


test('runner publishes completed steps before termination and retains them in an interrupted report',{timeout:12000},async t=>{
 const fixture=mkdtempSync(join(tmpdir(),'alw-qa-progress-fixture-'));
 for(const d of ['tools/studio','tools/developer-agent'])mkdirSync(join(fixture,d),{recursive:true});
 for(const name of ['test-runner.mjs','test-process.mjs'])copyFileSync(new URL('./'+name,import.meta.url),join(fixture,'tools',name));
 writeFileSync(join(fixture,'tools/check-runtime-build.mjs'),"console.log('fixture gate passed')");
 writeFileSync(join(fixture,'tools/check-architecture.mjs'),"console.log('READY');setInterval(()=>{},1000)");
 const child=spawn(process.execPath,['tools/test-runner.mjs','--profile','quick'],{cwd:fixture,stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',b=>{output+=b;});child.stderr.on('data',b=>{output+=b;});
 const done=new Promise(resolve=>child.once('close',resolve));
 t.after(async()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');await done;rmSync(fixture,{recursive:true,force:true});});
 const report=join(fixture,'test-reports','latest-quick.json');let snapshot;
 for(let i=0;i<100;i++){if(existsSync(report)){snapshot=JSON.parse(readFileSync(report,'utf8'));if(snapshot.summary?.executedSteps===1&&output.includes('Architekturgrenzen'))break;}await delay(30);}
 assert.equal(snapshot?.status,'RUNNING',output);assert.equal(snapshot.summary.executedSteps,1);assert.equal(snapshot.steps[0].status,'PASS');
 child.kill('SIGTERM');assert.equal(await done,1,output);const final=JSON.parse(readFileSync(report,'utf8'));assert.equal(final.status,'INTERRUPTED');assert.equal(final.steps[0].status,'PASS');assert.equal(final.steps[1].status,'INTERRUPTED');
});

// All profiles must keep real credentials, production paths and injection flags
// out of child processes. The fixture stops after the first gate.
test('quick and full QA do not inherit provider keys or production world paths',async t=>{
 const fixture=mkdtempSync(join(tmpdir(),'alw-qa-env-fixture-'));
 t.after(()=>rmSync(fixture,{recursive:true,force:true}));
 for(const d of ['tools/studio','tools/developer-agent'])mkdirSync(join(fixture,d),{recursive:true});
 for(const name of ['test-runner.mjs','test-process.mjs'])copyFileSync(new URL('./'+name,import.meta.url),join(fixture,'tools',name));
 writeFileSync(join(fixture,'tools/check-runtime-build.mjs'),`if(process.env.GEMINI_API_KEY||process.env.OPENAI_API_KEY||process.env.ALW_WORLD_DB||process.env.NODE_OPTIONS||process.env.HOME==='production-home')process.exit(88);console.log('isolated QA environment');process.exit(7)`);
 for(const profile of ['quick','full']){
  const result=await runBoundedProcess(process.execPath,['tools/test-runner.mjs','--profile',profile],{cwd:fixture,timeoutMs:10000,env:{...process.env,HOME:'production-home',GEMINI_API_KEY:'dummy',OPENAI_API_KEY:'dummy',ALW_WORLD_DB:'/production/world.sqlite',NODE_OPTIONS:'--no-warnings'}});
  assert.equal(result.exitCode,1);
  const report=JSON.parse(readFileSync(join(fixture,'test-reports','latest-'+profile+'.json'),'utf8'));
  assert.equal(report.steps[0].exitCode,7);assert.equal(report.status,'FAIL');
 }
});
