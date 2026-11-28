/** Verification only: real wear followed by unrestricted normal Host dispatch. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareBasketResearchSave} from '../sandbox-web/alpha-home-save.mjs';
import {HOUSE_LAYOUT} from '../sandbox-web/settlement-layout.mjs';
import {chooseWorkDeskApproach,atWorkDesk} from '../sandbox-web/livelihood-workstation.mjs';
import {careClosedFor} from '../sandbox-web/care-view.mjs';
import {scarcitySnapshot} from './verify-resource-scarcity.mjs';
import {createBasketWelfareEvidence,readBasketWelfare} from './basket-welfare-evidence.mjs';
export function outageSample(w){
 const f=w.frame(),e=w.propertyState().maintenance.infrastructure.equipment,work=w.livelihoodState();
 return structuredClone({minute:f.simMinute,version:f.worldVersion,condition:e.condition.computer,job:e.job,completedRepairs:e.completed,earnedCents:work.earnedCents,activeWork:work.active,alternatives:f.residents.map(a=>({id:a.id,desk:!!chooseWorkDeskApproach({snapshot:f,layout:HOUSE_LAYOUT,personId:a.id,careClosed:careClosedFor(w.careState(),a.id),sharedAvailable:false})})),resources:scarcitySnapshot(w)});
}
export function summarizeOutage(samples){
 assert.ok(Array.isArray(samples)&&samples.length>0);let unavailable=0,firstRestored=null,firstRepair=null,attempts=0,prevJob=null;
 for(let i=0;i<samples.length;i++){
  const s=samples[i];assert.ok(Number.isSafeInteger(s.minute)&&Number.isSafeInteger(s.condition)&&s.condition>=0&&s.condition<=120);
  if(i){const p=samples[i-1];assert.equal(s.minute,p.minute+1);if(p.condition===0)unavailable++;if(p.condition===0&&s.condition>0)firstRestored??=s.minute;}
  const j=s.job?.equipment==='computer'?s.job:null;
  if(j&&(!prevJob||j.startedAt!==prevJob.startedAt||j.actorId!==prevJob.actorId)){attempts++;firstRepair??={minute:s.minute,actorId:j.actorId,startedAt:j.startedAt};}prevJob=j;
 }
 return {observedMinutes:samples.length-1,unavailableAtIntervalStartMinutes:unavailable,firstRepair,firstRestored,observedRepairAttempts:attempts,earnedDeltaCents:samples.at(-1).earnedCents-samples[0].earnedCents};
}
export async function runOutageArm(seed=17,minutes=120,worn=true,maintenanceObserver=null,mode='INCOME'){
 assert.ok([17,41,73].includes(seed)&&Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=360&&typeof worn==='boolean'&&['INCOME','SCARCITY'].includes(mode)&&(maintenanceObserver===null||typeof maintenanceObserver==='function'));
 const dir=mkdtempSync(join(tmpdir(),'alw-autonomous-outage-'));let app,serial=0;
 try{
  const {db}=prepareBasketResearchSave(dir,seed,mode);
  const open=()=>createSandboxServer({databaseFile:db,port:0,seed,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,maintenanceObserver,...alphaHomeOptions()});
  app=open();let w=app.world;const initial=w.verify(),actorId='lea';
  const req=prefix=>({expectedVersion:w.frame().worldVersion,idempotencyKey:`${prefix}-outage-prep-${++serial}`});
  const actor=()=>w.frame().residents.find(a=>a.id===actorId);
  const advance=n=>w.advance({...req('advance-physical-proof'),minutes:n},{includeSnapshot:false});
  const submit=action=>w.npc(actorId).submit({...req('furnish-physical-proof'),action:{...action,actorId}});
  const work=type=>w.livelihoodControl({...req('livelihood-control-computer'),action:{type}});
  for(let i=0;i<24&&!atWorkDesk(HOUSE_LAYOUT,actor());i++){
   if(actor().localGoal){advance(10);continue;}
   const r=chooseWorkDeskApproach({snapshot:w.frame(),layout:HOUSE_LAYOUT,personId:actorId,sharedOnly:true,careClosed:careClosedFor(w.careState(),actorId)});assert.ok(r);
   if(r.steps>0){submit({type:'MOVE_LOCAL',...r.tile});advance(Math.min(60,r.steps));}else break;
  }
  assert.ok(atWorkDesk(HOUSE_LAYOUT,actor()));
  for(let i=0;i<12;i++){
   if(worn)submit({type:'LIVELIHOOD_ACCEPT'});
   for(let j=0;j<10;j++){advance(1);if(worn)work('LIVELIHOOD_OBSERVE_V2');}
   if(worn)work('LIVELIHOOD_CANCEL');
  }
  assert.equal(w.livelihoodState().earnedCents,0);assert.equal(w.propertyState().maintenance.infrastructure.equipment.condition.computer,worn?0:120);
  const pre=w.verify(),first=outageSample(w);console.error(`prepared worn=${worn} minute=${first.minute} condition=${first.condition}`);
  const welfare=createBasketWelfareEvidence(first.minute),samples=[first],checkpoints=[];
  // No manual actor commands, exclusions, resources or forced maintenance after this boundary.
  for(let i=1;i<=minutes;i++){
   app.advance(1);w=app.world;const s=outageSample(w);assert.equal(s.minute,first.minute+i);samples.push(s);welfare.observe(readBasketWelfare(w));
   if(i===Math.ceil(minutes/2)||i===minutes){const proof=w.verify();await app.stop();app=null;app=open();w=app.world;assert.deepEqual(w.verify(),proof);assert.deepEqual(outageSample(w),s);checkpoints.push({elapsed:i,proof,coldReopen:true});console.error(`checkpoint worn=${worn} elapsed=${i} condition=${s.condition}`);}
  }
  return {worn,initial,pre,first,last:samples.at(-1),summary:summarizeOutage(samples),welfare:welfare.report(),checkpoints,samples:samples.filter((s,i)=>i%15===0||i===minutes||i>0&&(s.condition!==samples[i-1].condition||s.job?.startedAt!==samples[i-1].job?.startedAt))};
 }finally{try{await app?.stop();}finally{rmSync(dir,{recursive:true,force:true});}}
}
export async function verifyAutonomousOutage(seed=17,minutes=120){
 const crisis=await runOutageArm(seed,minutes,true),reference=await runOutageArm(seed,minutes,false);assert.deepEqual(crisis.initial,reference.initial);assert.equal(crisis.first.minute,reference.first.minute);
 return {schemaVersion:1,status:'PASS_INVARIANTS',seed,horizon:minutes,fixture:'Matched seed/time; different preparation histories (confirmed work/cancellations vs idle). No manual actions after preparation; not a single-variable causal A/B.',crisis,reference};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{assert.ok(process.argv.length<=4);console.log(JSON.stringify(await verifyAutonomousOutage(Number(process.argv[2]??17),Number(process.argv[3]??120)),null,2));}catch(e){console.error(e);process.exitCode=1;}}
