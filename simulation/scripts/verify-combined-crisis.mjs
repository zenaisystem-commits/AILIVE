/** Research only. Cross scarcity and controlled wear; no actor commands after preparation. */
import assert from 'node:assert/strict';
import {runOutageArm} from './verify-autonomous-outage.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export const ARMS=Object.freeze([
 {id:'normalHealthy',mode:'INCOME',worn:false},
 {id:'normalWorn',mode:'INCOME',worn:true},
 {id:'scarceHealthy',mode:'SCARCITY',worn:false},
 {id:'scarceWorn',mode:'SCARCITY',worn:true},
].map(Object.freeze));
export function summarizeCombinedArm(arm,config,minutes){
 assert.ok(ARMS.includes(config));
 assert.equal(arm.worn,config.worn);
 assert.equal(arm.first.condition,config.worn?0:120);
 assert.deepEqual(arm.first.resources.opening,config.mode==='SCARCITY'?{bread:2,apple:2}:{bread:48,apple:48});
 assert.equal(arm.summary.observedMinutes,minutes);
 assert.equal(arm.last.minute-arm.first.minute,minutes);
 assert.equal(arm.checkpoints.at(-1).elapsed,minutes);
 assert.ok(arm.checkpoints.every(c=>c.coldReopen===true));
 const first=arm.first.resources,last=arm.last.resources;
 const delta=(a,b)=>Object.fromEntries(['bread','apple'].map(k=>[k,b[k]-a[k]]));
 const records=last.history.slice(first.history.length);
 assert.deepEqual(last.history.slice(0,first.history.length),first.history,'history must extend baseline');
 return {initialCondition:arm.first.condition,finalCondition:arm.last.condition,openingDepot:first.opening,initialFridge:first.fridge,finalFridge:last.fridge,externalDelivered:delta(first.externalDelivered,last.externalDelivered),transported:delta(first.transported,last.transported),consumed:delta(first.consumed,last.consumed),newOrders:records.filter(r=>r.kind==='ORDERED'),newDeliveries:records.filter(r=>r.kind==='DELIVERED'),initialAccount:first.account,finalAccount:last.account,...arm.summary};
}
export async function runCombinedArm(id,seed=17,minutes=30){
 const cfg=ARMS.find(a=>a.id===id);assert.ok(cfg&&[17,41,73].includes(seed)&&Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=360,'invalid combined fixture');
 const arm=await runOutageArm(seed,minutes,cfg.worn,null,cfg.mode);
 return {id,seed,minutes,config:cfg,metrics:summarizeCombinedArm(arm,cfg,minutes),arm};
}
export function combineArms(arms){
 assert.equal(arms.length,ARMS.length);const ordered=ARMS.map(cfg=>{const found=arms.filter(a=>a.id===cfg.id);assert.equal(found.length,1);const a=found[0];assert.deepEqual(a.config,cfg);assert.deepEqual(a.metrics,summarizeCombinedArm(a.arm,cfg,a.minutes));return a;});
 const [first]=ordered;assert.ok(ordered.every(a=>a.seed===first.seed&&a.minutes===first.minutes&&a.arm.first.minute===first.arm.first.minute));
 assert.deepEqual(ordered[0].arm.initial,ordered[1].arm.initial);assert.deepEqual(ordered[2].arm.initial,ordered[3].arm.initial);
 return {schemaVersion:1,status:'PASS_INVARIANTS',seed:first.seed,horizon:first.minutes,scope:'Four fresh isolated offline worlds; scarcity changes canonical opening depot; wear is confirmed work/cancel preparation vs idle. Different preparation histories confound wear effect; descriptive comparison only. No manual actions after preparation. Existing INCOME/SCARCITY policies, not MAINTENANCE pilot.',arms:ordered};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{const [id='all',seed='17',minutes='30']=process.argv.slice(2);assert.ok(process.argv.length<=5);if(id==='all'){const rows=[];for(const a of ARMS)rows.push(await runCombinedArm(a.id,Number(seed),Number(minutes)));console.log(JSON.stringify(combineArms(rows),null,2));}else console.log(JSON.stringify(await runCombinedArm(id,Number(seed),Number(minutes)),null,2));}catch(e){console.error(e);process.exitCode=1;}}
