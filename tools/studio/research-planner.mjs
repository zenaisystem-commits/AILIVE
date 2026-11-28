/** Advisory local planning only. No mutation, model calls, or causal claims. */
import {createHash} from 'node:crypto';
const priorities={critical:0,high:1,normal:2,low:3};
const labels={HIGH_HUNGER:'Hoher Hunger',LOW_ENERGY:'Niedrige Energie',EMPTY_PANTRY:'Leerer Lebensmittelvorrat',EMPTY_WATER:'Leerer Wasservorrat'};
const marker=id=>`[Leitstelle:${id}]`;
const keyFor=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,24);
const runSource=runId=>({runId,type:'run',code:null,minute:null});
const ref=r=>`Teil ${r.part}, Datensatz ${r.sequence}, Weltminute ${r.minute??'unbekannt'}, Journalversion ${r.version??'unbekannt'}`;
const active=i=>!['done','archived'].includes(i.fields.status);
const taskOrder=(a,b)=>priorities[a.fields.priority]-priorities[b.fields.priority]||b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id);
export function planResearch({runs=[],evidence=null,items=[]}={}){
 const groups=new Map();
 const add=(key,{source,fields,detail,ready,live=false})=>{
  const id=keyFor(key);let g=groups.get(id);
  if(!g){g={id,source,fields,refs:[],runs:new Set(),ready:false,live:false};groups.set(id,g);}
  g.runs.add(source.runId);g.ready||=ready;g.live||=live;
  if(priorities[fields.priority]<priorities[g.fields.priority]){g.fields=fields;g.source=source;}
  if(g.refs.length<6&&!g.refs.some(r=>r.runId===source.runId&&r.detail===detail))g.refs.push({runId:source.runId,detail});
 };
 for(const run of runs.slice(0,20))for(const f of (run.findings??[]).slice(0,48)){
  const kind=f.fields.kind;
  add(['report',kind,f.source.code??f.fields.title],{source:f.source,fields:f.fields,detail:f.fields.notes,ready:kind==='bug'});
 }
 if(evidence&&runs.some(r=>r.id===evidence.runId)&&Array.isArray(evidence.signals)){
  const clean=['READING','WAITING','END_SEEN'].includes(evidence.state);
  for(const s of evidence.signals.slice(0,66)){
   if(!Object.hasOwn(labels,s.code))continue;
   const title=labels[s.code]+(s.personId?' · '+s.personId:'');
   const ready=clean&&s.observations>=3&&Number.isSafeInteger(s.first?.minute)&&Number.isSafeInteger(s.last?.minute)&&s.last.minute>s.first.minute;
   add(['live',s.code,s.personId],{source:runSource(evidence.runId),live:true,ready,detail:`${s.observations}/${s.known} bekannte Stichproben; ${ref(s.first)} bis ${ref(s.last)}.`,fields:{title,kind:'observation',priority:'normal',status:'open',notes:'Wiederholtes Lebenssignal im begrenzten Beobachtungsfenster. Kein Fehler- oder Kausalnachweis.',reproduction:'',nextStep:'Journal, Entscheidungen und Gegenbeispiele prüfen; bei Erholung oder fehlender Evidenz zunächst weiter beobachten.',outcome:''}});
  }
  const clusters=new Map();for(const f of (evidence.failures??[]).slice(0,24)){
   if(f.stage!=='FAILED'||!f.personId||!f.reason)continue;
   const key=JSON.stringify([f.personId,f.reason]);if(!clusters.has(key))clusters.set(key,new Map());clusters.get(key).set(f.trace,f);
  }
  for(const [key,cluster] of clusters){const values=[...cluster.values()];if(values.length<2)continue;const [person,reason]=JSON.parse(key),minutes=new Set(values.map(f=>f.first.minute).filter(Number.isSafeInteger));
   add(['failed',person,reason],{source:runSource(evidence.runId),live:true,ready:clean&&values.length>=3&&minutes.size>=2,detail:`${values.length} unterschiedliche Intent-Referenzen im Fenster; ${values.slice(0,3).map(f=>ref(f.first)).join('; ')}.`,fields:{title:`Fehlgeschlagene Handlungen · ${person}`.slice(0,160),kind:'observation',priority:'normal',status:'open',notes:`Gemeldeter Grund: ${reason}. Fehlgeschlagene Handlungen können normales Weltverhalten sein.`,reproduction:'',nextStep:'Vorbedingungen, spätere erfolgreiche Handlungen und Entscheidungsverlauf vergleichen.',outcome:''}});
  }
 }
 const all=[...groups.values()].map(g=>{
  const linked=items.filter(i=>i.fields.reproduction.includes(marker(g.id))).sort(taskOrder);
  // An older completed question does not establish that a new run is resolved.
  const matching=linked.find(i=>active(i))??([...g.runs].every(runId=>linked.some(i=>i.source?.runId===runId))?linked.find(i=>g.runs.has(i.source?.runId)):undefined);
  const ready=g.ready||(!g.live&&g.runs.size>=2&&g.fields.kind==='observation'&&g.fields.title!=='Begrenzte Beobachtungsdaten');
  const reproduction=[marker(g.id),...g.refs.map(r=>`${r.runId}: ${r.detail}`)].join('\n').slice(0,1200);
  const steps=ready?(g.fields.kind==='bug'?['Abschluss- und Statusdaten abgleichen','Betroffene technische Komponente und Gegenbeispiele bestimmen','Isolierten Reproduktionsversuch planen']:['Ereignis- und Entscheidungsverlauf rekonstruieren','Alternative Erklärungen und erfolgreiche Gegenbeispiele suchen','Vergleichsexperiment in separater Welt planen']):['Weitere vollständige Stichproben abwarten','Erneut bewerten, bevor Ursachen vermutet werden'];
  return {id:g.id,steps,decision:matching?'linked':ready?'investigate':'watch',linkedId:matching?.id??null,linkedStatus:matching?.fields.status??null,source:g.source,fields:{...g.fields,reproduction},runCount:g.runs.size,references:g.refs,live:g.live};
 });
 const order={investigate:0,watch:1,linked:2};all.sort((a,b)=>order[a.decision]-order[b.decision]||priorities[a.fields.priority]-priorities[b.fields.priority]||b.runCount-a.runCount||a.id.localeCompare(b.id));
 const queue=items.filter(active).sort(taskOrder).slice(0,20).map(i=>({id:i.id,revision:i.revision,title:i.fields.title,priority:i.fields.priority,status:i.fields.status,nextStep:i.fields.nextStep}));
 return {coverage:{runs:runs.length,liveRun:evidence?.runId??null,liveState:evidence?.state??'NO_TRACKED_RUN',suggestions:all.length,openTasks:items.filter(active).length},suggestions:all.slice(0,30),queue};
}
