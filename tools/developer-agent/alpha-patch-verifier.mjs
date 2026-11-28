/** Trusted host orchestration. Candidate code is never executed on the host. */
import {mkdirSync,mkdtempSync,readdirSync,lstatSync,readFileSync,writeFileSync,rmSync,realpathSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const hash=x=>createHash('sha256').update(x).digest('hex');
const PLANS=Object.freeze({
 'launcher.mjs':['tools/alpha-launch.test.mjs','tools/alpha-dashboard-gateway.test.mjs'],
 'tools/alpha-watchdog.mjs':['tools/alpha-watchdog.test.mjs','tools/alpha-launch.test.mjs','tools/alpha-dashboard-gateway.test.mjs'],
 'tools/alpha-observation.mjs':['tools/alpha-observation.test.mjs','tools/alpha-launch.test.mjs'],
});
export const patchTestPlan=target=>Object.hasOwn(PLANS,target)?[...PLANS[target]]:null;
const INCIDENT_SCENARIOS=new Set(['HEARTBEAT_TIMEOUT','NO_SIMULATION_PROGRESS','HEARTBEAT_REGRESSION']);
const MIN_TESTS=Object.freeze({'launcher.mjs':5,'tools/alpha-watchdog.mjs':14,'tools/alpha-observation.mjs':8});
const ROOT_DIRS=['architecture','dashboard','mind','render','simulation','tools','tests'];
const ROOT_FILES=['launcher.mjs','HANDOFF_MANIFEST.json','README.md','UEBERGABE.md','Starten.command'];
const DOCS=['AKTUELLER_STAND.md','TECHNISCHE_REGELN.md'];
const DENIED=new Set(['data','logs','node_modules','test-reports','__pycache__','memory','.git','.alw-worktrees']);
const ALLOWED=/\.(?:mjs|js|cjs|ts|json|md|html|css|svg|png|jpg|jpeg|webp|woff2?|command|sh|py|txt|csv|glsl|frag|vert)$/i;
const SECRET=/AIza[\w-]{25,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bsk_[A-Za-z0-9_]{10,}/;
export function stageProject(root,dest){
 root=realpathSync(root);let bytes=0;const hashes={};
 function copy(rel){const path=join(root,rel),name=rel.split('/').at(-1);if(name.startsWith('.')||DENIED.has(name)||rel==='tools/developer-agent/agent.test.mjs')return;
  const st=lstatSync(path);if(st.isSymbolicLink())throw Error('SNAPSHOT_SYMLINK');
  if(st.isDirectory()){for(const child of readdirSync(path).sort())copy(`${rel}/${child}`);return;}
  if(!st.isFile()||!ALLOWED.test(name))return;
  if(st.size>16*1024*1024||(bytes+=st.size)>96*1024*1024)throw Error('SNAPSHOT_SIZE_LIMIT');
  const content=readFileSync(path);if(content.length!==st.size)throw Error('SNAPSHOT_SOURCE_CHANGED');
  if(!/\.(?:png|jpe?g|webp|woff2?)$/i.test(name)&&SECRET.test(content.toString('utf8')))throw Error('SNAPSHOT_POSSIBLE_SECRET');
  mkdirSync(dirname(join(dest,rel)),{recursive:true,mode:0o755});writeFileSync(join(dest,rel),content,{mode:0o644});hashes[rel]=hash(content);
 }
 for(const d of ROOT_DIRS)copy(d);for(const f of ROOT_FILES)copy(f);if(lstatSync(join(root,'docs')).isSymbolicLink())throw Error('SNAPSHOT_SYMLINK');for(const f of DOCS)copy('docs/'+f);
 return hashes;
}
export function dockerArgs({image,stage,name,tests,incident=null}){
 if(!/^sha256:[a-f0-9]{64}$/.test(image))throw Error('IMMUTABLE_IMAGE_ID_REQUIRED');
 if(stage.includes(',')||stage.includes('\n'))throw Error('UNSAFE_STAGE_PATH');
 if(incident!==null&&!INCIDENT_SCENARIOS.has(incident))throw Error('INCIDENT_PLAN_NOT_ALLOWED');
 if(!Object.values(PLANS).some(p=>JSON.stringify(p)===JSON.stringify(tests)))throw Error('TEST_PLAN_NOT_ALLOWED');
 // All commands and arguments below originate in trusted code, never in model output.
 return ['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges:true','--user=65534:65534','--pids-limit=96','--memory=1536m','--memory-swap=1536m','--cpus=1','--init','--log-driver=none','--tmpfs','/tmp:rw,nosuid,nodev,size=384m,mode=1777','--mount',`type=bind,src=${stage},dst=/input,readonly`,'--env','HOME=/tmp','--env','TMPDIR=/tmp','--env','NODE_OPTIONS=',...['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY','FTP_PROXY','http_proxy','https_proxy','all_proxy','no_proxy','ftp_proxy'].flatMap(k=>['--env',k+'=']),'--entrypoint','/bin/sh',image,'-ec',
 incident?'mkdir /tmp/project; cp -R /input/. /tmp/project/; chmod -R u+rwX /tmp/project; cd /tmp/project; node tools/developer-agent/alpha-incident-replay.mjs "$1"':'mkdir /tmp/project; cp -R /input/. /tmp/project/; chmod -R u+rwX /tmp/project; cd /tmp/project; node -e \'const [a,b]=process.versions.node.split(".").map(Number);if(a<22||(a===22&&b<16))process.exit(1)\'; node tools/check-architecture.mjs; node tools/check-runtime-build.mjs; node tools/verify-strategy-contract.mjs; node --test --test-concurrency=1 "$@"','alw-verify',...(incident?[incident]:tests)];
}
function dockerEnv(){return Object.fromEntries(['PATH','HOME','USER','LOGNAME','TMPDIR','XDG_RUNTIME_DIR','DOCKER_CONFIG'].filter(k=>process.env[k]!==undefined).map(k=>[k,process.env[k]]));}
async function dockerCall(args,timeout=5000){return exec('docker',args,{env:dockerEnv(),timeout,maxBuffer:1024*1024,encoding:'utf8'});}
export function parseTestSummary(output,minTests){
 const values={};for(const k of ['tests','pass','fail','cancelled','skipped','todo']){const m=[...output.matchAll(new RegExp('^# '+k+' (\\d+)$','gm'))];if(m.length!==1)return null;values[k]=Number(m[0][1]);}
 return values.tests>=minTests&&values.pass===values.tests&&values.fail===0&&values.cancelled===0&&values.skipped===0&&values.todo===0?values:null;
}
// Metadata gate for human release review. A green report is never proof of code safety.
export function isReviewableVerification(report,target,event){
 if(!report||report.schema!==1||report.status!=='REGRESSION_PASS_REVIEW_REQUIRED'||report.releaseApproved!==false||report.incidentReproduced!==false||report.target!==target||!Object.hasOwn(PLANS,target)||JSON.stringify(report.tests)!==JSON.stringify(PLANS[target]))return false;
 const green=trial=>{const s=trial?.summary;return trial?.status==='PASS'&&Number.isSafeInteger(s?.tests)&&s.tests>=MIN_TESTS[target]&&s.pass===s.tests&&s.fail===0&&s.cancelled===0&&s.skipped===0&&s.todo===0;};
 if(!green(report.baseline)||!green(report.candidate)||report.baseline.summary.tests!==report.candidate.summary.tests)return false;
 if(target==='tools/alpha-watchdog.mjs'&&INCIDENT_SCENARIOS.has(event))return report.incident?.scenario===event&&report.incident.candidate?.status==='PASS'&&((report.incident.status==='PROTECTION_ALREADY_WORKED'&&report.incident.baseline?.status==='PASS')||(report.incident.status==='SYNTHETIC_BEFORE_FAIL_AFTER_PASS'&&report.incident.baseline?.status==='FAIL'));
 return report.incident?.status==='NO_TRUSTED_SCENARIO';
}
export async function verifyCandidate({root,target,sourceHash,candidateHash,candidate,image,eventCode=null,run=dockerCall}){
 const report={schema:1,status:'ISOLATION_UNAVAILABLE',target,sourceHash,candidateHash,baseline:null,candidate:null,incidentReproduced:false,releaseApproved:false,incident:{status:'NO_TRUSTED_SCENARIO'},};
 if(!image)return {...report,reason:'NO_PINNED_LOCAL_IMAGE'};
 if(!Object.hasOwn(PLANS,target)||!/^sha256:[a-f0-9]{64}$/.test(image))return {...report,status:'INPUT_REJECTED',reason:'INVALID_TARGET_OR_IMAGE'};
 let work;
 try{
  if(hash(candidate)!==candidateHash)return {...report,status:'INPUT_REJECTED',reason:'CANDIDATE_HASH_MISMATCH'};
  const path=join(realpathSync(root),target);if(realpathSync(path)!==path||hash(readFileSync(path))!==sourceHash)return {...report,status:'STALE_SOURCE',reason:'SOURCE_HASH_MISMATCH'};
  // Local Docker context only: no remote execution or automatic image downloads.
  const context=(await run(['context','inspect','--format','{{.Endpoints.docker.Host}}'],5000)).stdout.trim();
  if(!context.startsWith('unix://'))return {...report,reason:'LOCAL_UNIX_DOCKER_REQUIRED'};
  const inspected=(await run(['image','inspect','--format','{{.Id}}',image],5000)).stdout.trim();
  if(inspected!==image)return {...report,reason:'IMAGE_NOT_AVAILABLE'};
  work=mkdtempSync(join(realpathSync(tmpdir()),'alw-patch-'));const stage=join(work,'project');mkdirSync(stage,{mode:0o755});
  const files=stageProject(root,stage);if(files[target]!==sourceHash)return {...report,status:'STALE_SOURCE',reason:'SNAPSHOT_HASH_MISMATCH'};
  report.snapshotHash=hash(JSON.stringify(files));report.image=image;report.tests=PLANS[target];
  // Only the copied source is mounted. The live project, world and secrets are not mounted.
  async function trial(){const name='alw-qa-'+randomUUID();let output='';try{const r=await run(dockerArgs({image,stage,name,tests:PLANS[target]}),240000);output=r.stdout+'\n'+r.stderr;const summary=parseTestSummary(output,MIN_TESTS[target]);return {status:summary?'PASS':'INCOMPLETE',summary,output:output.slice(-24000)};}catch(e){output=String(e.stdout??'')+'\n'+String(e.stderr??'');return {status:typeof e.code==='number'&&e.code===1&&!e.killed?'FAIL':'INCOMPLETE',exitCode:typeof e.code==='number'?e.code:null,output:output.slice(-24000)};}finally{try{await run(['rm','-f',name],5000);}catch{/* --rm normally removes the container */}}}
  const incident=target==='tools/alpha-watchdog.mjs'&&INCIDENT_SCENARIOS.has(eventCode)?eventCode:null;
  async function incidentTrial(){const name='alw-incident-'+randomUUID();let output='',exitCode=0;try{const r=await run(dockerArgs({image,stage,name,tests:PLANS[target],incident}),30000);output=r.stdout;}catch(e){output=String(e.stdout??'');exitCode=typeof e.code==='number'&&!e.killed?e.code:null;}finally{try{await run(['rm','-f',name],5000);}catch{}}const rows=output.split('\n').filter(l=>l.startsWith('ALW_INCIDENT_RESULT '));if(rows.length!==1)return {status:'INCOMPLETE'};try{const parsed=JSON.parse(rows[0].slice(20));if(parsed.scenario!==incident)return {status:'INCOMPLETE'};return {status:exitCode===0&&parsed.status==='PASS'?'PASS':exitCode===42&&parsed.status==='FAIL'?'FAIL':'INCOMPLETE'};}catch{return {status:'INCOMPLETE'};}}
  report.baseline=await trial();if(report.baseline.status!=='PASS')return {...report,status:'BASELINE_NOT_GREEN',reason:'NO_COMPARABLE_REGRESSION_BASELINE'};
  if(incident)report.incident={scenario:incident,status:'PENDING',baseline:await incidentTrial()};
  writeFileSync(join(stage,target),candidate);report.candidate=await trial();
  if(incident){report.incident.candidate=await incidentTrial();const a=report.incident.baseline.status,b=report.incident.candidate.status;report.incident.status=a==='FAIL'&&b==='PASS'?'SYNTHETIC_BEFORE_FAIL_AFTER_PASS':a==='PASS'&&b==='PASS'?'PROTECTION_ALREADY_WORKED':b==='FAIL'?'PROTECTION_FAILED':'INCOMPLETE';}
  if(report.candidate.status==='PASS'&&report.candidate.summary.tests!==report.baseline.summary.tests)report.candidate.status='INCOMPLETE';
  report.status=report.candidate.status==='PASS'&&incident&&(report.incident.candidate.status!=='PASS'||report.incident.baseline.status==='INCOMPLETE')?'INCIDENT_CHECK_NOT_GREEN':report.candidate.status==='PASS'?'REGRESSION_PASS_REVIEW_REQUIRED':report.candidate.status==='FAIL'?'REGRESSION_FAILED':'VERIFICATION_INCOMPLETE';return report;
 }catch(e){return {...report,reason:/^[A-Z0-9_]+$/.test(e.message)?e.message:'SANDBOX_SETUP_FAILED'};}
 finally{if(work)rmSync(work,{recursive:true,force:true});}
}
