/** Offline verification on fresh temporary worlds only. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareBasketResearchSave} from '../sandbox-web/alpha-home-save.mjs';
import {createBasketWelfareEvidence,readBasketWelfare} from './basket-welfare-evidence.mjs';
import {readCashflowSnapshot,createCashflowEvidence} from './cashflow-evidence.mjs';
const req=(w,idempotencyKey,action)=>({idempotencyKey,expectedVersion:w.frame().worldVersion,action});
export function eligibleDelay(h,minute,expected){
 const o=h?.pending;
 return !!(o&&expected&&o.id===expected.id&&o.food===expected.food&&o.quantity===expected.quantity&&o.amountCents===expected.amountCents&&o.deliverAt===expected.deliverAt&&!h.deliveryDelay&&Number.isSafeInteger(minute)&&o.deliverAt>minute);
}
function sample(w,id){
 const f=w.frame(),l=w.lifeState(),h=w.householdState(),water=w.waterState();
 for(const food of ['bread','apple']){
  const inv=Object.values(l.residents).reduce((n,r)=>n+r.inventory[food],0);
  const transit=l.supply.task?.phase==='DELIVER'&&l.supply.task.food===food?l.supply.task.quantity:0;
  assert.equal(l.fridge.stock[food]+l.consumed[food]+inv,l.openingStock[food]+l.supply.delivered[food]);
  assert.equal(l.supply.remaining[food]+l.supply.delivered[food]+transit,l.supply.opening[food]+h.delivered[food]);
 }
 assert.equal(water.config.openingWater+water.recharged,water.waterAvailable+water.canisterWater+water.deposited);
 assert.ok(h.balanceCents>=0&&h.reservedCents>=0);
 return {minute:f.simMinute,version:f.worldVersion,fridge:l.fridge.stock,depot:l.supply.remaining,transported:l.supply.delivered,consumed:l.consumed,account:readCashflowSnapshot(w).account,receipt:h.history.find(r=>r.id===id&&['DELIVERED','CANCELLED'].includes(r.kind))??null,delay:h.deliveryDelay??null};
}
async function run(seed,delayed,baseline){
 const dir=mkdtempSync(join(tmpdir(),'alw-crisis-fresh-'));let app;
 try{
  const {db}=prepareBasketResearchSave(dir,seed,'INCOME');
  const open=()=>createSandboxServer({databaseFile:db,port:0,seed,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:'INCOME',...alphaHomeOptions()});
  app=open();let w=app.world;const initial=w.verify(),cashflow=createCashflowEvidence(readCashflowSnapshot(w));
  w.npc('lea').submit(req(w,'order-crisis-fixture-apple',{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'apple',quantity:12}));
  const h=w.householdState(),order=structuredClone(h.pending),pre=w.verify();assert.ok(order&&pre.stateHash);cashflow.observe(readCashflowSnapshot(w));
  if(baseline){assert.deepEqual(initial,baseline.initial);assert.deepEqual(pre,baseline.pre);assert.deepEqual(order,baseline.order);}
  if(delayed){assert.ok(eligibleDelay(h,w.frame().simMinute,order));w.householdControl(req(w,`household-control-crisis-delay-${order.id}`,{type:'HOUSEHOLD_DELAY_DELIVERY'}));const next=w.householdState();assert.equal(next.deliveryDelay.deliverAfter,order.deliverAt+60);assert.equal(next.balanceCents,h.balanceCents);assert.equal(next.reservedCents,h.reservedCents);cashflow.observe(readCashflowSnapshot(w));}
  const welfare=createBasketWelfareEvidence(w.frame().simMinute),samples=[sample(w,order.id)],checkpoints=[];
  for(let i=1;i<=165;i++){
   app.advance(1);w=app.world;welfare.observe(readBasketWelfare(w));const s=sample(w,order.id);assert.equal(s.minute,order.orderedAt+i);cashflow.observe(readCashflowSnapshot(w));
   if(i%15===0||i===100)samples.push(s);
   if(delayed&&s.minute<order.deliverAt+60)assert.notEqual(s.receipt?.kind,'DELIVERED');
   if(i===100||i===165){const proof=w.verify();assert.ok(proof.stateHash);await app.stop();app=null;app=open();w=app.world;assert.deepEqual(w.verify(),proof);assert.deepEqual(sample(w,order.id),s);checkpoints.push({elapsed:i,proof});}
  }
  const receipt=samples.at(-1).receipt;assert.equal(receipt?.kind,'DELIVERED');assert.equal(receipt.minute,order.deliverAt+(delayed?60:0));
  return {initial,pre,order,delayed,samples,welfare:welfare.report(),cashflow:cashflow.report(),checkpoints};
 }finally{try{await app?.stop();}finally{rmSync(dir,{recursive:true,force:true});}}
}
export async function verifyCrisis(seed=73){assert.ok([17,41,73].includes(seed));const control=await run(seed,false),crisis=await run(seed,true,control);return {schemaVersion:1,status:'PASS_INVARIANTS',seed,horizon:165,fixture:'Same explicit apple order in both arms; only B delays it once. No autonomous order claim.',control,crisis};}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{assert.ok(process.argv.length<=3);console.log(JSON.stringify(await verifyCrisis(Number(process.argv[2]??73)),null,2));}catch(e){console.error(e);process.exitCode=1;}}
