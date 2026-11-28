import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {verifyCandidate,stageProject,dockerArgs,parseTestSummary,isReviewableVerification} from './alpha-patch-verifier.mjs';
const root=join(import.meta.dirname,'../..'),target='tools/alpha-watchdog.mjs',source=readFileSync(join(root,target),'utf8'),candidate=source+'\n// inert test candidate\n';
const sha=s=>createHash('sha256').update(s).digest('hex'),image='sha256:'+'a'.repeat(64),opts={root,target,sourceHash:sha(source),candidateHash:sha(candidate),candidate,image};
function fake({baselineFail=false,candidateFail=false,remote=false,timeout=false}={}){let trials=0,cleanup=0;const stages=[];return {get trials(){return trials},get cleanup(){return cleanup},stages,run:async(args)=>{
 if(args[0]==='context')return {stdout:remote?'tcp://example.invalid:2375':'unix:///local.sock'};
 if(args[0]==='image')return {stdout:image+'\n'};
 if(args[0]==='rm'){cleanup++;return {stdout:''};}
 assert.equal(args[0],'run');trials++;for(const flag of ['--network=none','--read-only','--cap-drop=ALL','--user=65534:65534','--pull=never','--security-opt=no-new-privileges:true'])assert.ok(args.includes(flag));
 assert.equal(args.filter(x=>x==='--mount').length,1);const mount=args[args.indexOf('--mount')+1];const stage=mount.match(/^type=bind,src=(.*),dst=\/input,readonly$/)[1];stages.push(stage);
 assert.equal(readFileSync(join(stage,target),'utf8'),trials===1?source:candidate);assert.ok(!existsSync(join(stage,'simulation','data')));assert.ok(!existsSync(join(stage,'logs')));assert.ok(!existsSync(join(stage,'.env.local')));
 if(trials===1&&baselineFail||trials===2&&candidateFail)throw Object.assign(Error('test failure'),{code:1,stdout:'failed',stderr:''});
 if(trials===2&&timeout)throw Object.assign(Error('timeout'),{killed:true,stdout:''});
 return {stdout:'TAP version 13\n# tests 14\n# pass 14\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n',stderr:''};
 }};}
