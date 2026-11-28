/** Revision-bound manual patch QA. Only trusted Docker plans, no host execution. */
import {mkdirSync,lstatSync,openSync,fstatSync,readFileSync,writeFileSync,closeSync,fsyncSync,renameSync,rmSync,realpathSync,constants} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {readInvestigation} from './research-investigation.mjs';
import {researchInventory} from './research-store.mjs';
import {proposalDiff} from '../developer-agent/alpha-research-agent.mjs';
import {verifyCandidate,isReviewableVerification,patchTestPlan} from '../developer-agent/alpha-patch-verifier.mjs';
import {applyVerifiedStudioRelease} from '../alpha-release-manager.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const valid=(id,revision)=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)&&Number.isSafeInteger(revision)&&revision>0;
function privateDir(path,create){if(create)try{mkdirSync(path,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}const s=lstatSync(path);if(!s.isDirectory()||s.uid!==process.getuid()||(s.mode&0o077))throw Error('PATCH_STORE_UNSAFE');return path;}
function store(root,create=false){return privateDir(join(privateDir(join(root,'.ai-living-world'),create),'STUDIO_PATCH_QA'),create);}
function fileName(id,rev){if(!valid(id,rev))throw Error('INVALID_PATCH_ID');return `${id}.${rev}.json`;}
function readPrivate(path){let fd;try{fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);const s=fstatSync(fd);if(!s.isFile()||s.nlink!==1||s.uid!==process.getuid()||(s.mode&0o077)||s.size>131072)throw Error('PATCH_STORE_UNSAFE');return JSON.parse(readFileSync(fd,'utf8'));}finally{if(fd!==undefined)closeSync(fd);}}
function save(root,record){const path=join(store(root,true),fileName(record.id,record.revision)),temp=path+'.'+randomUUID();const data=JSON.stringify(record)+'\n';if(Buffer.byteLength(data)>131072)throw Error('PATCH_STORE_UNSAFE');let fd;try{fd=openSync(temp,'wx',0o600);writeFileSync(fd,data);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(temp,path);}finally{if(fd!==undefined)closeSync(fd);rmSync(temp,{force:true});}}
/** Reconstruct only the exact canonical single-hunk diff emitted by our own generator. */
export function restoreCandidate(target,source,diff){
 if(typeof diff!=='string'||diff.length>24000||!diff.endsWith('\n')||!source.endsWith('\n'))throw Error('INVALID_PATCH_DIFF');
 const rows=diff.slice(0,-1).split('\n');if(rows[0]!==`--- a/${target}`||rows[1]!==`+++ b/${target}`)throw Error('INVALID_PATCH_DIFF');
 const m=/^@@ -(\d+),(\d+) \+(\d+),(\d+) @@$/.exec(rows[2]??'');if(!m)throw Error('INVALID_PATCH_DIFF');
 const [start,oldCount,newStart,newCount]=m.slice(1).map(Number);const lines=source.slice(0,-1).split('\n');
 if(![start,oldCount,newStart,newCount].every(Number.isSafeInteger)||start<1||start!==newStart||start-1+oldCount>lines.length)throw Error('INVALID_PATCH_DIFF');
 const before=[],after=[];for(const row of rows.slice(3)){const prefix=row[0];if(![' ','-','+'].includes(prefix))throw Error('INVALID_PATCH_DIFF');if(prefix!=='+')before.push(row.slice(1));if(prefix!=='-')after.push(row.slice(1));}
 if(before.length!==oldCount||after.length!==newCount||before.some((line,i)=>line!==lines[start-1+i]))throw Error('INVALID_PATCH_DIFF');
 const candidate=[...lines.slice(0,start-1),...after,...lines.slice(start-1+oldCount)].join('\n')+'\n';if(candidate===source||proposalDiff(target,source,candidate)!==diff)throw Error('INVALID_PATCH_DIFF');return candidate;
}
function loadProposal(root,id,revision){
 const item=researchInventory(root).items.find(i=>i.id===id);if(!item||item.revision!==revision||['done','archived'].includes(item.fields.status))throw Error('RESEARCH_CONFLICT');
 const reports=['radium','adaptive'].map(mode=>readInvestigation(root,id,revision,mode)).filter(r=>r?.status==='REVIEW_ONLY'&&r.verification==='SYNTAX_ONLY'&&r.proposal);
 if(reports.length>1)throw Error('PATCH_MULTIPLE_PROPOSALS');
 const report=reports[0],p=report?.proposal;
 if(report?.status!=='REVIEW_ONLY'||report.verification!=='SYNTAX_ONLY'||!p||!digest(p.sourceHash)||!digest(p.candidateHash))throw Error('PATCH_NOT_AVAILABLE');
 if(!patchTestPlan(p.target))throw Error('PATCH_TARGET_UNSUPPORTED');
 const path=join(realpathSync(root),p.target),s=lstatSync(path);if(realpathSync(path)!==path||!s.isFile()||s.nlink!==1||s.size>32768)throw Error('PATCH_SOURCE_UNSAFE');
 const original=readFileSync(path,'utf8');if(sha(original)!==p.sourceHash)throw Error('STALE_PATCH_SOURCE');
 const candidate=restoreCandidate(p.target,original,p.diff);if(sha(candidate)!==p.candidateHash)throw Error('INVALID_PATCH_DIFF');
 return {...p,original,candidate};
}
export function patchStatus(root,id,revision){const name=fileName(id,revision);let record=null;try{record=readPrivate(join(store(root),name));if(record.schema!==1||record.id!==id||record.revision!==revision||!record.qa)throw Error('PATCH_STORE_UNSAFE');}catch(e){if(e.code!=='ENOENT')throw Error('PATCH_STORE_UNSAFE');}
 let proposal;try{proposal=loadProposal(root,id,revision);}catch(e){return {available:false,reason:e.message,record};}
 return {available:true,target:proposal.target,sourceHash:proposal.sourceHash,candidateHash:proposal.candidateHash,tests:patchTestPlan(proposal.target),record,reviewable:!!record&&record.qa.sourceHash===proposal.sourceHash&&record.qa.candidateHash===proposal.candidateHash&&isReviewableVerification(record.qa,proposal.target,null)};
}
/** Caller owns global operation lock; verifier override is only for trusted unit tests. */
export async function verifyResearchPatch({root,id,revision,image,verifier=verifyCandidate}){
 if(!valid(id,revision))throw Error('INVALID_PATCH_ID');if(typeof image!=='string'||!/^sha256:[a-f0-9]{64}$/.test(image))throw Error('PATCH_IMAGE_REQUIRED');
 const p=loadProposal(root,id,revision);patchStatus(root,id,revision); // reject corrupt existing record
 const qa=await verifier({root,target:p.target,sourceHash:p.sourceHash,candidateHash:p.candidateHash,candidate:p.candidate,image});
 const current=loadProposal(root,id,revision);if(current.candidateHash!==p.candidateHash)throw Error('STALE_PATCH_SOURCE');
 // Docker stdout is untrusted and may contain arbitrary text; persist only structured evidence.
 const trial=x=>x?{status:x.status,summary:x.summary??null,exitCode:x.exitCode??null}:null;
 const clean={schema:qa.schema,status:qa.status,reason:qa.reason??null,target:qa.target,sourceHash:qa.sourceHash,candidateHash:qa.candidateHash,snapshotHash:qa.snapshotHash??null,image:qa.image??null,tests:qa.tests??[],baseline:trial(qa.baseline),candidate:trial(qa.candidate),incident:qa.incident,incidentReproduced:qa.incidentReproduced,releaseApproved:qa.releaseApproved};
 save(root,{schema:1,id,revision,at:new Date().toISOString(),qa:clean});return patchStatus(root,id,revision);
}
export function approveResearchPatch(root,id,revision,approval){const p=loadProposal(root,id,revision),state=patchStatus(root,id,revision);if(!state.reviewable)throw Error('PATCH_QA_REQUIRED');return applyVerifiedStudioRelease(root,{id,revision,...p,qa:state.record.qa},approval);}
