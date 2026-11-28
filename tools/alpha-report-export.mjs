#!/usr/bin/env node
/** Export offline observation summaries without altering logs or the world. */
import {mkdirSync,mkdtempSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {summarizeObservation} from './alpha-observation-report.mjs';

export async function exportReports(root){
 const source=join(root,'logs','alpha-observation');
 let entries;
 try{entries=readdirSync(source,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')throw Error('NO_OBSERVATION_RUNS');throw e;}
 const runs=entries.filter(e=>e.isDirectory()&&/^run-[A-Za-z0-9_-]+$/.test(e.name)).map(e=>e.name).sort();
 if(!runs.length)throw Error('NO_OBSERVATION_RUNS');
 const base=join(root,'logs','alpha-reports');mkdirSync(base,{recursive:true,mode:0o700});
 const directory=mkdtempSync(join(base,'export-'));
 const results=[];
 const write=(file,data)=>writeFileSync(join(directory,file),JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const name of runs){
  let report;
  try{report=await summarizeObservation(join(source,name));}catch(e){report={status:'PARTIAL_OR_ERROR',error:e.code??e.message};}
  write(`${name}.json`,report);
  results.push({run:name,status:report.status,samples:report.samples??null,startMinute:report.startMinute??null,endMinute:report.endMinute??null});
 }
 const status=results.every(r=>r.status==='CLOSED')?'CLOSED':'PARTIAL_OR_ERROR';
 write('index.json',{status,scope:'offline sampled evidence, not canonical verification; run after stopping Alpha',runs:results});
 return {directory,status,runs:results};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{if(process.argv.length!==2)throw Error('INVALID_ARGUMENTS');const result=await exportReports(resolve(import.meta.dirname,'..'));console.log(`Auswertung: ${result.directory}`);for(const r of result.runs)console.log(`${r.run}: ${r.status} (${r.samples??'unbekannt'} Stichproben)`);console.log('Nur Stichproben, keine kanonische Replay-Freigabe. Protokolle sind privat.');if(result.status!=='CLOSED')process.exitCode=2;}
 catch(e){console.error('Auswertung:',e.message);process.exitCode=1;}
}
