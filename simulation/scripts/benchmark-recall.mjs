#!/usr/bin/env node
/** Read-only ranking comparison against an explicitly supplied trusted built release. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {recallDomainMemory} from '../dist/core/domain-memory.js';
if(process.argv.length!==3)throw Error('Specify built reference project root');
const {recallDomainMemory:before}=await import(pathToFileURL(resolve(process.argv[2],'simulation/dist/core/domain-memory.js')).href);
const fixture=(n)=>({worldId:'recall_bench',simMinute:10000,people:{nora:{},tim:{}},memory:{byNpc:{nora:{records:Array.from({length:n},(_,i)=>({id:`memory-${i}`,ownerId:'nora',memoryEventId:`recall_bench:${i+1}`,sourceEventId:`recall_bench:${i+1}`,at:9500+i%20,validUntil:i%9?null:9999,subjectId:i%3?'workbench':'cupboard',actionId:i%2?'work':'study',knowledgeType:i%4?'EXPERIENCED':'OBSERVED',status:i%7?'CONFIRMED':'UNCONFIRMED',summary:i%3?'Werkbank und Holz bearbeiten':'Kühlschrank und Essen',topic:i%2?'alltag:interesse:werkbank':'alltag:erkundung:2:4',entities:['workbench','room'],propositions:[{attribute:'level',value:i}],importance:i%4+20,valence:i%5-2,confidence:100}))},tim:{records:[]}}}});
const queries=[{}, {query:''},{query:'!!!'},{query:'WERKBANK Holz',limit:5},{query:'kühlschrank',knowledgeType:'EXPERIENCED',includeUnconfirmed:false,limit:32},{subjectId:'cupboard',actionId:'work',limit:32},{query:'interesse',limit:1}];
const output=[];
for(const n of [64,256]){
 const state=fixture(n),original=structuredClone(state);
 for(const opts of queries){const a=before(state,'nora',opts),b=recallDomainMemory(state,'nora',opts);assert.deepEqual(b,a);if(b.length){b[0].memory.entities.push('mutated');b[0].memory.propositions[0].value=-1;assert.deepEqual(recallDomainMemory(state,'nora',opts),a);}}
 assert.deepEqual(state,original);assert.deepEqual(recallDomainMemory(state,'tim',{}),[]);
 for(const [name,opts] of [['recent5',{limit:5,includeUnconfirmed:false}],['query32',{query:'interesse werkbank',limit:32,knowledgeType:'EXPERIENCED',includeUnconfirmed:false}]]){
  const funcs={before:()=>before(state,'nora',opts),after:()=>recallDomainMemory(state,'nora',opts)};
  for(let i=0;i<30;i++){funcs.before();funcs.after();}
  const rounds=[];const calls=150;
  for(let i=0;i<7;i++){const row={};for(const k of i%2?['after','before']:['before','after']){const start=performance.now();for(let j=0;j<calls;j++)funcs[k]();row[k]=(performance.now()-start)*1000/calls;}rounds.push(row);}
  const median=k=>rounds.map(r=>r[k]).sort((a,b)=>a-b)[3];output.push({records:n,query:name,calls,rounds,median:{before:median('before'),after:median('after')}});
 }
}
console.log(JSON.stringify({node:process.version,unit:'microseconds per call',output,limitations:'Synthetic memory records; exact ranking/filter/score equivalence and detached records; not overall engine throughput.'},null,2));
