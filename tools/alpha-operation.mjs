/** Single public operating lock, held until the supervisor and sidecar exit. */
import {resolve} from 'node:path';
import {acquireOperation,operationEnvironment} from './operation-lock.mjs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {createShareReport} from './alpha-share-report.mjs';
import {requireWorldReady} from './alpha-restore-guard.mjs';
import {listProposals,inspectProposal,releaseStatus,applyRelease,rollbackRelease} from './alpha-release-manager.mjs';
export {acquireOperation} from './operation-lock.mjs';
async function review(root){
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error('RELEASE_REQUIRES_INTERACTIVE_TERMINAL');
 const rl=createInterface({input:process.stdin,output:process.stdout});try{
 const state=releaseStatus(root);console.log('Versionsverwaltung:',state.state,state.target??'');
 if(state.state==='CONFLICT')throw Error('RELEASE_SOURCE_CONFLICT');
 if(state.state==='CANDIDATE'){console.log('Ruecknahme betrifft nur die Quelldatei, nicht die Welt oder API-Daten. Original SHA-256:',state.sourceHash);const approval=await rl.question('Nach Pruefung und bei beendeter Welt Original-Hash eingeben (Enter = abbrechen): ');if(approval)console.log('Ruecknahme:',rollbackRelease(root,approval).state);return;}
 const entries=listProposals(root);if(!entries.length){console.log('Keine Vorschlaege vorhanden.');return;}
 const ready=[];for(const e of entries){try{const p=inspectProposal(root,e.run,e.event);ready.push(p);console.log(`${ready.length}. ${e.run}/${e.event}: ${p.target} · ${p.incident}`);}catch(err){console.log(`${e.run}/${e.event}: gesperrt (${err.message})`);}}
 if(!ready.length){console.log('Keine uebernahmefaehigen Vorschlaege.');return;}
 const choice=await rl.question('Vorschlag waehlen (Enter = abbrechen): ');if(!choice)return;const p=ready[Number(choice)-1];if(!p)throw Error('INVALID_RELEASE_SELECTION');
 console.log('Original, Kandidat, Patch und QA manuell lesen unter:',p.base);console.log('Kandidaten-SHA-256:',p.candidateHash);console.log('WARNUNG: KI-Code kann beim naechsten Start mit deinen Benutzerrechten und API-Schluesseln laufen. QA ist kein Sicherheitsbeweis. Nur nach eigener Codepruefung und Welt-Sicherung freigeben. Kein automatischer Neustart.');
 const approval=await rl.question('Exakten Kandidaten-Hash eingeben (Enter = abbrechen): ');if(approval){console.log('Quellcodewechsel:',applyRelease(root,p.run,p.event,approval).state);console.log('Zum Start wieder Starten.command oeffnen.');}
 }finally{rl.close();}}
export async function operate(root,args){const release=acquireOperation(root);let safeToUnlock=true;try{
 if(args.length===1&&args[0]==='--testbericht'){const report=await createShareReport(root);console.log('Testbericht: '+report.file);console.log('Status: '+report.status+' · '+report.runs+' Lauf/Läufe. Nur diese JSON-Datei nach eigener Prüfung teilen.');return report.status==='CLOSED'?0:2;}
 if(args.length===1&&args[0]==='--release'){await review(root);return 0;}
 if(!['--restore','--recover','--finish-restore','--diagnose','--report','--help','--test-quick','--test-full','--test-resilience','--sandbox'].includes(args[0]))requireWorldReady(root);
 const state=releaseStatus(root);if(state.state==='CONFLICT')throw Error('RELEASE_SOURCE_CONFLICT');if(state.state==='CANDIDATE')console.log('Manuell freigegebener Kandidat aktiv:',state.target,state.candidateHash);
 const child=spawn('bash',['tools/commands/operate-alpha.sh',...args],{cwd:root,stdio:'inherit',env:operationEnvironment(process.env,release)});const handlers=new Map();for(const sig of ['SIGINT','SIGTERM']){const h=()=>child.kill(sig);handlers.set(sig,h);process.on(sig,h);}
 try{return await new Promise((ok,fail)=>{child.once('error',fail);child.once('close',(code,signal)=>{if(signal){safeToUnlock=false;console.error('Betrieb unerwartet per Signal beendet. Sperre bleibt bis zur manuellen Prozesspruefung erhalten.');}ok(code??(signal==='SIGINT'?130:1));});});}finally{for(const [s,h] of handlers)process.off(s,h);}
 }finally{if(safeToUnlock)release();}}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{process.exitCode=await operate(resolve(import.meta.dirname,'..'),process.argv.slice(2));}catch(e){console.error('Betriebsmanager:',e.message);process.exitCode=1;}}
