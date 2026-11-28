/** Offline, human-approved source switch. Never executes candidate code. */
import {mkdirSync,mkdtempSync,readdirSync,lstatSync,realpathSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,rmSync,existsSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {stageProject,isReviewableVerification} from './developer-agent/alpha-patch-verifier.mjs';
import {proposalDiff} from './developer-agent/alpha-research-agent.mjs';
const targets=new Set(['launcher.mjs','tools/alpha-watchdog.mjs','tools/alpha-observation.mjs']);
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const runName=x=>typeof x==='string'&&/^run-[A-Za-z0-9]+$/.test(x);
const eventName=x=>typeof x==='string'&&/^[A-Z][A-Z0-9_]{0,79}$/.test(x);
function dir(p){if(realpathSync(p)!==p||!lstatSync(p).isDirectory())throw Error('UNSAFE_RELEASE_DIRECTORY');return p;}
function file(p,max=1024*1024){const st=lstatSync(p);if(realpathSync(p)!==p||!st.isFile()||st.nlink!==1||st.size>max)throw Error('UNSAFE_RELEASE_FILE');return readFileSync(p);}
function json(p){return JSON.parse(file(p).toString('utf8'));}
function syncDir(p){const fd=openSync(p,'r');try{fsyncSync(fd);}finally{closeSync(fd);}}
function atomic(p,bytes,mode=0o600){const temp=join(dirname(p),'.release-'+randomUUID());const fd=openSync(temp,'wx',mode);try{writeFileSync(fd,bytes);fsyncSync(fd);closeSync(fd);renameSync(temp,p);syncDir(dirname(p));}catch(e){try{closeSync(fd);}catch{}rmSync(temp,{force:true});throw e;}}
function atomicJson(p,obj){atomic(p,JSON.stringify(obj,null,2)+'\n');}
function optionalJson(p){try{return json(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function snapshot(root){const temp=mkdtempSync(join(realpathSync(tmpdir()),'alw-release-check-'));try{return sha(JSON.stringify(stageProject(root,temp)));}finally{rmSync(temp,{recursive:true,force:true});}}
export function inspectProposal(root,run,event){
 root=realpathSync(root);if(!runName(run)||!eventName(event))throw Error('INVALID_PROPOSAL_ID');
 const base=dir(join(root,'logs','alpha-watchdog',run,'developer'));const manifest=json(join(base,event+'.release.json'));const qa=json(join(base,event+'.verification.json'));
 if(manifest.schema!==1||manifest.status!=='REVIEW_ONLY'||manifest.releaseApproved!==false||manifest.worldModified!==false||!targets.has(manifest.target)||!digest(manifest.sourceHash)||!digest(manifest.candidateHash)||manifest.sourceHash===manifest.candidateHash)throw Error('INVALID_RELEASE_MANIFEST');
 if(manifest.original!==event+'.original.txt'||manifest.candidate!==event+'.candidate.txt'||manifest.patch!==event+'.patch')throw Error('INVALID_RELEASE_FILES');
 if(!isReviewableVerification(qa,manifest.target,event)||manifest.verificationStatus!==qa.status||qa.sourceHash!==manifest.sourceHash||qa.candidateHash!==manifest.candidateHash||!digest(qa.snapshotHash)||!/^sha256:[a-f0-9]{64}$/.test(qa.image??''))throw Error('QA_NOT_ELIGIBLE');
 const original=file(join(base,manifest.original)),candidate=file(join(base,manifest.candidate));
 if(sha(original)!==manifest.sourceHash||sha(candidate)!==manifest.candidateHash||!file(join(base,manifest.patch)).equals(Buffer.from(proposalDiff(manifest.target,original.toString('utf8'),candidate.toString('utf8')))))throw Error('RELEASE_CONTENT_MISMATCH');
 const target=join(root,manifest.target);if(sha(file(target))!==manifest.sourceHash)throw Error('STALE_RELEASE_SOURCE');
 if(snapshot(root)!==qa.snapshotHash)throw Error('STALE_QA_SNAPSHOT');
 return {run,event,target:manifest.target,sourceHash:manifest.sourceHash,candidateHash:manifest.candidateHash,snapshotHash:qa.snapshotHash,incident:qa.incident?.status??'UNKNOWN',original,candidate,base};
}
export function listProposals(root){const base=join(realpathSync(root),'logs','alpha-watchdog');let runs;try{runs=readdirSync(dir(base)).filter(runName).sort();}catch(e){if(e.code==='ENOENT')return [];throw e;}const out=[];for(const run of runs){let names;try{names=readdirSync(dir(join(base,run,'developer')));}catch(e){if(e.code==='ENOENT')continue;throw e;}for(const name of names.filter(n=>n.endsWith('.release.json'))){const event=name.slice(0,-13);if(eventName(event))out.push({run,event});}}return out;}
function releaseDir(root){const p=join(root,'.alpha-releases');mkdirSync(p,{recursive:true,mode:0o700});return dir(p);}
function active(root){const base=join(root,'.alpha-releases');try{dir(base);}catch(e){if(e.code==='ENOENT'&&!existsSync(base))return null;throw e;}const record=optionalJson(join(base,'current.json'));if(!record)return null;if(record.schema!==1||!targets.has(record.target)||!digest(record.sourceHash)||!digest(record.candidateHash)||!digest(record.snapshotHash)||typeof record.id!=='string'||!/^release-[a-f0-9-]{36}$/.test(record.id))throw Error('INVALID_RELEASE_JOURNAL');const archive=dir(join(base,record.id));const original=file(join(archive,'original.txt')),candidate=file(join(archive,'candidate.txt'));if(sha(original)!==record.sourceHash||sha(candidate)!==record.candidateHash)throw Error('RELEASE_BACKUP_CORRUPT');const target=join(root,record.target),current=sha(file(target));const state=current===record.sourceHash?'ORIGINAL':current===record.candidateHash?'CANDIDATE':'CONFLICT';return {record,archive,original,candidate,target,state};}
export function releaseStatus(root){const a=active(realpathSync(root));if(!a)return {state:'NONE'};return {state:a.state,...a.record};}
function applyInspected(root,p,approval,origin){const prior=active(root);if(prior&&prior.state!=='ORIGINAL')throw Error('ACTIVE_RELEASE_OR_CONFLICT');if(approval!==p.candidateHash)throw Error('EXACT_HUMAN_APPROVAL_REQUIRED');const base=releaseDir(root),id='release-'+randomUUID(),archive=join(base,id);mkdirSync(archive,{mode:0o700});atomic(join(archive,'original.txt'),p.original);atomic(join(archive,'candidate.txt'),p.candidate);const target=join(root,p.target),mode=lstatSync(target).mode&0o777;const record={schema:1,id,...origin,target:p.target,sourceHash:p.sourceHash,candidateHash:p.candidateHash,snapshotHash:p.snapshotHash,approvedAt:new Date().toISOString(),mode};atomicJson(join(archive,'manifest.json'),record);syncDir(base);
 // Journal before atomic rename. After interruption the actual source hash identifies the state.
 atomicJson(join(base,'current.json'),record);if(sha(file(target))!==p.sourceHash)throw Error('STALE_RELEASE_SOURCE');atomic(target,p.candidate,mode);return releaseStatus(root);}
export function applyRelease(root,run,event,approval){root=realpathSync(root);const prior=active(root);if(prior&&prior.state!=='ORIGINAL')throw Error('ACTIVE_RELEASE_OR_CONFLICT');return applyInspected(root,inspectProposal(root,run,event),approval,{run,event});}
/** Same journal and snapshot gate for the manual Studio workflow. No candidate execution here. */
export function applyVerifiedStudioRelease(root,p,approval){root=realpathSync(root);const {id,revision,target,sourceHash,candidateHash,qa}=p;
 if(typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)||!Number.isSafeInteger(revision)||revision<1||!targets.has(target)||!digest(sourceHash)||!digest(candidateHash)||sourceHash===candidateHash)throw Error('INVALID_RELEASE_MANIFEST');
 if(!isReviewableVerification(qa,target,null)||qa.sourceHash!==sourceHash||qa.candidateHash!==candidateHash||!digest(qa.snapshotHash)||!/^sha256:[a-f0-9]{64}$/.test(qa.image??''))throw Error('QA_NOT_ELIGIBLE');
 const original=Buffer.from(p.original),candidate=Buffer.from(p.candidate);if(sha(original)!==sourceHash||sha(candidate)!==candidateHash||sha(file(join(root,target)))!==sourceHash)throw Error('STALE_RELEASE_SOURCE');
 if(snapshot(root)!==qa.snapshotHash)throw Error('STALE_QA_SNAPSHOT');
 return applyInspected(root,{target,sourceHash,candidateHash,snapshotHash:qa.snapshotHash,original,candidate},approval,{researchId:id,researchRevision:revision});}
export function rollbackRelease(root,approval){root=realpathSync(root);const a=active(root);if(!a||a.state!=='CANDIDATE')throw Error('NO_ROLLBACK_OR_SOURCE_CONFLICT');if(approval!==a.record.sourceHash)throw Error('EXACT_HUMAN_APPROVAL_REQUIRED');if(!Number.isInteger(a.record.mode)||a.record.mode<0||a.record.mode>0o777)throw Error('INVALID_RELEASE_MODE');atomic(a.target,a.original,a.record.mode);return releaseStatus(root);}
