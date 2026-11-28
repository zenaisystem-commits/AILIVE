/** Fixed, trusted synthetic incident scenarios. No live data, model-authored commands or world changes. */
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {supervise} from '../alpha-watchdog.mjs';
const sample="process.send({channel:'alw-observation-v1',phase:'sample',minute:12,version:20});";
const idle="setInterval(()=>{},100);";
export const SCENARIOS=Object.freeze({
 HEARTBEAT_TIMEOUT:{code:sample+"process.on('SIGTERM',()=>{});setTimeout(()=>{while(true){}},50)",signal:'SIGKILL'},
 NO_SIMULATION_PROGRESS:{code:sample+`setInterval(()=>{${sample}},40);process.on('SIGTERM',()=>process.exit(0))`},
 HEARTBEAT_REGRESSION:{code:sample+"setTimeout(()=>process.send({channel:'alw-observation-v1',phase:'sample',minute:11,version:19}),50);"+idle},
});
export async function replayIncident(code){
 if(!Object.hasOwn(SCENARIOS,code))throw Error('NO_TRUSTED_SCENARIO');
 const scenario=SCENARIOS[code],root=mkdtempSync(join(tmpdir(),'alw-incident-'));
 try{const entry=join(root,'child.mjs');writeFileSync(entry,scenario.code);const r=await supervise({root,entry,args:[],developerEnabled:false,startupMs:3000,heartbeatMs:500,progressMs:1000,shutdownMs:1000,killGraceMs:150,pollMs:20});const records=readFileSync(join(r.directory,'watchdog.jsonl'),'utf8').trim().split('\n').map(JSON.parse);const pass=r.reason===code&&r.code===1&&(!scenario.signal||r.signal===scenario.signal)&&records.filter(x=>x.kind==='CHILD_STARTED').length===1&&records.some(x=>x.kind==='READY')&&records.some(x=>x.kind==='END'&&x.clean===false);return {scenario:code,status:pass?'PASS':'FAIL',actualReason:r.reason,scope:'synthetic protective response; not a reconstruction of the real world failure'};}finally{rmSync(root,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){try{const r=await replayIncident(process.argv[2]);console.log('ALW_INCIDENT_RESULT '+JSON.stringify(r));process.exitCode=r.status==='PASS'?0:42;}catch{process.exitCode=2;}}
