/**
 * Bounded local test subprocess. No shell, no external services or production
 * world files. The caller receives the actual exit status and a concise tail.
 */
import {spawn} from 'node:child_process';
import {performance} from 'node:perf_hooks';

export const PROCESS_TIMEOUT_EXIT = 124;
const TAIL_LIMIT = 24_000;
const trimTail = s => s.length <= TAIL_LIMIT ? s : s.slice(-TAIL_LIMIT);

export function tapCounts(output){
  const count=name=>{
    // The test runner can report summaries from multiple process streams.
    // The final summary is authoritative for that one subprocess.
    const found=[...output.matchAll(new RegExp(`^(?:#|ℹ)\\s+${name}\\s+(\\d+)\\s*$`,'gmu'))];
    return found.length?Number(found.at(-1)[1]):null;
  };
  return {tests:count('tests'),passed:count('pass'),failed:count('fail'),skipped:count('skipped')};
}

export function runBoundedProcess(command,args,{cwd,timeoutMs,onOutput=()=>{},env=process.env}={}){
  if(typeof command!=='string'||!command||!Array.isArray(args)||
     !Number.isSafeInteger(timeoutMs)||timeoutMs<10)
    throw new TypeError('INVALID_TEST_PROCESS');
  return new Promise(resolve=>{
    const started=performance.now();
    let tail='',timedOut=false,done=false,error=null,interrupted=false;
    const detached=process.platform!=='win32';
    const child=spawn(command,args,{cwd,env,detached,stdio:['ignore','pipe','pipe'],shell:false});
    const write=buf=>{
      const content=String(buf);
      tail=trimTail(tail+content);
      onOutput(content);
    };
    child.stdout.on('data',write);
    child.stderr.on('data',write);
    child.once('error',e=>{error=e;});
    const kill=signal=>{
      if(child.pid){
        try{if(detached)process.kill(-child.pid,signal);else child.kill(signal);}catch(e){if(e.code!=='ESRCH')throw e;}
      }
    };
    let escalation;
    const terminate=()=>{kill('SIGTERM');if(!escalation)escalation=setTimeout(()=>{if(!done)kill('SIGKILL');},1500).unref();};
    const onInterrupt=()=>{interrupted=true;terminate();};
    process.once('SIGINT',onInterrupt);
    process.once('SIGTERM',onInterrupt);
    const limit=setTimeout(()=>{
      timedOut=true;
      // The same bounded escalation applies to timeout and user cancellation.
      terminate();
    },timeoutMs);
    child.once('close',(code,signal)=>{
      done=true;clearTimeout(limit);clearTimeout(escalation);
      process.removeListener('SIGINT',onInterrupt);
      process.removeListener('SIGTERM',onInterrupt);
      const durationMs=Math.round(performance.now()-started);
      resolve({exitCode:interrupted?130:timedOut?PROCESS_TIMEOUT_EXIT:error?127:code??1,
        timedOut,interrupted,signal,error:error?.message??null,durationMs,
        tail,counts:tapCounts(tail)});
    });
  });
}
