#!/usr/bin/env node
/** Measured headless food audit. No source writes and no phantom replenishment. */
import {createSandboxServer} from '../sandbox-web/server.mjs';
const seed=Number(process.env.ALW_FOOD_SEED??17),hours=Number(process.env.ALW_FOOD_HOURS??4);
if(!Number.isSafeInteger(seed)||seed<0||!Number.isSafeInteger(hours)||hours<1||hours>336)
 throw Error('Invalid ALW_FOOD_SEED or ALW_FOOD_HOURS (1-336)');
const token='food-supply-audit-local-token-only';
const app=createSandboxServer({seed,port:0,token,worldProfileId:'house',waterSupply:true});
try{
 const port=await app.start();
 const request=async(path,body)=>{
  const resp=await fetch(`http://127.0.0.1:${port}${path}`,{method:body?'POST':'GET',
   headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
  const data=await resp.json();if(!resp.ok)throw Error(`${path}: ${JSON.stringify(data).slice(0,200)}`);return data;
 };
 let state=await request('/api/state');
 for(let i=0;i<hours*2;i++)state=await request('/api/advance',{minutes:30,expectedVersion:state.world.version});
 const life=(await request('/api/life/state')).life,water=(await request('/api/water/state')).water;
 const household=(await request('/api/life/household')).household;
 const verify=(await request('/api/verify')).verification;
 const checks={};
 for(const food of ['bread','apple']){
  const carried=life.supply.task?.phase==='DELIVER'&&life.supply.task.food===food?life.supply.task.quantity:0;
  const resident=Object.values(life.residents).reduce((n,p)=>n+p.inventory[food],0);
  checks[food]=life.supply.remaining[food]+life.supply.delivered[food]+carried===life.supply.opening[food]+(household?.delivered?.[food]??0)&&
   life.fridge.stock[food]+resident+life.consumed[food]===life.openingStock[food]+life.supply.delivered[food];
 }
 const report={worldId:state.world.id,seed,hours,simMinute:state.world.simMinute,worldVersion:state.world.version,
   supply:{opening:life.supply.opening,householdDelivered:household?.delivered??null,remaining:life.supply.remaining,delivered:life.supply.delivered,
     activeTask:life.supply.task,historyKinds:life.supply.history.map(r=>r.kind)},
   fridge:life.fridge.stock,consumed:life.consumed,household:{balanceCents:household?.balanceCents,spentCents:household?.spentCents,marketAvailable:household?.marketAvailable,marketProduction:household?.marketProduction??null},waterRemaining:water?.waterAvailable,
   conservation:checks,verification:verify};
 console.log(JSON.stringify(report,null,2));
 if(!Object.values(checks).every(Boolean)||verify.events!==state.world.version)process.exitCode=1;
}finally{await app.stop();}
