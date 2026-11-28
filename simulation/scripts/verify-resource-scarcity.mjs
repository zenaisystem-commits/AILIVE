/** Offline paired experiment: identical policies, different canonical opening depot. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareBasketResearchSave} from '../sandbox-web/alpha-home-save.mjs';
import {createBasketWelfareEvidence,readBasketWelfare} from './basket-welfare-evidence.mjs';
import {createCashflowEvidence,readCashflowSnapshot} from './cashflow-evidence.mjs';
export function scarcitySnapshot(w){
 const f=w.frame(),l=w.lifeState(),h=w.householdState(),water=w.waterState();
 for(const food of ['bread','apple']){
  const inv=Object.values(l.residents).reduce((n,r)=>n+r.inventory[food],0);
  const transit=l.supply.task?.phase==='DELIVER'&&l.supply.task.food===food?l.supply.task.quantity:0;
  assert.equal(l.fridge.stock[food]+l.consumed[food]+inv,l.openingStock[food]+l.supply.delivered[food]);
  assert.equal(l.supply.remaining[food]+l.supply.delivered[food]+transit,l.supply.opening[food]+h.delivered[food]);
 }
 assert.equal(water.config.openingWater+water.recharged,water.waterAvailable+water.canisterWater+water.deposited);
 assert.ok(h.balanceCents>=0&&h.reservedCents>=0);
 return structuredClone({minute:f.simMinute,version:f.worldVersion,opening:l.supply.opening,fridge:l.fridge.stock,depot:l.supply.remaining,transported:l.supply.delivered,consumed:l.consumed,externalDelivered:h.delivered,account:readCashflowSnapshot(w).account,pending:h.pending,history:h.history,task:l.supply.task});
}
export async function runScarcityArm(seed,mode,minutes){
 assert.ok([17,41,73].includes(seed)&&['INCOME','SCARCITY','COORDINATED'].includes(mode)&&Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=360);
 const dir=mkdtempSync(join(tmpdir(),'alw-scarcity-fresh-'));let app;
 try{
  const {db}=prepareBasketResearchSave(dir,seed,mode);
  const open=()=>createSandboxServer({databaseFile:db,port:0,seed,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
  app=open();let w=app.world;const initial=scarcitySnapshot(w),startProof=w.verify();
  assert.deepEqual(initial.opening,mode!=='INCOME'?{bread:2,apple:2}:{bread:48,apple:48});
  const welfare=createBasketWelfareEvidence(initial.minute),cashflow=createCashflowEvidence(readCashflowSnapshot(w)),samples=[initial],checkpoints=[];
  let emptyDepotMinutes=0,firstOrder=null,firstDelivery=null;
  for(let i=1;i<=minutes;i++){
   app.advance(1);w=app.world;const s=scarcitySnapshot(w);assert.equal(s.minute,initial.minute+i);
   welfare.observe(readBasketWelfare(w));cashflow.observe(readCashflowSnapshot(w));
   if(s.depot.bread+s.depot.apple===0)emptyDepotMinutes++;
   firstOrder??=s.history.find(r=>r.kind==='ORDERED')??null;
   firstDelivery??=s.history.find(r=>r.kind==='DELIVERED')??null;
   if(i%15===0||i===minutes)samples.push(s);
   if(i===Math.ceil(minutes/2)||i===minutes){const proof=w.verify();await app.stop();app=null;app=open();w=app.world;assert.deepEqual(w.verify(),proof);assert.deepEqual(scarcitySnapshot(w),s);checkpoints.push({elapsed:i,proof});}
  }
  return {mode,startProof,samples,checkpoints,welfare:welfare.report(),cashflow:cashflow.report(),emptyDepotMinutes,firstOrder,firstDelivery};
 }finally{try{await app?.stop();}finally{rmSync(dir,{recursive:true,force:true});}}
}
export async function verifyScarcity(seed=73,minutes=165){
 const control=await runScarcityArm(seed,'INCOME',minutes),crisis=await runScarcityArm(seed,'SCARCITY',minutes);
 const comparable=({opening,depot,...s})=>s;
 assert.deepEqual(comparable(control.samples[0]),comparable(crisis.samples[0]));
 return {schemaVersion:1,status:'PASS_INVARIANTS',seed,horizon:minutes,fixture:'Only canonical opening depot differs: 48/48 versus 2/2. No injected orders or forced actions; existing host policies operate.',control,crisis};
}
/** Matched low-stock worlds; only the optional Host preference differs. */
export async function verifyCoordinatedScarcity(seed=73,minutes=165){
 const baseline=await runScarcityArm(seed,'SCARCITY',minutes),pilot=await runScarcityArm(seed,'COORDINATED',minutes);
 assert.deepEqual(baseline.samples[0],pilot.samples[0]);
 return {schemaVersion:1,status:'PASS_INVARIANTS',seed,horizon:minutes,fixture:'Matched low-stock worlds; optional purchase preference only.',baseline,pilot};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{assert.ok(process.argv.length<=4);console.log(JSON.stringify(await verifyScarcity(Number(process.argv[2]??73),Number(process.argv[3]??165)),null,2));}catch(e){console.error(e);process.exitCode=1;}}
