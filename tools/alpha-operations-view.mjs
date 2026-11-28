/** Read-only projection of the current supervised run. Never expose raw logs, keys or patch contents. */
import {openSync,closeSync,fstatSync,readSync,readdirSync,constants} from 'node:fs';
import {join,dirname,resolve,basename} from 'node:path';
import {releaseStatus} from './alpha-release-manager.mjs';
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const code=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v)?v:null;
const date=v=>typeof v==='string'&&v.length<40&&Number.isFinite(Date.parse(v))?v:null;
const sourcePath=v=>typeof v==='string'&&v.length<=180&&/^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:mjs|js|cjs|ts|tsx|jsx)$/.test(v)&&!v.split('/').some(x=>['data','logs','node_modules','memory','credentials','secrets'].includes(x))?v:null;
const short=v=>typeof v==='string'?v.slice(0,1200):null;
function readJson(file,max=256*1024){let fd;try{fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);const st=fstatSync(fd);if(!st.isFile()||st.size>max)return null;const bytes=Buffer.alloc(st.size);if(readSync(fd,bytes,0,bytes.length,0)!==bytes.length)return null;return JSON.parse(bytes.toString('utf8'));}catch{return null;}finally{if(fd!==undefined)closeSync(fd);}}
const totals=v=>v?{calls:count(v.calls),microUSD:count(v.micro)}:null;
export function createOperationsView({root,directory,gemini=false,geminiStatus=()=>null,now=Date.now}={}){
 const base=join(resolve(root),'logs','alpha-watchdog');
 const dir=typeof directory==='string'?resolve(directory):null;
 const valid=dir&&dirname(dir)===base&&/^run-[a-zA-Z0-9]+$/.test(basename(dir));
 return ()=>{
  const status=valid?readJson(join(dir,'status.json')):null;
  const updatedAt=date(status?.updatedAt),ageMs=updatedAt?Math.max(0,now()-Date.parse(updatedAt)):null;
  const finalState=status?.phase==='ended'&&status?.clean===true&&status?.finalState?.clean===true&&count(status.finalState.checkpointVersion)===count(status.finalState.version)?status.finalState:null;
  const fresh=status?.phase!=='ended'&&ageMs!==null&&ageMs<=Math.max(30000,(count(status?.heartbeatMs)??180000));
  const agentDir=valid?join(dir,'developer'):null;
  const agent=agentDir?readJson(join(agentDir,'agent-status.json')):null;
  const budget=readJson(join(root,'logs','alpha-developer','budget.json'));
  let files=[];try{if(agentDir)files=readdirSync(agentDir).filter(n=>/^[A-Z][A-Z0-9_]{0,79}\.json$/.test(n)).slice(0,64);}catch{}
  const incidents=files.map(n=>readJson(join(agentDir,n))).filter(x=>x&&code(x.event?.code)).map(x=>({code:code(x.event.code),minute:count(x.event.minute),status:code(x.status),target:sourcePath(x.target),verification:code(x.verificationStatus),incidentCheck:code(x.incidentCheck),reservationMicroUSD:count(x.reservationMicroUSD),knowledge:code(x.knowledge),previousStatus:code(x.previousFinding?.status)})).sort((a,b)=>(b.minute??-1)-(a.minute??-1));
  const final=valid?readJson(join(dir,'abschluss.json'),4*1024*1024):null;
  let g=null;try{g=gemini?geminiStatus():null;}catch{}
  let release={state:"UNKNOWN",target:null};try{const r=releaseStatus(root);release={state:code(r.state),target:sourcePath(r.target)};}catch{}
  return {release,report:final?{reason:code(final.supervisor?.reason),clean:final.supervisor?.clean===true,observationStatus:code(final.observation?.status),samples:count(final.observation?.samples),startMinute:count(final.observation?.startMinute),endMinute:count(final.observation?.endMinute)}:null,run:{id:valid?basename(dir):null,phase:code(status?.phase),minute:count(finalState?.minute??status?.minute),version:count(finalState?.version??status?.version),lastHeartbeatMinute:count(status?.minute),lastHeartbeatVersion:count(status?.version),reason:code(status?.reason),updatedAt,ageMs,fresh,freeBytes:count(status?.freeBytes)},
   warnings:(Array.isArray(status?.warnings)?status.warnings:[]).slice(-40).filter(w=>code(w?.code)).map(w=>({code:code(w.code),minute:count(w.minute),time:date(w.time)})),
   developer:{enabled:status?.developerEnabled===true,process:agent?.status==='ENDED'?'ended':code(status?.developerProcess),provider:agent?.provider==='radium'?'radium':agent?.provider==='local'?'local':null,status:code(agent?.status),qa:status?.patchQA===true,budgetMicroUSD:count(agent?.budgetMicroUSD),reservedMicroUSD:count(budget?.reservedMicro),discovery:agent?.discovery?{files:count(agent.discovery.files),sources:count(agent.discovery.sources),reused:count(agent.discovery.reused),limited:agent.discovery.limited===true}:null,memory:agent?.memory?{available:agent.memory.available===true,records:count(agent.memory.records)}:null,incidents},
   gemini:{enabled:gemini,model:short(g?.model),dailyLimit:count(g?.daily),dayLimitMicroUSD:count(g?.dayMicro),monthLimitMicroUSD:count(g?.monthMicro),day:totals(g?.day),month:totals(g?.month),lastStatus:code(g?.lastStatus),lastBlock:code(g?.lastBlock)}};
 };
}
