/** Narrow, offline research projection. No raw SQL, payload export, or writable world handle. */
import {DatabaseSync} from 'node:sqlite';
import {lstatSync,realpathSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {acquireOperation} from '../alpha-operation.mjs';
const WORLD='ai-living-world-main', MAX=100, MAX_EVENT=128*1024;
const code=v=>typeof v==='string'&&/^[A-Za-z0-9_.:@-]{1,180}$/.test(v)?v:null;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const digest=v=>createHash('sha256').update(v).digest('hex');
function safeFile(p,max=Infinity){const s=lstatSync(p);if(!s.isFile()||s.nlink!==1||s.uid!==process.getuid()||s.size>max)throw Error('JOURNAL_UNSAFE');return s;}
function locate(root){
 const dir=join(root,'simulation','data','alpha-home-v1');
 for(const p of [join(root,'simulation'),join(root,'simulation','data'),dir])if(!lstatSync(p).isDirectory()||realpathSync(p)!==resolve(p))throw Error('JOURNAL_UNSAFE');
 const marker=join(dir,'alpha-home-profile.json');safeFile(marker,65536);
 const profile=JSON.parse(readFileSync(marker,'utf8'));if(profile.format!==1||profile.profile!=='ALPHA_HOME_V1')throw Error('JOURNAL_UNSAFE');
 const file=join(dir,'world.sqlite');safeFile(file);
 // Never create/recover WAL or rollback sidecars in the research reader.
 for(const suffix of ['-wal','-shm','-journal']){const side=lstatSync(file+suffix,{throwIfNoEntry:false});if(!side)continue;safeFile(file+suffix);if(suffix==='-journal'||suffix==='-wal'&&side.size!==0)throw Error('JOURNAL_RECOVERY_REQUIRED');}
 return file;
}
function project(row){
 if(typeof row.event_json!=='string')throw Error('JOURNAL_EVENT_LIMIT');
 const e=JSON.parse(row.event_json);
 if(e.worldId!==WORLD||e.seq!==row.seq||!code(e.eventId)||!code(e.type)||count(e.simMinute)===null||!Array.isArray(e.affectedIds)||!code(e.causationId)||!['PUBLIC','PRIVATE','INTERNAL'].includes(e.visibility))throw Error('JOURNAL_INVALID_EVENT');
 const x=['ActionStartedV2','ActionCompletedV2'].includes(e.type)?e.payload?.execution:null;
 let action=null;
 if(['ActionStartedV2','ActionCompletedV2'].includes(e.type)&&!x)throw Error('JOURNAL_INVALID_EVENT');
 if(x){if(!code(x.id)||!code(x.actorId)||!code(x.actionId)||!['RUNNING','COMPLETED','FAILED'].includes(x.status))throw Error('JOURNAL_INVALID_EVENT');action={id:x.id,actor: x.actorId,actionId:x.actionId,status:x.status,reason:code(x.reason),target:code(x.targetId)};}
 let intent=null;
 if(e.type==='CognitionIntentChangedV1'){const i=e.payload?.entry;if(!i||!code(i.traceId)||!code(i.personId)||!['GARDEN','WORK','ROAM','REST','SOCIAL','PANTRY','EAT','STUDY'].includes(i.kind)||!['REGISTERED','ACTIVE','CONFIRMED','FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(i.stage)||!(i.evidenceVersion===null||count(i.evidenceVersion)!==null&&i.evidenceVersion<e.seq))throw Error('JOURNAL_INVALID_EVENT');intent={trace:i.traceId,person:i.personId,kind:i.kind,stage:i.stage,reason:code(i.reason),evidenceVersion:i.evidenceVersion};}
 return {seq:e.seq,id:e.eventId,type:e.type,minute:e.simMinute,actor:code(e.actorId),affected:e.affectedIds.slice(0,16).map(code).filter(Boolean),causation:e.causationId,hash:digest(row.event_json),action,intent};
}
function chains(events){
 const groups=new Map();for(const e of events){if(!e.action)continue;const id=e.action.id;const g=groups.get(id)??[];g.push(e);groups.set(id,g);}
 return [...groups].map(([id,items])=>{const start=items.find(e=>e.type==='ActionStartedV2'),end=items.find(e=>e.type==='ActionCompletedV2');const consistent=items.length<=2&&(!start||start.action.status==='RUNNING')&&(!end||end.action.status!=='RUNNING')&&(!start||!end||start.seq<end.seq&&start.action.actor===end.action.actor&&start.action.actionId===end.action.actionId&&start.action.target===end.action.target&&start.minute<=end.minute);return {id,actor:items[0].action.actor,actionId:items[0].action.actionId,start:start?.seq??null,end:end?.seq??null,status:consistent?(end?.action.status??'OPEN_IN_WINDOW'):'CONFLICT',reason:consistent?end?.action.reason??null:null,interpretation:!consistent?'Widersprüchliche Ausführungsbelege':!start&&end?'Abschluss vorhanden; Beginn außerhalb des Fensters oder sofortige Aktion':start&&!end?'Kein Abschluss im gewählten Fenster; kein Fehlernachweis':'Explizite Ausführungs-ID verbindet Start und Abschluss; keine weitergehende Kausaldiagnose'};});
}
export function readJournal(root,request){
 return readWindow(root,request,false);
}
function readWindow(root,request,latest){
 if(!request||Object.keys(request).length!==2||!Object.hasOwn(request,'after')||!Object.hasOwn(request,'limit')||count(request.after)===null||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>MAX)throw Error('INVALID_JOURNAL_QUERY');
 const release=acquireOperation(root);let db;
 try{
  const file=locate(root);db=new DatabaseSync(pathToFileURL(file).href+'?immutable=1',{readOnly:true,enableDoubleQuotedStringLiterals:false});db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=100;');
  const worlds=db.prepare('SELECT world_id,current_seq FROM worlds LIMIT 2').all();if(worlds.length!==1||worlds[0].world_id!==WORLD||count(worlds[0].current_seq)===null)throw Error('JOURNAL_UNSAFE');
  const head=worlds[0].current_seq;if(latest)request={after:Math.max(0,head-request.limit),limit:request.limit};if(request.after>head)throw Error('JOURNAL_RANGE');
  const rows=db.prepare('SELECT seq, CASE WHEN length(CAST(event_json AS BLOB))<=? THEN event_json ELSE NULL END AS event_json FROM events WHERE world_id=? AND seq>? AND seq<=? ORDER BY seq LIMIT ?').all(MAX_EVENT,WORLD,request.after,head,request.limit);
  const expected=Math.min(request.limit,head-request.after);if(rows.length!==expected||rows.some((r,i)=>r.seq!==request.after+i+1))throw Error('JOURNAL_GAP');
  const events=rows.map(project);const bySeq=new Map(events.map(e=>[e.seq,e]));const traces=new Map();for(const e of events){if(!e.intent)continue;const i=e.intent,arr=traces.get(i.trace)??[];arr.push({seq:e.seq,person:i.person,kind:i.kind,stage:i.stage,reason:i.reason,evidenceVersion:i.evidenceVersion,evidenceType:bySeq.get(i.evidenceVersion)?.type??null});traces.set(i.trace,arr);}
  const related=new Map();for(const e of events){const seqs=related.get(e.causation)??[];seqs.push(e.seq);related.set(e.causation,seqs);}
  return {scope:'CURRENT_ALPHA_ONLY',integrity:'STRUCTURAL_WINDOW_ONLY',world:WORLD,head,after:request.after,next:events.at(-1)?.seq??request.after,more:request.after+events.length<head,events,actions:chains(events),intents:[...traces].map(([trace,entries])=>({trace,entries})),groups:[...related].filter(([,seqs])=>seqs.length>1).map(([id,seqs])=>({id,seqs})),limitations:['Nur ausgewählter Journalausschnitt der aktuell gespeicherten Welt. Keine Zuordnung zu historischen Läufen.','Strukturprüfung und Datensatz-SHA-256 sind kein vollständiger Replay- oder Signaturnachweis.','Gemeinsame Causation-ID oder zeitliche Nähe beweisen keine psychologische oder technische Ursache.','Fehlende Ereignisse außerhalb des Fensters sind keine Gegenbeweise.']};
 }catch(e){if(e.code==='ENOENT')throw Error('JOURNAL_NOT_AVAILABLE');if(/^JOURNAL_/.test(e.message))throw e;throw Error('JOURNAL_UNAVAILABLE');}finally{try{db?.close();}finally{release();}}
}

// Closed, local vocabulary; user notes are search data, never instructions.
const aliases=[
 ['essen','hunger','nahrung','lebensmittel','eat','food','meal','fridge','kühlschrank'],
 ['trinken','durst','wasser','drink','water'],['schlaf','schlafen','müde','energie','rest','sleep'],
 ['garten','pflanzen','ernte','garden','harvest'],['arbeit','job','work'],
 ['bewegung','navigation','weg','laufen','move','roam','path'],['sozial','beziehung','social'],
 ['vorrat','vorräte','pantry','stock','inventory']
];
const stop=new Set('der die das den dem des ein eine einer und oder mit bei für von zum zur sich auf aus ist sind war wird wie warum nicht noch prüfen untersuchen problem fehler beobachtung auftrag fehlgeschlagen handlung aktion bewohner action intent event test'.split(' '));
function tokens(value){return String(value??'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>=3&&!stop.has(x));}
function queryTerms(fields){const raw=new Set(tokens([fields.title,fields.notes,fields.reproduction].join(' ')));for(const group of aliases)if(group.some(x=>raw.has(x)))for(const x of group)raw.add(x);return raw;}
function eventTerms(e){return new Set(tokens([e.actor,e.type,...e.affected,e.action?.actor,e.action?.actionId,e.action?.target,e.action?.reason,e.intent?.person,e.intent?.kind,e.intent?.reason].join(' ')));}
function matches(e,terms){return [...eventTerms(e)].filter(x=>terms.has(x)).length;}
const ref=e=>`#${e.seq} SHA-256 ${e.hash}`;
/** Explicitly authorized current-world inquiry. No historical run identity is assumed. */
export function investigateCurrentJournal(root,item){
 const w=readWindow(root,{after:0,limit:100},true),terms=queryTerms(item.fields);
 const ranked=w.events.map(e=>({e,score:matches(e,terms)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||b.e.seq-a.e.seq);
 const prefix=`Aktuelle Alpha-Welt (unabhängig von historischen Laufankern), Journalstand ${w.head}, Fenster ${w.events.length?`#${w.after+1}–#${w.next}`:"leer"}, ${w.events.length} Ereignisse; Fenster-SHA-256 ${digest(JSON.stringify(w.events.map(e=>[e.seq,e.hash])))}. Nur strukturell geprüft.`;
 if(!ranked.length)return `${prefix} Keine passenden Ereignisse im begrenzten Fenster; kein Gegenbeweis. Hypothesen nicht bewertbar. Nächster Schritt: Suchkontext präzisieren oder ältere Fenster gezielt im Journal-Labor prüfen.`;
 const selected=new Map();const add=e=>{if(e&&selected.size<4)selected.set(e.seq,e);};const bySeq=new Map(w.events.map(e=>[e.seq,e]));
 const relevant=new Set(ranked.map(x=>x.e.seq));
 const scores=new Map(ranked.map(x=>[x.e.seq,x.score]));
 const action=w.actions.filter(a=>relevant.has(a.start)||relevant.has(a.end)).sort((a,b)=>Math.max(scores.get(b.start)??0,scores.get(b.end)??0)-Math.max(scores.get(a.start)??0,scores.get(a.end)??0)||(b.end??b.start)-(a.end??a.start))[0];
 let diagnosis;
 if(action){add(bySeq.get(action.start));add(bySeq.get(action.end));const compare=w.actions.find(a=>a.id!==action.id&&a.actor===action.actor&&a.actionId===action.actionId&&['FAILED','COMPLETED'].includes(a.status)&&['FAILED','COMPLETED'].includes(action.status)&&a.status!==action.status);if(compare){add(bySeq.get(compare.end));}
 diagnosis=`Befund: ${action.actionId} / ${action.status}${action.reason?' / '+action.reason:''} (Start #${action.start??'außerhalb'}, Ende #${action.end??'außerhalb'}). Hypothese A: Handlungskontext oder Ausführungsbedingung könnte das Ergebnis erklären; Detailursache offen. Hypothese B: zeitlicher Zustand, Ziel oder andere Entscheidung beeinflusst den Ablauf; im Ausschnitt nicht nachgewiesen. ${compare?`Kontrast: gleiche Aktion desselben Akteurs mit anderem Ergebnis #${compare.end}; keine kontrollierte Gegenprobe.`:'Kein belegter vergleichbarer Gegenfall im Fenster; keine Widerlegung.'}`;
 }else{const e=ranked[0].e;add(e);if(e.intent?.evidenceVersion!==null)add(bySeq.get(e.intent?.evidenceVersion));diagnosis=`Befund: passender ${e.intent?'Absichtseintrag '+e.intent.stage:'Ereignistyp '+e.type} #${e.seq}. Hypothese A: reguläre Entscheidung oder Zustandsänderung; nicht bestätigt. Hypothese B: fehlgeschlagene oder blockierte Ausführung; nicht bestätigt. Keine passende vollständige Aktionskette ausgewählt; kein Ursachenbeweis.`;}
 for(const {e} of ranked){if(selected.size>=4)break;add(e);}
 const refs=[...selected.values()].sort((a,b)=>a.seq-b.seq).map(ref).join('; ');
 return `${prefix} ${diagnosis} Belege: ${refs}. Nächster Schritt: vollständige Ereigniskette und kontrollierte Gegenprobe im getrennten Labor prüfen.`;
}
