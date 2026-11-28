#!/usr/bin/env node
/** Inspection only. Never opens the WorldStore; never writes a SQLite page. */
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {selectHouseRuntime} from '../sandbox-web/house-seed-compat.mjs';
import {houseLayout} from '../sandbox-web/layout-registry.mjs';

export function checkP07Transition(databaseFile,{personalitySeed=17,scenarioId='everyday'}={}){
 if(!databaseFile||databaseFile===':memory:'||!existsSync(databaseFile))return {status:'NO_SAVE_PROVIDED',writable:false,canApply:false,reason:'Kein bestehender Spielstand bereitgestellt. Es wurde keine Welt erzeugt.'};
 let runtime;
 try{runtime=selectHouseRuntime(databaseFile,personalitySeed,scenarioId);}catch(error){return {status:'BLOCKED',writable:false,canApply:false,reason:error.message};}
 const before=runtime.module.HOUSE_LAYOUT,after=houseLayout('P07').HOUSE_LAYOUT;
 const db=new DatabaseSync(databaseFile,{readOnly:true});
 let integrity,events;
 try{integrity=db.prepare('PRAGMA integrity_check').get();events=db.prepare('SELECT COUNT(*) AS count FROM events').get().count;}finally{db.close();}
 const point=p=>({x:p.x,y:p.y,w:p.w,h:p.h});
 const changed=(oldItems,newItems)=>oldItems.flatMap(a=>{const b=newItems.find(b=>b.id===a.id);return !b?[{id:a.id,status:'REMOVED'}]:JSON.stringify(point(a))!==JSON.stringify(point(b))?[{id:a.id,from:point(a),to:point(b)}]:[];});
 const already=runtime.layoutId==='P07';
 return {status:already?'ALREADY_P07':'BLOCKED_PENDING_EXPLICIT_TRANSITION',writable:false,canApply:false,
  recordedLayout:runtime.layoutId,recordedHash:before.layoutHash,targetHash:after.layoutHash,integrity,events,
  rooms:changed(before.floors,after.floors),furniture:changed(before.furniture,after.furniture),anchors:changed(before.points,after.points),
  addedDoors:after.doors.filter(d=>!before.doors.some(a=>a.id===d.id)).map(d=>d.id),
  removedDoors:before.doors.filter(d=>!after.doors.some(a=>a.id===d.id)).map(d=>d.id),
  blockers:already?[]:['Kein freigegebenes, replayfähiges Topologie-Übergangsereignis im bestehenden Kern.',
   'Bewohnerpositionen, aktive Wege, Aufgaben, Reservierungen und Ressourcen müssen gemeinsam journalisiert werden.',
   'Keine automatische Umsetzung; keine Teleportation oder Umschreibung historischer Seeds.'],
  reason:already?'Gespeicherte P07-Welt kann unverändert wiederaufgenommen werden.':'P07 ist im Kern ausführbar, aber dieser bestehende Spielstand bleibt auf seiner gespeicherten Topologie.'};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const args=process.argv.slice(2);
 if(args.some(a=>a.startsWith('--')&&a!=='--dry-run')){console.error('Nur --dry-run unterstützt. Kein Apply-/Reset-Befehl vorhanden.');process.exitCode=2;}
 else{const report=checkP07Transition(args.find(a=>!a.startsWith('--')));console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='ALREADY_P07'?0:2;}
}
