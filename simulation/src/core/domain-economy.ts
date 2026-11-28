/** A2a: minimal, opt-in money ledger inside the canonical WorldStore.
 * This is deliberately NOT an invoice engine or a source of autonomous revenue.
 * Opening balances are a declared simulation fixture; after opening, every
 * movement is a zero-sum, host-authorized capital investment in integer cents.
 */
import type {DomainStateV2} from './domain-v2.js';
import type {Change} from './types.js';
import {WorldError} from './types.js';
import {clone} from './canonical.js';

export const ECONOMY_PROFILE_V1='architecture-studio-founding-v1';
export const ECONOMY_OPENING_CENTS=100_000;
export interface EconomyTransferV1 {
 id:string;from:'founder';to:'studio';amountCents:number;purpose:'FOUNDING_CAPITAL';simMinute:number;
}
export interface EconomyStateV1 {
 schemaVersion:1;profileId:typeof ECONOMY_PROFILE_V1;currency:'EUR';
 initialSupplyCents:number;balances:Record<'founder'|'studio',number>;
 transfers:EconomyTransferV1[];
}
export type EconomyAction=
 |{type:'ECONOMY_OPEN';actorId:'world'}
 |{type:'ECONOMY_INVEST_CAPITAL';actorId:'world';investmentId:string;amountCents:number};

const fail=(code:string):never=>{throw new WorldError(code,code)};
const integer=(n:unknown,min:number,max:number):n is number=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
const exactKeys=(o:unknown,ks:string[])=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===ks.length&&Object.keys(o).every(k=>ks.includes(k));
const validInvestmentId=(id:unknown):id is string=>typeof id==='string'&&/^capital-[a-zA-Z0-9_-]{6,64}$/.test(id);
const allowedWorld=(s:DomainStateV2)=>s.localSpace?.config.schemaVersion===9&&
 s.contexts.work!==undefined&&s.scheduler.enabled;

export function prepareEconomyAction(s:DomainStateV2,a:EconomyAction):Change{
 if(!allowedWorld(s)||a.actorId!=='world')fail('ECONOMY_NOT_AVAILABLE');
 if(a.type==='ECONOMY_OPEN'){
  if(!exactKeys(a,['type','actorId']))fail('INVALID_ECONOMY_ACTION');
  if(s.economy)fail('ECONOMY_ALREADY_OPEN');
  return {type:'EconomyOpenedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{
   schemaVersion:1,profileId:ECONOMY_PROFILE_V1,currency:'EUR',
   initialSupplyCents:ECONOMY_OPENING_CENTS,
   balances:{founder:ECONOMY_OPENING_CENTS,studio:0},transfers:[]
  }};
 }
 if(a.type!=='ECONOMY_INVEST_CAPITAL'||!exactKeys(a,['type','actorId','investmentId','amountCents'])||
  !validInvestmentId(a.investmentId)||!integer(a.amountCents,1,ECONOMY_OPENING_CENTS))fail('INVALID_ECONOMY_ACTION');
 const ledger=s.economy;
 if(!ledger)return fail('ECONOMY_NOT_OPEN');
 if(ledger.transfers.length>=512)fail('ECONOMY_LEDGER_CAPACITY');
 if(ledger.transfers.some(entry=>entry.id===a.investmentId))fail('ECONOMY_REFERENCE_EXISTS');
 if(ledger.balances.founder<a.amountCents)fail('ECONOMY_INSUFFICIENT_FUNDS');
 return {type:'EconomyCapitalInvestedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{
  transfer:{id:a.investmentId,from:'founder',to:'studio',amountCents:a.amountCents,
   purpose:'FOUNDING_CAPITAL',simMinute:s.simMinute}
 }};
}

export function applyEconomyEvent(s:DomainStateV2,type:'EconomyOpenedV1'|'EconomyCapitalInvestedV1',p:Record<string,any>):void{
 if(type==='EconomyOpenedV1')s.economy=clone(p as EconomyStateV1);
 else{
  const entry=clone(p.transfer as EconomyTransferV1);
  s.economy!.balances.founder-=entry.amountCents;
  s.economy!.balances.studio+=entry.amountCents;
  s.economy!.transfers.push(entry);
 }
}

export function validateEconomy(s:DomainStateV2):void{
 const ledger=s.economy;if(ledger===undefined)return;
 if(!exactKeys(ledger,['schemaVersion','profileId','currency','initialSupplyCents','balances','transfers'])||
  ledger.schemaVersion!==1||ledger.profileId!==ECONOMY_PROFILE_V1||ledger.currency!=='EUR'||
  ledger.initialSupplyCents!==ECONOMY_OPENING_CENTS||!allowedWorld(s)||
  !exactKeys(ledger.balances,['founder','studio'])||!Array.isArray(ledger.transfers)||ledger.transfers.length>512)
   fail('INVALID_ECONOMY_STATE');
 let invested=0;const seen=new Set<string>();
 for(const t of ledger.transfers){
  if(!exactKeys(t,['id','from','to','amountCents','purpose','simMinute'])||
   !validInvestmentId(t.id)||seen.has(t.id)||t.from!=='founder'||t.to!=='studio'||
   t.purpose!=='FOUNDING_CAPITAL'||!integer(t.amountCents,1,ECONOMY_OPENING_CENTS)||
   !integer(t.simMinute,0,s.simMinute))fail('INVALID_ECONOMY_TRANSFER');
  seen.add(t.id);invested+=t.amountCents;
 }
 if(!integer(invested,0,ECONOMY_OPENING_CENTS)||
  ledger.balances.founder!==ECONOMY_OPENING_CENTS-invested||ledger.balances.studio!==invested||
  ledger.balances.founder+ledger.balances.studio!==ledger.initialSupplyCents)
   fail('ECONOMY_CONSERVATION_BROKEN');
}
