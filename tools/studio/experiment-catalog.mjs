/** Fixed local presets, never arbitrary commands. */
import {readFileSync} from 'node:fs';
const {experiments}=JSON.parse(readFileSync(new URL('../../architecture/research-experiments.json',import.meta.url),'utf8'));
export const experimentCatalog=Object.freeze(experiments.map(x=>Object.freeze({...x,minutes:Object.freeze(x.minutes),keywords:Object.freeze(x.keywords)})));
export function recommendExperiment(fields){
 const text=['title','notes','reproduction','nextStep'].map(k=>typeof fields?.[k]==='string'?fields[k]:'').join(' ').toLowerCase();
 const ranked=experimentCatalog.map(x=>({id:x.id,score:x.keywords.filter(k=>text.includes(k)).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 return ranked.length&&ranked[0].score>(ranked[1]?.score??0)?ranked[0].id:null;
}
