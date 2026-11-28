import {isKnownResident} from './domain-emigration.js';
import {COMMISSION_COUNT,atSharedComputer,atPhysicalDesk} from './domain-workplace-state.js';
export {COMMISSION_COUNT,WORKSTATIONS,workDeskForRevision,atSharedComputer,atPhysicalDesk} from './domain-workplace-state.js';
import {equipmentAvailable,equipmentWear,equipmentState} from './domain-tool-state.js';
import {cottageMember} from './domain-cottage-state.js';
import {COTTAGE_BLUEPRINT_ID} from './construction-catalog.js';
/** Outside digital commissions, worked at the actual shared desk.
 * No external NPC, invented goods, teleport or unverified attendance.
 * Income and contracts are committed in the same canonical world journal.
 */
import type {DomainStateV2} from './domain-v2.js';
import type {Change} from './types.js';
import {WorldError} from './types.js';
import {clone} from './canonical.js';
import {buildingWorkstations} from './construction-catalog.js';
import {COMMISSION_WALLET_SHARE_CENTS,marketOnDuty,marketWallet} from './local-market-state.js';

export const COMMISSION_PAY_CENTS=2400;
export const COMMISSION_MINUTES=25;
const DAY_MINUTES=1440;
const RECENT_RECEIPTS=12;
const AUTHORIZATION_MINUTES=180;
export interface CommissionAuthorization {id:string;founderId:string;authorizedAt:number;expiresAt:number;}
// Keep the old V1 desk check for replay of historical journals. New receipts
// use V2, whose physical workstation is pinned to the saved layout revision.
export const WORK_DESK=Object.freeze({x:48,y:11});

export interface Commission {
 id:string;actorId:string;acceptedAt:number;lastCreditedAt:number;creditedMinutes:number;
 authorization?:CommissionAuthorization;
}
export interface CommissionReceipt extends Commission {completedAt:number;payCents:number;}
export interface LivelihoodState {
 schemaVersion:1;initialOffers:number;availableOffers:number;payCents:number;requiredMinutes:number;
 earnedCents:number;active:Commission|null;completed:CommissionReceipt[];
 authorization?:CommissionAuthorization;
 recurring?:{day:number;archivedCompleted:number;dailyOffers?:number;additionalOffers?:number};
}
export type LivelihoodAction=
 |{type:'LIVELIHOOD_OPEN'|'LIVELIHOOD_RENEW';actorId:'world'}
 |{type:'LIVELIHOOD_ACCEPT'|'LIVELIHOOD_AUTHORIZE';actorId:string}
 |{type:'LIVELIHOOD_CLAIM';actorId:string;authorizationId:string}
 |{type:'LIVELIHOOD_OBSERVE'|'LIVELIHOOD_OBSERVE_V2'|'LIVELIHOOD_CANCEL'|'LIVELIHOOD_AUTH_EXPIRE';actorId:'world'};
