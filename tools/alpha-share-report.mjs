/** Minimal shareable Alpha report. No raw text, identifiers, credentials, or save data. */
import {lstatSync,readdirSync,readFileSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {summarizeObservation} from './alpha-observation-report.mjs';
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,number(o?.[k])]));
const warningCodes=['LOW_ENERGY','HIGH_HUNGER','EMPTY_PANTRY','EMPTY_WATER','NO_PROGRESS_OBSERVED','SLOW_SIMULATION_OBSERVED','SAMPLED_REST_WITHOUT_ENERGY_GAIN','CLOCK_ERROR'];
function aggregateResidents(residents){
 const rows=Object.values(residents??{});
 const extrema=(key,fn)=>{const values=rows.map(r=>number(r?.[key])).filter(v=>v!==null);return values.length?fn(...values):null;};
 return {observed:rows.length,maxSampledHunger:extrema('maxHunger',Math.max),minSampledEnergy:extrema('minEnergy',Math.min),withRestSamples:rows.filter(r=>number(r?.restSamples)>0).length};
}
export function projectShareRun(r){
 return {status:r.status==='CLOSED'?'CLOSED':'PARTIAL_OR_ERROR',mindMode:r.mindMode==='rules'?'rules':r.mindMode==='gemini'?'gemini':'other_or_unknown',
  ...pick(r,['startMinute','endMinute','samples','records','invalid','sequenceGaps','partGaps','lifecycleErrors','peakSampledRssBytes']),
  food:pick(r.resources?.pantry,['samples','emptySamples','minTotal','maxTotal']),water:pick(r.resources?.water,['samples','minCurrent','maxCurrent']),
  residents:aggregateResidents(r.residents),warnings:Object.fromEntries(warningCodes.map(k=>[k,number(r.warnings?.[k])??0])),
  aggregationTruncated:r.aggregationLimits?.truncated===true};
}
function directory(path){const st=lstatSync(path);if(!st.isDirectory()||st.isSymbolicLink())throw Error('UNSAFE_REPORT_DIRECTORY');}
export async function createShareReport(root){
 const source=join(root,'logs','alpha-observation');
 let entries;try{directory(join(root,'logs'));directory(source);entries=readdirSync(source,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')throw Error('NO_OBSERVATION_RUNS');throw e;}
 const candidates=entries.filter(e=>/^run-[A-Za-z0-9_-]+$/.test(e.name)).sort((a,b)=>a.name.localeCompare(b.name));
 if(!candidates.length)throw Error('NO_OBSERVATION_RUNS');
 const runs=[];
 for(const entry of candidates){
  try{const path=join(source,entry.name);directory(path);
   for(const part of readdirSync(path,{withFileTypes:true}).filter(e=>/^part-\d{6}\.jsonl$/.test(e.name))){const st=lstatSync(join(path,part.name));if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw Error('UNSAFE_REPORT_PART');}
   runs.push(projectShareRun(await summarizeObservation(path)));
  }catch{runs.push({status:'PARTIAL_OR_ERROR',reason:'UNREADABLE_OBSERVATION'});}
 }
 const version=/^Alpha 0\.1 (DEV[0-9A-Za-z]+|RC[1-9][0-9]*)(?:\s|$)/.exec(readFileSync(join(root,'VERSION'),'utf8'))?.[1]??'unknown';
 const result={schema:1,release:version,scope:'Sampled observations only; not a canonical replay, full welfare assessment or continuous measurement. Run order is unspecified.',status:runs.every(r=>r.status==='CLOSED')?'CLOSED':'PARTIAL_OR_ERROR',runs};
 const base=join(root,'logs','alpha-share');mkdirSync(base,{recursive:true,mode:0o700});directory(base);
 const out=mkdtempSync(join(base,'export-'));const file=join(out,'ALPHA_TESTBERICHT.json');
 writeFileSync(file,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600,flush:true});return {file,status:result.status,runs:runs.length};
}
