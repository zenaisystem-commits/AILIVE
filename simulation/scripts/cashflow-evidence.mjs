/** Verification only. Committed receipt projections, not a second ledger or raw
 * journal reader. The trusted caller verifies the canonical journal at checkpoints.
 * No private wallets, identities, or payloads in the shared report. */
const money=n=>Number.isSafeInteger(n)&&n>=0;
const must=(ok,code)=>{if(!ok)throw Error(code);};
const sum=(a,b)=>{const n=a+b;must(Number.isSafeInteger(n),'CASHFLOW_OVERFLOW');return n;};
const recordKey=r=>JSON.stringify([r.id,r.kind]);
const balance=h=>({availableCents:h.balanceCents,foodEscrowCents:h.reservedCents,foodSpentCents:h.spentCents,projectEscrowCents:h.projectReservedCents??0,projectSpentCents:h.projectSpentCents??0});
export function readCashflowSnapshot(world){
 const frame=world.frame(),h=world.householdState(),l=world.livelihoodState();
 // Household receipts are internal canonical read models. No other wallets read.
 return {worldId:frame.worldId,version:frame.worldVersion,minute:frame.simMinute,account:balance(h),foodReceipts:h.history.map(r=>({id:r.id,kind:r.kind,minute:r.minute,amountCents:r.amountCents})),archivedOrders:h.archived?.orders??0,earnedCents:l.earnedCents,activeCommissionId:l.active?.id??null,completedIds:l.completed.map(r=>r.id)};
}
function validate(s){
 must(s&&money(s.version)&&money(s.minute)&&s.account&&Object.keys(s.account).sort().join(',')==='availableCents,foodEscrowCents,foodSpentCents,projectEscrowCents,projectSpentCents'&&Object.values(s.account).every(money)&&money(s.earnedCents)&&money(s.archivedOrders)&&typeof s.worldId==='string'&&!!s.worldId,'INVALID_CASHFLOW_SNAPSHOT');
 must(Array.isArray(s.foodReceipts)&&s.foodReceipts.length<=512&&Array.isArray(s.completedIds)&&s.completedIds.every(x=>typeof x==='string')&&new Set(s.completedIds).size===s.completedIds.length&&(s.activeCommissionId===null||typeof s.activeCommissionId==='string'),'INVALID_CASHFLOW_RECEIPTS');
 const seen=new Set();for(const r of s.foodReceipts){const key=recordKey(r);must(typeof r.id==='string'&&['ORDERED','DELIVERED','CANCELLED'].includes(r.kind)&&money(r.amountCents)&&r.amountCents>0&&money(r.minute)&&r.minute<=s.minute&&!seen.has(key),'INVALID_CASHFLOW_RECEIPT');seen.add(key);}
}
export function compareCashflow(before,after){
 validate(before);validate(after);must(after.worldId===before.worldId&&after.version>before.version&&after.minute>=before.minute&&after.earnedCents>=before.earnedCents&&after.archivedOrders>=before.archivedOrders,'CASHFLOW_NONCONTIGUOUS');
 const old=new Map(before.foodReceipts.map(r=>[recordKey(r),r]));
 const receipts={orderedCents:0,deliveredCents:0,cancelledCents:0,orders:0,deliveries:0,cancellations:0};
 for(const r of after.foodReceipts){const prior=old.get(recordKey(r));if(prior){must(prior.amountCents===r.amountCents&&prior.minute===r.minute,'CASHFLOW_RECEIPT_CHANGED');continue;}must(r.minute>=before.minute,'CASHFLOW_HISTORICAL_RECEIPT');const [amount,count]={ORDERED:['orderedCents','orders'],DELIVERED:['deliveredCents','deliveries'],CANCELLED:['cancelledCents','cancellations']}[r.kind];receipts[amount]=sum(receipts[amount],r.amountCents);receipts[count]++;}
 const delta=Object.fromEntries(Object.keys(before.account).map(k=>[k,after.account[k]-before.account[k]]));
 const archiveChanged=before.archivedOrders!==after.archivedOrders;
 const missing=before.foodReceipts.some(r=>!after.foodReceipts.some(q=>recordKey(r)===recordKey(q)));
 const foodReconciled=!archiveChanged&&!missing&&delta.foodEscrowCents===receipts.orderedCents-receipts.deliveredCents-receipts.cancelledCents&&delta.foodSpentCents===receipts.deliveredCents;
 const worldEarnedCents=after.earnedCents-before.earnedCents;
 // Commission proceeds can be split across accounts; do not inspect private wallets.
 const knownSharedIncomeCents=worldEarnedCents===0?0:null;
 const knownCashDeltaCents=foodReconciled?sum(receipts.cancelledCents-receipts.orderedCents,knownSharedIncomeCents??0):null;
 const unresolvedCashDeltaCents=knownCashDeltaCents===null?null:sum(delta.availableCents,-knownCashDeltaCents);
 // A disappeared commission not present in the recent completion projection is
 // unresolved (could be cancellation, expiry or archived completion), not lost wages.
 const unconfirmedCommissionEnd=!!before.activeCommissionId&&before.activeCommissionId!==after.activeCommissionId&&!after.completedIds.includes(before.activeCommissionId);
 return {fromVersion:before.version,throughVersion:after.version,fromMinute:before.minute,throughMinute:after.minute,delta,receipts,foodReconciled,archiveChanged,worldEarnedCents,knownSharedIncomeCents,knownCashDeltaCents,unresolvedCashDeltaCents,unconfirmedCommissionEnd};
}
export function createCashflowEvidence(initial){
 validate(initial);initial=structuredClone(initial);let prev=structuredClone(initial),intervals=0,unreconciledIntervals=0,unconfirmedEnds=0,unresolvedIntervals=0;const rows=[];
 const totals={orderedCents:0,deliveredCents:0,cancelledCents:0,orders:0,deliveries:0,cancellations:0,worldEarnedCents:0};
 return {observe(next){const r=compareCashflow(prev,next);intervals++;if(!r.foodReconciled)unreconciledIntervals++;if(r.unconfirmedCommissionEnd)unconfirmedEnds++;if(r.unresolvedCashDeltaCents===null||r.unresolvedCashDeltaCents!==0||r.knownSharedIncomeCents===null)unresolvedIntervals++;for(const k of Object.keys(r.receipts))totals[k]=sum(totals[k],r.receipts[k]);totals.worldEarnedCents=sum(totals.worldEarnedCents,r.worldEarnedCents);if(Object.values(r.delta).some(n=>n!==0)||Object.values(r.receipts).some(n=>n!==0)||r.worldEarnedCents||r.unconfirmedCommissionEnd||!r.foodReconciled){if(rows.length<128)rows.push(r);}prev=structuredClone(next);},report(){return structuredClone({scope:'SHARED_HOUSEHOLD_RESEARCH',fromVersion:initial.version,throughVersion:prev.version,fromMinute:initial.minute,throughMinute:prev.minute,initial:initial.account,final:prev.account,intervals,totals,unreconciledIntervals,unresolvedIntervals,unconfirmedEnds,rows,method:'canonical committed receipt projections and consecutive balances; full journal verified separately at checkpoints; bounded examples',limitations:'Archive gaps and other financial movements not attributed; world earned is not necessarily shared income; no income prediction, private account data or spending authorization.'});}};
}
/** Detached OWN wallet counters only; caller must already have actor-scoped access.
 * Never called by the shared research runner. Absence is not zero wealth. */
export function compareOwnWallet(before,after){
 const keys=['balanceCents','commissionCents','serviceCents','spentCents'];
 if(![before,after].every(w=>w&&keys.every(k=>money(w[k]))))return {status:'UNKNOWN'};
 const [cash,commission,service,spent]=keys.map(k=>after[k]-before[k]);
 if(commission<0||service<0||spent<0)return {status:'UNKNOWN'};
 const known=sum(sum(commission,service),-spent);
 return {status:'OBSERVED_COUNTERS',scope:'OWN_WALLET',cashDeltaCents:cash,commissionCents:commission,serviceCents:service,spentCents:spent,unresolvedCashDeltaCents:sum(cash,-known)};
}
