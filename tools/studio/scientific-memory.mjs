/** Read-only scientific index over immutable lab reports. No new store or world access. */
import {createHash} from 'node:crypto';
import {lstatSync,readdirSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
const engineRoot=resolve(import.meta.dirname,'../..');
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
// Conservative invalidation: source, executable build, rules, runtime and lab methodology.
const paths=['simulation/src','simulation/dist','simulation/adapters','simulation/sandbox-web','simulation/package.json','simulation/package-lock.json','simulation/scripts/research-lab-worker.mjs','mind','memory','render','architecture','tools/studio/research-lab.mjs','tools/studio/experiment-catalog.mjs','tools/studio/scientific-memory.mjs'];
export function experimentProvenance(root=engineRoot){
 const files=[];
 function walk(p){const s=lstatSync(join(root,p));if(s.isSymbolicLink())throw Error('MEMORY_UNSAFE_SOURCE');if(s.isDirectory()){for(const name of readdirSync(join(root,p)).sort())if(!['node_modules','.git'].includes(name))walk(p+'/'+name);return;}if(!s.isFile())throw Error('MEMORY_UNSAFE_SOURCE');if(/\.test\.[cm]?[jt]sx?$/.test(p)||/\.(md|map)$/.test(p))return;if(s.size>16*1024*1024||files.length>=3000)throw Error('MEMORY_SOURCE_LIMIT');files.push([p,createHash('sha256').update(readFileSync(join(root,p))).digest('hex')]);}
 for(const p of paths)walk(p);
 const runtime={node:process.versions.node,sqlite:process.versions.sqlite??null,platform:process.platform,arch:process.arch};
 return {schema:1,hash:sha({runtime,files}),runtime,files:files.length};
}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function samples(r){const a=r.a?.samples,b=r.b?.samples;if(!Number.isSafeInteger(r.minutes)||r.minutes<1||r.minutes>240||!Array.isArray(a)||!Array.isArray(b)||a.length!==r.minutes+1||b.length!==a.length)return null;
 if(!a.every((x,i)=>Number.isSafeInteger(x?.minute)&&x.minute===a[0].minute+i&&x.minute===b[i]?.minute&&Number.isSafeInteger(x.version)&&Number.isSafeInteger(b[i].version)&&digest(x.stateHash)&&digest(b[i].stateHash))||a[0].stateHash!==b[0].stateHash||r.a.verifiedVersion!==a.at(-1).version||r.b.verifiedVersion!==b.at(-1).version)return null;
 return {a,b};}
function result(r){
 if(r.status!=='completed'||r.sourceUnchanged!==true)return {state:'inconclusive',claim:'Versuch nicht abgeschlossen oder Originalschutz nicht bestätigt.'};
 const pair=samples(r);if(!pair)return {state:'inconclusive',claim:'Stichproben oder Abschlussbelege unvollständig.'};
 const {a,b}=pair, same=a.every((x,i)=>x.stateHash===b[i].stateHash), end=a.at(-1).minute;
 if(r.kind==='repeat'||r.kind==='restart'){
  if(r.kind==='restart'&&(r.a.restartAt!==null||r.b.restartAt!==b[Math.floor(r.minutes/2)].minute))return {state:'inconclusive',claim:'Neustart nicht belegt.'};
  return {state:same?'supported-in-scope':'counterexample-in-scope',claim:same?'Gemessene Zustandshashes waren in diesem Vergleich identisch.':'Mindestens ein gemessener Zustandshash wich ab. Die Ursache ist offen.'};
 }
 if(r.kind==='delivery-delay'){
  const i=r.b.intervention;if(i?.status!=='applied'||r.comparison?.experimentApplied!==true||!Number.isSafeInteger(i.originalDue)||!Number.isSafeInteger(i.delayedDue)||i.delayedDue-i.originalDue!==60||!Number.isSafeInteger(i.minute)||i.minute<a[0].minute||i.minute>=end||i.originalDue<=i.minute||typeof i.orderId!=='string')return {state:'inconclusive',claim:'Keine gültige Lieferintervention belegt.'};
  const index=i.minute-a[0].minute;
  if(a[index].procurement?.pending?.id!==i.orderId||a[index].procurement.pending.deliverAt!==i.originalDue||b[index+1].procurement?.delay?.orderId!==i.orderId||b[index+1].procurement.delay.deliverAfter!==i.delayedDue)return {state:'inconclusive',claim:'Lieferintervention nicht durch Stichproben bestätigt.'};
  const lastA=a.at(-1),lastB=b.at(-1);
  return {state:'observation',claim:end<i.originalDue?'Liefertermin um 60 Weltminuten verschoben. Der Versuch endete vor dem ursprünglichen Liefertermin; die Versorgungswirkung bleibt offen.':'Liefertermin um 60 Weltminuten verschoben. Gemessene Unterschiede sind Beobachtungen; die Versorgungswirkung bleibt eine offene Hypothese.',observations:{foodDelta:finite(lastA.food)&&finite(lastB.food)?lastB.food-lastA.food:null,waterDelta:finite(lastA.water)&&finite(lastB.water)?lastB.water-lastA.water:null}};
 }
 if(['scarcity','equipment-wear','specialist-absence'].includes(r.kind)){
  const lastA=a.at(-1),lastB=b.at(-1);
  const label=r.kind==='scarcity'?'Knappheit & Preissignal':r.kind==='equipment-wear'?'Geräteverschleiß & Wartung':'Ausfall der Marktkraft';
  const iv=r.b?.intervention;
  const statusNote=iv?.status==='applied'?'Mit Lieferverzögerung in B verglichen.':'Langzeitbeobachtung auf isolierten Kopien.';
  return {state:'observation',claim:`${label} (${r.minutes} Min.): ${statusNote} Messunterschiede bleiben ein Untersuchungsanlass, kein Kausalbeweis.`,observations:{foodDelta:finite(lastA.food)&&finite(lastB.food)?lastB.food-lastA.food:null,waterDelta:finite(lastA.water)&&finite(lastB.water)?lastB.water-lastA.water:null}};
 }
 return {state:'inconclusive',claim:'Unbekannter Versuchstyp.'};
}
export function scientificMemory(reports,items,current){
 const records=reports.map(r=>{const item=items.find(x=>x.id===r.research?.id);const validity=!r.provenance||r.provenance.schema!==1||!digest(r.provenance.hash)?'unknown':!current?'unknown':r.provenance.hash===current.hash?'matching-runtime':'changed-runtime';
 return {id:r.id,createdAt:r.createdAt,kind:r.kind,minutes:r.minutes,sourceHash:digest(r.sourceHash)?r.sourceHash:null,reportHash:sha(r),research:r.research??null,revisionState:!r.research?'unlinked':!item?'missing':item.revision===r.research.revision?'current':'historical',validity,...result(r),scope:'Ein einzelner Offline-Versuch mit genau diesem Ausgangsspielstand und Messfenster; kein allgemeiner Kausalnachweis.'};});
 // Same task/experiment is a hint, never permission to skip a test or close a question.
 return {records,links:items.map(x=>({id:x.id,revision:x.revision,records:records.filter(r=>r.research?.id===x.id).map(r=>r.id)})).filter(x=>x.records.length)};
}