const fail=(code:string):never=>{throw new WorldError(code,code);};
const integer=(n:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
const exact=(v:unknown,keys:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&Object.keys(v).every(k=>keys.includes(k));
const dayAt=(minute:number)=>Math.floor(minute/DAY_MINUTES);
export const livelihoodCompletionCount=(l?:LivelihoodState|null)=>(l?.recurring?.archivedCompleted??0)+(l?.completed.length??0);
export function commissionRenewalDue(l:LivelihoodState,minute:number):boolean{
 const day=dayAt(minute);
 return l.recurring?day>l.recurring.day:day>=1&&l.availableOffers===0&&!l.active&&l.completed.length===COMMISSION_COUNT;
}
export function commissionCanBeTaken(l:LivelihoodState,actorId:string,minute:number,walkMinutes=0):boolean{
 return !l.active&&l.availableOffers>0&&
  (!l.recurring||(l.recurring.day===dayAt(minute)&&minute+walkMinutes+COMMISSION_MINUTES<(l.recurring.day+1)*DAY_MINUTES))&&
  !l.completed.some(r=>r.actorId===actorId&&minute-r.completedAt<120);
}
const atDesk=(s:DomainStateV2,id:string)=>{
 const pos=s.localSpace?.positions[id],agent=s.scheduler.agents[id];
 return !!pos?.tile&&!pos.goal&&!agent?.transit&&
  Math.max(Math.abs(pos.tile.x-WORK_DESK.x),Math.abs(pos.tile.y-WORK_DESK.y))<=1&&
  s.people[id]?.contextId==='work'&&
  s.water?.task?.actorId!==id&&(s.life?.schemaVersion===2?s.life.supply?.task?.actorId:undefined)!==id&&
  s.houseCare?.session?.personId!==id;
};

export function prepareLivelihoodAction(s:DomainStateV2,a:LivelihoodAction):Change{
 if(!s.household||s.localSpace?.config.schemaVersion!==9)fail('LIVELIHOOD_NOT_AVAILABLE');
 if(a.type==='LIVELIHOOD_OPEN'){
  if(!exact(a,['type','actorId'])||a.actorId!=='world'||s.livelihood)fail('LIVELIHOOD_ALREADY_OPEN');
  const state:LivelihoodState={schemaVersion:1,initialOffers:COMMISSION_COUNT,availableOffers:COMMISSION_COUNT,
   payCents:COMMISSION_PAY_CENTS,requiredMinutes:COMMISSION_MINUTES,earnedCents:0,active:null,completed:[]};
  return {type:'LivelihoodOpenedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{state}};
 }
 const l=s.livelihood;if(!l)throw new WorldError('LIVELIHOOD_NOT_OPEN','LIVELIHOOD_NOT_OPEN');
 if(a.type==='LIVELIHOOD_RENEW'){
  if(!exact(a,['type','actorId'])||a.actorId!=='world'||!commissionRenewalDue(l,s.simMinute))fail('LIVELIHOOD_RENEWAL_NOT_DUE');
  const extra=buildingWorkstations(Object.values(s.construction?.structures??{}).filter(b=>
   b.blueprintId!==COTTAGE_BLUEPRINT_ID||s.cottage?.residentId)).reduce((total,station)=>total+station.dailyOffers,0);
  return {type:'LivelihoodOffersRenewedV1',actorId:null,affectedIds:l.active?[l.active.actorId]:[],visibility:'INTERNAL',
   payload:{day:dayAt(s.simMinute),expiredCommissionId:l.active?.id??null,...(extra?{dailyOffers:1+extra}: {})}};
 }
 if(a.type==='LIVELIHOOD_AUTHORIZE'){
  const f=s.founderAuthority;
  if(!exact(a,['type','actorId'])||!f?.founderIds.includes(a.actorId)||s.people[a.actorId]?.kind!=='NPC'||
   (f.mandates[a.actorId]?.EXTERNAL_WORK??-1)<=s.simMinute)fail('FOUNDER_MANDATE_REQUIRED');
  if(l.authorization||l.active||l.availableOffers<1||l.recurring&&l.recurring.day!==dayAt(s.simMinute))fail('LIVELIHOOD_CANNOT_AUTHORIZE');
  const expiresAt=Math.min(s.simMinute+AUTHORIZATION_MINUTES,l.recurring?(l.recurring.day+1)*DAY_MINUTES:Number.MAX_SAFE_INTEGER);
  if(expiresAt<=s.simMinute+COMMISSION_MINUTES)fail('LIVELIHOOD_CANNOT_AUTHORIZE');
  const authorization:CommissionAuthorization={id:`commission-${s.version+1}`,founderId:a.actorId,authorizedAt:s.simMinute,expiresAt};
  return {type:'LivelihoodAuthorizedV1',actorId:a.actorId,affectedIds:[a.actorId],visibility:'INTERNAL',payload:{authorization}};
 }
 if(a.type==='LIVELIHOOD_AUTH_EXPIRE'){
  if(!exact(a,['type','actorId'])||a.actorId!=='world'||!l.authorization||s.simMinute<l.authorization.expiresAt)fail('LIVELIHOOD_AUTH_NOT_EXPIRED');
  return {type:'LivelihoodAuthorizationExpiredV1',actorId:null,affectedIds:[l.authorization!.founderId],visibility:'INTERNAL',payload:{authorizationId:l.authorization!.id}};
 }
 if(a.type==='LIVELIHOOD_ACCEPT'||a.type==='LIVELIHOOD_CLAIM'){
  const authorization=l.authorization;
  const claim=a.type==='LIVELIHOOD_CLAIM';
  if(claim&&(!s.founderAuthority||!authorization||authorization.id!==a.authorizationId||s.simMinute>=authorization.expiresAt)||!claim&&authorization)fail('LIVELIHOOD_AUTH_REQUIRED');
  if(!exact(a,claim?['type','actorId','authorizationId']:['type','actorId'])||!s.people[a.actorId]||claim&&s.people[a.actorId].kind!=='NPC'||!commissionCanBeTaken(l,a.actorId,s.simMinute)||
   !s.localSpace?.positions[a.actorId]?.tile||s.scheduler.agents[a.actorId]?.transit||
   marketOnDuty(s.localMarket,a.actorId,s.simMinute)||
   s.water?.task?.actorId===a.actorId||(s.life?.schemaVersion===2?s.life.supply?.task?.actorId:undefined)===a.actorId||
   s.houseCare?.session?.personId===a.actorId)fail('LIVELIHOOD_CANNOT_ACCEPT');
  const commission:Commission={id:claim?authorization!.id:`commission-${s.version+1}`,actorId:a.actorId,
   acceptedAt:s.simMinute,lastCreditedAt:s.simMinute,creditedMinutes:0,...(claim?{authorization:clone(authorization!)}:{})};
  return {type:claim?'LivelihoodClaimedV1':'LivelihoodAcceptedV1',actorId:a.actorId,affectedIds:[a.actorId],visibility:'INTERNAL',payload:{commission}};
 }
 if(!exact(a,['type','actorId'])||a.actorId!=='world'||!l.active)throw new WorldError('LIVELIHOOD_NO_ACTIVE_JOB','LIVELIHOOD_NO_ACTIVE_JOB');
 if(a.type==='LIVELIHOOD_CANCEL'){
  return {type:'LivelihoodCancelledV1',actorId:null,affectedIds:[l.active.actorId],visibility:'INTERNAL',payload:{commissionId:l.active.id}};
 }
 if(a.type!=='LIVELIHOOD_OBSERVE'&&a.type!=='LIVELIHOOD_OBSERVE_V2')fail('LIVELIHOOD_INVALID_ACTION');
 if(l.recurring&&l.recurring.day!==dayAt(s.simMinute))fail('LIVELIHOOD_COMMISSION_EXPIRED');
 if(s.simMinute<=l.active.lastCreditedAt)fail('LIVELIHOOD_DUPLICATE_MINUTE');
 if(!(a.type==='LIVELIHOOD_OBSERVE_V2'?atPhysicalDesk(s,l.active.actorId):atDesk(s,l.active.actorId)))fail('LIVELIHOOD_NOT_AT_DESK');
 if(a.type==='LIVELIHOOD_OBSERVE'&&equipmentState(s)?.condition.computer!==undefined)fail('LIVELIHOOD_COMPUTER_UNAVAILABLE');
 if(a.type==='LIVELIHOOD_OBSERVE_V2'&&atSharedComputer(s,l.active.actorId)&&!equipmentAvailable(s,'computer',1))fail('LIVELIHOOD_COMPUTER_UNAVAILABLE');
 const next=l.active.creditedMinutes+1;
 const v2=a.type==='LIVELIHOOD_OBSERVE_V2';
 return {type:next===COMMISSION_MINUTES?(v2?'LivelihoodCompletedV2':'LivelihoodCompletedV1'):
  (v2?'LivelihoodMinuteConfirmedV2':'LivelihoodMinuteConfirmedV1'),
  actorId:null,affectedIds:[l.active.actorId],visibility:'INTERNAL',
  payload:{commissionId:l.active.id,atMinute:s.simMinute}};
}
export function applyLivelihoodEvent(s:DomainStateV2,type:string,p:Record<string,any>):void{
 if(type==='LivelihoodOpenedV1'){s.livelihood=clone(p.state as LivelihoodState);return;}
 const l=s.livelihood!;
 if(type==='LivelihoodOffersRenewedV1'){
  const dailyOffers=p.dailyOffers??1;
  const additionalOffers=(l.recurring?.additionalOffers??0)+dailyOffers-1;
  l.recurring={day:p.day,archivedCompleted:l.recurring?.archivedCompleted??0,...(additionalOffers?{dailyOffers,additionalOffers}:{})};
  l.availableOffers=dailyOffers;l.active=null;delete l.authorization;return;
 }
 if(type==='LivelihoodAuthorizedV1'){l.authorization=clone(p.authorization as CommissionAuthorization);return;}
 if(type==='LivelihoodAuthorizationExpiredV1'){delete l.authorization;return;}
 if(type==='LivelihoodAcceptedV1'||type==='LivelihoodClaimedV1'){l.active=clone(p.commission as Commission);l.availableOffers--;delete l.authorization;return;}
 if(type==='LivelihoodCancelledV1'){l.active=null;l.availableOffers++;return;}
 const active=l.active!;
 if((type==='LivelihoodMinuteConfirmedV2'||type==='LivelihoodCompletedV2')&&atSharedComputer(s,active.actorId))equipmentWear(s,'computer');
 active.creditedMinutes++;active.lastCreditedAt=p.atMinute;
 if(type==='LivelihoodCompletedV1'||type==='LivelihoodCompletedV2'){
  l.completed.push({...clone(active),completedAt:p.atMinute,payCents:COMMISSION_PAY_CENTS});
  if(l.recurring&&l.completed.length>RECENT_RECEIPTS){l.completed.shift();l.recurring.archivedCompleted++;}
  l.active=null;l.earnedCents+=COMMISSION_PAY_CENTS;
  const personalShare=s.localMarket?COMMISSION_WALLET_SHARE_CENTS:0;
  if(s.localMarket){
   const wallet=marketWallet(s.localMarket,active.actorId);
   wallet.commissionCents+=personalShare;wallet.balanceCents+=personalShare;
  }
  const account=cottageMember(s,active.actorId);
  const income=COMMISSION_PAY_CENTS-personalShare;
  if(account){account.balanceCents+=income;account.earnedCents+=income;}
  else s.household!.balanceCents+=income;
 }
}
export function validateLivelihood(s:DomainStateV2):void{
 const l=s.livelihood;if(!l)return;
 const stateKeys=['schemaVersion','initialOffers','availableOffers','payCents','requiredMinutes','earnedCents','active','completed'];
 const recurring=l.recurring;
 const dailyOffers=recurring?.dailyOffers??1,additionalOffers=recurring?.additionalOffers??0;
 if(!s.household||!exact(l,[...stateKeys,...(recurring?['recurring']:[]),...(l.authorization?['authorization']:[])])||
  l.schemaVersion!==1||l.initialOffers!==COMMISSION_COUNT||l.payCents!==COMMISSION_PAY_CENTS||
  l.requiredMinutes!==COMMISSION_MINUTES||!integer(l.availableOffers,0,recurring?dailyOffers:COMMISSION_COUNT)||
  !Array.isArray(l.completed)||l.completed.length>(recurring?RECENT_RECEIPTS:COMMISSION_COUNT)||
  !integer(l.earnedCents)||l.earnedCents!==livelihoodCompletionCount(l)*COMMISSION_PAY_CENTS)fail('LIVELIHOOD_STATE_INVALID');
 if(recurring){
  const expanded=recurring.additionalOffers!==undefined;
  if(!exact(recurring,['day','archivedCompleted',...(expanded?['dailyOffers','additionalOffers']:[])])||
   !integer(recurring.day,1,dayAt(s.simMinute))||!integer(dailyOffers,1,10)||
   (expanded&&!integer(additionalOffers,Math.max(1,dailyOffers-1),recurring.day*9))||
   !integer(recurring.archivedCompleted)||(recurring.archivedCompleted>0&&l.completed.length!==RECENT_RECEIPTS)||
   livelihoodCompletionCount(l)<COMMISSION_COUNT||livelihoodCompletionCount(l)>COMMISSION_COUNT+recurring.day+additionalOffers||
   (l.active&&(l.availableOffers>=dailyOffers||dayAt(l.active.acceptedAt)!==recurring.day)))fail('LIVELIHOOD_STATE_INVALID');
 }else if(l.availableOffers+l.completed.length+(l.active?1:0)!==COMMISSION_COUNT)fail('LIVELIHOOD_STATE_INVALID');
 const authorizationValid=(a:CommissionAuthorization)=>!!a&&exact(a,['id','founderId','authorizedAt','expiresAt'])&&
  /^commission-\d+$/.test(a.id)&&!!s.founderAuthority?.founderIds.includes(a.founderId)&&integer(a.authorizedAt,0,s.simMinute)&&
  integer(a.expiresAt,a.authorizedAt+COMMISSION_MINUTES+1,a.authorizedAt+AUTHORIZATION_MINUTES);
 if(l.authorization&&(!authorizationValid(l.authorization)||l.active||l.availableOffers<1))fail('LIVELIHOOD_AUTH_INVALID');
 const ids=new Set<string>();
 if(l.authorization)ids.add(l.authorization.id);
 const commissionValid=(r:Commission)=>!!r&&typeof r.id==='string'&&/^commission-\d+$/.test(r.id)&&
  isKnownResident(s,r.actorId)&&integer(r.acceptedAt,0,s.simMinute)&&
  integer(r.lastCreditedAt,r.acceptedAt,s.simMinute)&&
  integer(r.creditedMinutes,0,COMMISSION_MINUTES)&&r.creditedMinutes<=r.lastCreditedAt-r.acceptedAt&&(!r.authorization||authorizationValid(r.authorization)&&
  r.authorization.id===r.id&&r.authorization.authorizedAt<=r.acceptedAt&&r.acceptedAt<r.authorization.expiresAt);
 for(const r of l.completed){
  if(!exact(r,['id','actorId','acceptedAt','lastCreditedAt','creditedMinutes','completedAt','payCents',...(r.authorization?['authorization']:[])])||
   !commissionValid(r)||r.creditedMinutes!==COMMISSION_MINUTES||r.completedAt!==r.lastCreditedAt||
   r.payCents!==COMMISSION_PAY_CENTS||ids.has(r.id))fail('LIVELIHOOD_RECEIPT_INVALID');
  ids.add(r.id);
 }
 if(l.active){
  if(!exact(l.active,['id','actorId','acceptedAt','lastCreditedAt','creditedMinutes',...(l.active.authorization?['authorization']:[])])||
   !commissionValid(l.active)||l.active.creditedMinutes>=COMMISSION_MINUTES||ids.has(l.active.id))fail('LIVELIHOOD_ACTIVE_INVALID');
 }
}
