/** Local, append-only runtime diagnostics. No API tokens, prompts or private journal payloads. */
import {mkdirSync,openSync,writeSync,closeSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {format} from 'node:util';

const MARKERS=/^(?:MarketSaleCompletedV1|MarketShiftChangedV1|MarketEmploymentAcceptedV1|MarketEmploymentEndedV1|ConstructionCompletedV[12]|WaterCatchmentChangedV1|ActionCompletedV2|LocalMoveInterruptedV1)$/;
const MAX_BYTES=3_000_000;
const stamp=()=>new Date().toISOString();

export function createLiveDiagnostics({root,token='',directory=process.env.ALW_LOG_DIR}={}){
 const dir=directory?resolve(directory):join(root,'logs');
 const started=stamp().replace(/[:.]/g,'-');
 let fd=null,bytes=0,closed=false,overflow=false;
 const originalWarn=console.warn,originalError=console.error;
 const secrets=[token,...Object.entries(process.env).filter(([key,value])=>
  value&&value.length>=8&&/(?:API_KEY|_TOKEN|SECRET|PASSWORD|AUTHORIZATION)/i.test(key)).map(([,value])=>value)].filter(Boolean);
 const redact=value=>{
  let output=String(value);
  for(const secret of secrets)output=output.split(secret).join('[REDACTED]');
  return output.replace(/Bearer\s+\S+/gi,'Bearer [REDACTED]')
   .replace(/(api[_ -]?key\s*[:=]\s*)\S+/gi,'$1[REDACTED]');
 };
 try{
  mkdirSync(dir,{recursive:true,mode:0o700});
  const path=join(dir,`session-${started}-${process.pid}.jsonl`);
  fd=openSync(path,'wx',0o600);
  function write(kind,data={}){
   if(closed||fd===null)return;
   try{
    const line=redact(JSON.stringify({time:stamp(),kind,...data}))+'\n';
    if(bytes+Buffer.byteLength(line)>MAX_BYTES){
     if(!overflow){overflow=true;const final=JSON.stringify({time:stamp(),kind:'LOG_SIZE_LIMIT',limitBytes:MAX_BYTES})+'\n';writeSync(fd,final);originalWarn(`Diagnose-Datei voll: ${path}`);}
     return;
    }
    bytes+=Buffer.byteLength(line);writeSync(fd,line);
   }catch(error){originalError('Diagnose-Schreibfehler:',error.message);closed=true;try{closeSync(fd)}catch{}fd=null;}
  }
  console.warn=(...args)=>{write('WARNING',{message:format(...args).slice(0,4000)});originalWarn(...args);};
  console.error=(...args)=>{write('ERROR',{message:format(...args).slice(0,7000)});originalError(...args);};
  const unhandled=error=>write('UNCAUGHT_EXCEPTION',{message:error?.stack??String(error)});
  process.on('uncaughtExceptionMonitor',unhandled);
  let previous={minute:null,version:null,lastSale:null,construction:null,market:null,realSampleTime:null},cursor=null,stalls=0,slowSamples=0;
  let app=null;
  function sample(){
   if(!app||closed)return;
   try{
    const world=app.world,frame=world.frame(),clock=app.clockStatus();
    const market=world.localMarketState(),building=world.constructionState();
    const marketReadModel=app.marketDiagnostics?.();
    const latestSale=market?.recentSales?.at(-1)??null;
    const lastSaleId=latestSale?.id??null;
    const activeProject=building?.project;
    const project=activeProject?{
     id:activeProject.id,status:activeProject.status,workMinutes:activeProject.workMinutes,
     blueprintId:activeProject.blueprintId
    }:null;
    const stands=market?Object.entries(market.stalls??{}).map(([id,stall])=>({
     id,stock:stall.stock,staffId:stall.shift?.personId??null,openedAt:stall.shift?.openedAt??null,
     demand:marketReadModel?.stands?.find(item=>item.id===id)?.demand??null
    })):[];
    const running=clock.running===true;
    const now=Date.now(),elapsedSeconds=previous.realSampleTime===null?null:(now-previous.realSampleTime)/1000;
    const simRate=elapsedSeconds>=1&&previous.minute!==null?
     Math.round((frame.simMinute-previous.minute)/elapsedSeconds*100)/100:null;
    // Clock interval can be configured (e.g. 500ms on a Mac). Comparing the
    // observed rate against "speed" alone misses real lag at shorter ticks.
    const targetRate=clock.secondsPerMinute>0?1/clock.secondsPerMinute:null;
    if(running&&targetRate!==null&&simRate!==null&&simRate<targetRate*0.6)slowSamples++;else slowSamples=0;
    if(slowSamples===3)write('SIMULATION_SLOW',{simMinute:frame.simMinute,
      simMinutesPerSecond:simRate,target:Math.round(targetRate*100)/100});
    if(running&&elapsedSeconds>=1&&frame.simMinute===previous.minute)stalls++;else if(elapsedSeconds>=1)stalls=0;
    if(stalls===3)write('NO_SIMULATION_PROGRESS',{minute:frame.simMinute,clock});
    const performance=app.performanceDiagnostics?.()??null;
    if(performance?.advanceCalls)write('PERFORMANCE',performance);
    write('SAMPLE',{
     simMinute:frame.simMinute,worldVersion:frame.worldVersion,clock,
     residents:frame.residents.length,processedTasks:frame.stats?.processedTasks??null,
     rssMB:Math.round(process.memoryUsage().rss/1048576),simMinutesPerSecond:simRate,
     project,market:{stands,recentSales:market?.recentSales?.length??0,lastSaleId}
    });
    const state={minute:frame.simMinute,version:frame.worldVersion,lastSale:lastSaleId,construction:JSON.stringify(project),market:JSON.stringify(stands)};
    if(previous.minute!==null){
     if(lastSaleId!==previous.lastSale)write('MARKET_SALES_CHANGED',{lastSale:latestSale});
     if(state.construction!==previous.construction)write('CONSTRUCTION_CHANGED',{project});
     if(state.market!==previous.market)write('MARKET_CHANGED',{stands});
    }
    previous={...state,realSampleTime:now};
    // Public allowlisted journal feed only; no private memories, prompt or API body.
    if(cursor===null)cursor=frame.worldVersion;
    else if(frame.worldVersion>cursor){
     let pages=0;
     while(cursor<frame.worldVersion&&pages++<3){
      const feed=world.events({after:cursor,limit:300});
      for(const e of feed.items){
       if(MARKERS.test(e.type))write('PUBLIC_EVENT',{
        type:e.type,sequence:e.sequence,at:e.at,personId:e.personId??null,
        status:e.status??null,reason:e.reason??null,outcome:e.outcome??null,stage:e.stage??null
       });
      }
      if(feed.nextCursor<=cursor)break;
      cursor=feed.nextCursor;
      if(!feed.hasMore)break;
     }
     if(cursor<frame.worldVersion){write('EVENT_FEED_TRUNCATED',{from:cursor,to:frame.worldVersion});cursor=frame.worldVersion;}
    }
   }catch(error){write('DIAGNOSTICS_SAMPLE_ERROR',{message:error?.stack??String(error)});}
  }
  write('SESSION_CREATED',{node:process.version,platform:process.platform,arch:process.arch,logFormat:1});
  return {path,write,sample,attach(server){app=server;previous.minute=null;cursor=null;sample();},close(){
   if(closed)return;
   write('SESSION_ENDED');closed=true;
   console.warn=originalWarn;console.error=originalError;
   process.off('uncaughtExceptionMonitor',unhandled);
   try{closeSync(fd)}catch{}fd=null;
  }};
 }catch(error){originalWarn('Keine Diagnose-Datei angelegt:',error.message);try{if(fd!==null)closeSync(fd)}catch{}
  return {path:null,write(){},sample(){},attach(){},close(){}};
 }
}
