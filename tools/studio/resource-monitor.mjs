/** Bounded Studio telemetry; no world writes or automatic process termination. */
import {performance} from 'node:perf_hooks';
const MiB=1024*1024;
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function createResourceMonitor({intervalMs=5000,read=()=>({at:performance.now(),availableBytes:process.availableMemory(),studioRssBytes:process.memoryUsage.rss(),cpu:process.cpuUsage()})}={}){
 let previous=null,pressure=false,high=0,low=0,latest={state:'unknown',availableBytes:null,studioRssBytes:null,studioCpuPercent:null,delayMs:null,backgroundPaused:false};
 function sample(){
  let r;try{r=read();}catch{r=null;}
  if(!r||!valid(r.at)||!valid(r.availableBytes)||!valid(r.studioRssBytes)||!valid(r.cpu?.user)||!valid(r.cpu?.system)){
   previous=null;high=low=0;latest={state:'unknown',availableBytes:null,studioRssBytes:null,studioCpuPercent:null,delayMs:null,backgroundPaused:pressure};return latest;
  }
  const elapsed=previous?r.at-previous.at:0,delta=previous?r.cpu.user+r.cpu.system-previous.cpu.user-previous.cpu.system:0;
  // A suspended computer is not a measurement of sustained event-loop pressure.
  const comparable=elapsed>0&&elapsed<=intervalMs*3&&delta>=0;
  const delay=comparable?Math.max(0,Math.round(elapsed-intervalMs)):null;
  const cpu=comparable?Math.round(delta/elapsed/10):null;
  const bad=r.availableBytes<256*MiB||(delay!==null&&delay>=1500);
  const good=r.availableBytes>=384*MiB&&delay!==null&&delay<500;
  if(bad){high++;low=0;}else if(good){low++;high=0;}else{high=low=0;}
  if(high>=3)pressure=true;if(low>=3)pressure=false;high=Math.min(high,3);low=Math.min(low,3);
  previous=r;latest={state:pressure?'pressure':bad?'watch':'normal',availableBytes:r.availableBytes,studioRssBytes:r.studioRssBytes,studioCpuPercent:cpu,delayMs:delay,backgroundPaused:pressure};return latest;
 }
 return {sample,snapshot:()=>({...latest})};
}
