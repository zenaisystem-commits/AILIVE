/** Noninteractive hosted entry. No credentials from HOME, no Docker, no release UI. */
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {writeSync,closeSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {requireWorldReady} from './alpha-restore-guard.mjs';
import {acquireOperation,operationEnvironment} from './operation-lock.mjs';
import {releaseStatus} from './alpha-release-manager.mjs';
import {createDashboardGateway} from './alpha-dashboard-gateway.mjs';
import {supervise} from './alpha-watchdog.mjs';
const root=resolve(import.meta.dirname,'..');
let unlock,gateway,readyFd=Number(process.env.ALW_HOSTED_READY_FD),safeToUnlock=true,parentPoll;
try{
 const port=Number(process.env.ALW_SANDBOX_PORT),tick=Number(process.env.ALW_AUTO_TICK_MS??60000),mode=process.env.ALW_HOSTED_PROVIDER_MODE??'offline';
 const bridge=process.env.ALW_HOSTED_BRIDGE_TOKEN,parent=Number(process.env.ALW_HOSTED_PARENT_PID);
 if(process.argv.length!==2||!Number.isSafeInteger(port)||port<1||port>65535||!Number.isSafeInteger(tick)||tick<100||!Number.isSafeInteger(readyFd)||readyFd<3||!bridge||bridge.length!==64||!['offline','live'].includes(mode)||!Number.isSafeInteger(parent)||parent<1||process.ppid!==parent)throw Error('INVALID_HOSTED_SETTINGS');
 unlock=acquireOperation(root);requireWorldReady(root);
 if(!['NONE','ORIGINAL'].includes(releaseStatus(root).state))throw Error('HOSTED_RELEASE_REVIEW_REQUIRED');
 const env=Object.fromEntries(['PATH','HOME','TMPDIR','LANG','LC_ALL'].filter(k=>process.env[k]!==undefined).map(k=>[k,process.env[k]]));
 const preflightEnv={...env};
 Object.assign(env,{ALW_AUTO_TICK_MS:String(tick),ALW_ALPHA_DEVELOPER:'1',ALW_OPEN_BROWSER:'0',ALW_SIM_TOKEN:randomBytes(24).toString('hex')});
 if(mode==='live'){
  for(const key of ['GEMINI_API_KEY','RADIUM_API_KEY','ALW_ALPHA_GEMINI_DAILY','ALW_DEVELOPER_BUDGET_USD'])if(process.env[key])env[key]=process.env[key];
  if(!env.GEMINI_API_KEY&&!env.RADIUM_API_KEY)throw Error('HOSTED_LIVE_KEY_REQUIRED');
 }
 for(const check of ['check-architecture.mjs','check-runtime-build.mjs','verify-strategy-contract.mjs']){
  const result=spawnSync(process.execPath,[`tools/${check}`],{cwd:root,env:preflightEnv,stdio:'inherit',timeout:30000});
  if(result.status!==0)throw Error('HOSTED_PREFLIGHT_FAILED: '+check);
 }
 if(process.ppid!==parent)throw Error('HOSTED_PARENT_EXITED');
 const gemini=!!env.GEMINI_API_KEY;
 gateway=await createDashboardGateway({root,port,token:env.ALW_SIM_TOKEN,gemini,bridgeToken:bridge});
 if(process.ppid!==parent)throw Error('HOSTED_PARENT_EXITED');
 safeToUnlock=false;
 const running=supervise({root,args:[gemini?'--alpha-gemini':'--alpha-observe'],env:operationEnvironment(env,unlock),gateway,heartbeatMs:Math.max(180000,tick*4),progressMs:Math.max(300000,tick*6)});
 // A SIGKILL of the Python host does not leave the isolated world running.
 parentPoll=setInterval(()=>{if(process.ppid!==parent){clearInterval(parentPoll);console.error('HOSTED_PARENT_EXITED: closing supervised world');process.kill(process.pid,'SIGTERM');}},1000);parentPoll.unref();
 writeSync(readyFd,'READY\n');closeSync(readyFd);readyFd=-1;
 const result=await running;safeToUnlock=true;
 console.log('Hosted Alpha ended:',result.reason);process.exitCode=result.code;
}catch(e){console.error('Hosted Alpha:',e.message);process.exitCode=1;}
finally{clearInterval(parentPoll);try{if(gateway)await gateway.close();if(safeToUnlock)unlock?.();}finally{if(readyFd>=3)try{closeSync(readyFd);}catch{}}}
