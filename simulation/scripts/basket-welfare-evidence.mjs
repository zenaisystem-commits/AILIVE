/** Read-only paired-pilot evidence. Samples one canonical end-of-minute state;
 * no interpolation, world writes, new ledger or dispatch authority. */
import assert from 'node:assert/strict';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {sharedSupplyBasket,supplyBasketReturns} from '../sandbox-web/basket-supply-policy.mjs';
export const welfareThresholds=Object.freeze({foodPolicy:FOOD_POLICY_THRESHOLD_V1,highHunger:85,bladder:85,lowHygiene:43,lowEnergy:30,highStress:85});
const counters=()=>({foodPolicy:0,highHunger:0,bladder:0,lowHygiene:0,lowEnergy:0,highStress:0,recovery:0,anyCritical:0});
export function createBasketWelfareEvidence(initialMinute){
 assert.ok(Number.isSafeInteger(initialMinute));
 let minute=initialMinute;const actors={},totals=counters();let emptyFridgeMinutes=0,basketUnavailableMinutes=0,returnEligibleMinutes=0,missingBasketMinutes=0;
 let maxReturnEligibleStreak=0,streak=0;
 return {
 observe({simMinute,hunger,needs,audit,food,sharedBaskets,returnEligible}){
  assert.equal(simMinute,minute+1,'Welfare evidence requires consecutive end-of-minute observations');
  assert.ok(Array.isArray(sharedBaskets)&&Array.isArray(returnEligible));
  const ids=Object.keys(hunger).sort();assert.ok(ids.length,'No residents');
  const rows=ids.map(id=>{const n=needs[id],a=audit[id];const values=[hunger[id],n?.bladder,n?.hygiene,a?.energy,a?.stress];assert.ok(values.every(v=>Number.isFinite(v)&&v>=0&&v<=100),`Missing or invalid welfare data: ${id}`);assert.equal(typeof a.recoveryRequired,'boolean');return [id,{foodPolicy:values[0]>=welfareThresholds.foodPolicy,highHunger:values[0]>=welfareThresholds.highHunger,bladder:values[1]>=welfareThresholds.bladder,lowHygiene:values[2]<=welfareThresholds.lowHygiene,lowEnergy:values[3]<=welfareThresholds.lowEnergy,highStress:values[4]>=welfareThresholds.highStress,recovery:a.recoveryRequired}];});
  assert.ok([food.bread,food.apple].every(v=>Number.isSafeInteger(v)&&v>=0));
  minute=simMinute;
  for(const [id,flags] of rows){const a=actors[id]??=(counters());flags.anyCritical=flags.highHunger||flags.bladder||flags.lowHygiene||flags.lowEnergy||flags.highStress;for(const k of Object.keys(flags))if(flags[k]){a[k]++;totals[k]++;}}
  if(food.bread+food.apple===0)emptyFridgeMinutes++;
  if(!sharedBaskets.length)missingBasketMinutes++;
  // Cabinet absence is a physical availability proxy, not proof of inability to borrow/use.
  if(sharedBaskets.length&&!sharedBaskets.some(i=>i.location.kind==='STORAGE'&&i.location.id==='house-cabinet'&&i.durability>0))basketUnavailableMinutes++;
  if(returnEligible.length){returnEligibleMinutes++;streak++;maxReturnEligibleStreak=Math.max(maxReturnEligibleStreak,streak);}else streak=0;
 },
 report(){return structuredClone({initialMinute,throughMinute:minute,observedMinutes:minute-initialMinute,thresholds:welfareThresholds,actorMinutes:totals,perActor:actors,emptyFridgeMinutes,basketUnavailableMinutes,missingBasketMinutes,returnEligibleMinutes,maxReturnEligibleStreak});}
 };
}
export function readBasketWelfare(world){
 const l=world.lifeState(),p=world.propertyState(),f=world.frame();
 return {simMinute:f.simMinute,hunger:l.hunger,needs:world.careState().needs,audit:world.activityAuditState().actors,food:l.fridge.stock,sharedBaskets:Object.values(p.items).filter(sharedSupplyBasket).map(i=>({...i,durability:p.maintenance?.durability[i.id]??0})),returnEligible:supplyBasketReturns({property:p,life:l,furnishings:world.furnishingState?.({includeSpots:false}),simMinute:f.simMinute})};
}