test('missing isolation does not execute anything',async()=>{const f=fake();const r=await verifyCandidate({...opts,image:null,run:f.run});assert.equal(r.status,'ISOLATION_UNAVAILABLE');assert.equal(f.trials,0);});
test('only local pinned image and exact target allowed',async()=>{const f=fake({remote:true});assert.equal((await verifyCandidate({...opts,run:f.run})).status,'ISOLATION_UNAVAILABLE');assert.equal(f.trials,0);assert.equal((await verifyCandidate({...opts,image:'node:latest',run:f.run})).status,'INPUT_REJECTED');assert.equal((await verifyCandidate({...opts,target:'../../etc/passwd',run:f.run})).status,'INPUT_REJECTED');});
test('source and candidate fingerprints checked before Docker invocation',async()=>{const run=()=>{throw Error('must not call');};assert.equal((await verifyCandidate({...opts,sourceHash:'stale',run})).status,'STALE_SOURCE');assert.equal((await verifyCandidate({...opts,candidateHash:'bad',run})).status,'INPUT_REJECTED');});
test('baseline and candidate compared in two isolated trials, no automatic approval',async()=>{const f=fake();const r=await verifyCandidate({...opts,run:f.run});assert.equal(r.status,'REGRESSION_PASS_REVIEW_REQUIRED');assert.equal(r.releaseApproved,false);assert.equal(r.incidentReproduced,false);assert.equal(isReviewableVerification(r,target,null),true);assert.equal(f.trials,2);assert.equal(f.cleanup,2);assert.ok(f.stages.every(p=>!existsSync(p)));assert.equal(readFileSync(join(root,target),'utf8'),source);});
test('baseline failure prevents candidate execution',async()=>{const f=fake({baselineFail:true});const r=await verifyCandidate({...opts,run:f.run});assert.equal(r.status,'BASELINE_NOT_GREEN');assert.equal(f.trials,1);assert.equal(r.candidate,null);});
test('candidate failure and timeout distinguished; cleanup attempted',async()=>{for(const [cfg,status] of [[{candidateFail:true},'REGRESSION_FAILED'],[{timeout:true},'VERIFICATION_INCOMPLETE']]){const f=fake(cfg);assert.equal((await verifyCandidate({...opts,run:f.run})).status,status);assert.equal(f.cleanup,2);}});
test('fixed commands reject arbitrary plans',()=>{assert.throws(()=>dockerArgs({image,stage:'/tmp/s',name:'x',tests:['evil.mjs']}),/TEST_PLAN_NOT_ALLOWED/);});
test('snapshot skips runtime state and credentials; rejects symlinks',t=>{const dir=mkdtempSync(join(tmpdir(),'alw-stage-test-')),dest=join(dir,'dest');t.after(()=>rmSync(dir,{recursive:true,force:true}));mkdirSync(dest);const s=join(dir,'src');mkdirSync(s);for(const d of ['architecture','dashboard','mind','render','simulation','tools','tests','docs'])mkdirSync(join(s,d));for(const f of ['launcher.mjs','HANDOFF_MANIFEST.json','README.md','UEBERGABE.md','Starten.command','docs/AKTUELLER_STAND.md','docs/TECHNISCHE_REGELN.md'])writeFileSync(join(s,f),'safe');mkdirSync(join(s,'simulation','data'));writeFileSync(join(s,'simulation','data','secret.json'),'private');writeFileSync(join(s,'mind','.env.local'),'key');stageProject(s,dest);assert.ok(!existsSync(join(dest,'simulation','data')));assert.ok(!existsSync(join(dest,'mind','.env.local')));symlinkSync(join(s,'launcher.mjs'),join(s,'tools','escape.mjs'));assert.throws(()=>stageProject(s,dest),/SNAPSHOT_SYMLINK/);});

 test('zero exit without a complete TAP summary cannot be treated as a pass',()=>{assert.equal(parseTestSummary('fake pass',12),null);assert.equal(parseTestSummary('# tests 1\n# pass 1\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0',12),null);});

test('trusted incident scenario compared separately from regression; working guard is not a reproduced bug',async()=>{
 let incidentTrials=0;const f=fake();const run=async(args,...rest)=>{if(args[0]==='run'&&args.at(-1)==='HEARTBEAT_TIMEOUT'){incidentTrials++;return {stdout:'ALW_INCIDENT_RESULT '+JSON.stringify({scenario:'HEARTBEAT_TIMEOUT',status:'PASS'})+'\n',stderr:''};}return f.run(args,...rest);};const r=await verifyCandidate({...opts,eventCode:'HEARTBEAT_TIMEOUT',run});assert.equal(r.status,'REGRESSION_PASS_REVIEW_REQUIRED');assert.equal(r.incident.status,'PROTECTION_ALREADY_WORKED');assert.equal(r.incidentReproduced,false);assert.equal(r.releaseApproved,false);assert.equal(incidentTrials,2);
});
test('synthetic failure then pass stays review-only; invalid or incomplete incident result does not greenlight',async()=>{
 for(const bad of [false,true]){let n=0;const f=fake();const run=async(args,...rest)=>{if(args[0]==='run'&&args.at(-1)==='HEARTBEAT_TIMEOUT'){n++;const status=n===1?'FAIL':'PASS',stdout='ALW_INCIDENT_RESULT '+JSON.stringify({scenario:'HEARTBEAT_TIMEOUT',status})+'\n';if(n===1)throw Object.assign(Error('failed predicate'),{code:42,stdout});return {stdout:bad?'missing result':stdout,stderr:''};}return f.run(args,...rest);};const r=await verifyCandidate({...opts,eventCode:'HEARTBEAT_TIMEOUT',run});assert.equal(r.incident.status,bad?'INCOMPLETE':'SYNTHETIC_BEFORE_FAIL_AFTER_PASS');assert.equal(r.status,bad?'INCIDENT_CHECK_NOT_GREEN':'REGRESSION_PASS_REVIEW_REQUIRED');assert.equal(r.releaseApproved,false);assert.equal(r.incidentReproduced,false);}
});
