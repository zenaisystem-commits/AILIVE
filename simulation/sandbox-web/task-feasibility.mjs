/** Pure actor-scoped scenario preview. Never grants authority or writes state. */
import {HUNGER_POINT_MINUTES} from '../dist/core/domain-life.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {CARE_REQUEST_THRESHOLDS} from '../dist/core/domain-house-care.js';
const score=v=>Number.isSafeInteger(v)&&v>=0&&v<=100;
const duration=v=>Number.isSafeInteger(v)&&v>=0&&v<=43200;
function window(value,threshold,rate,decreasing=false){
 if(!score(value))return null;
 const points=decreasing?value-threshold:threshold-value;
 return points<=0?{earliest:0,latest:0}:{earliest:(points-1)*rate+1,latest:points*rate};
}
export function forecastTaskWindow({hunger,bladder,hygiene,energy,stress,recoveryRequired,collection,delivery,returnCost=0,leaseRemaining,mealAvailable,careActive=false,startDelay=0}={}){
 if(![collection,delivery,returnCost,leaseRemaining,startDelay].every(duration)||typeof mealAvailable!=='boolean'||typeof careActive!=='boolean')return {status:'UNKNOWN',reason:'MISSING_ROUTE_OR_LEASE'};
 // Canonical drift: bladder 15, hygiene 25 minutes per point; public scores omit phase.
 const windows={hunger:window(hunger,FOOD_POLICY_THRESHOLD_V1,HUNGER_POINT_MINUTES),bladder:window(bladder,CARE_REQUEST_THRESHOLDS.TOILET,15),hygiene:window(hygiene,CARE_REQUEST_THRESHOLDS.SHOWER,25,true)};
 if(Object.values(windows).some(v=>!v)||!score(energy)||!score(stress)||typeof recoveryRequired!=='boolean')return {status:'UNKNOWN',reason:'MISSING_NEED_EVIDENCE'};
 const buffered=n=>Math.ceil(n*1.25);
 const horizons={collection:startDelay+collection,delivery:startDelay+collection+delivery,return:startDelay+collection+delivery+returnCost};
 const delayHorizons={collection:startDelay+buffered(collection),delivery:startDelay+buffered(collection)+buffered(delivery),return:startDelay+buffered(collection)+buffered(delivery)+buffered(returnCost)};
 const flags=[];
 if(horizons.collection>=leaseRemaining)flags.push('COLLECTION_LEASE_AT_RISK');
 else if(delayHorizons.collection>=leaseRemaining)flags.push('COLLECTION_LEASE_DELAY_RISK');
 if(careActive)flags.push('CARE_ACTIVE');
 if(recoveryRequired)flags.push('RECOVERY_NOW');
 if(energy<=30)flags.push('LOW_ENERGY_NOW');
 if(stress>=85)flags.push('HIGH_STRESS_NOW');
 const crossings=Object.fromEntries(Object.entries(windows).map(([name,w])=>[name,Object.fromEntries(Object.entries(horizons).map(([phase,t])=>[phase,w.latest<=t?'WITHIN_NOMINAL':w.earliest<=t?'POSSIBLE_NOMINAL':w.earliest<=delayHorizons[phase]?'POSSIBLE_DELAY':'OUTSIDE_SCENARIO']))]));
 for(const [name,c] of Object.entries(crossings))if(c.delivery!=='OUTSIDE_SCENARIO')flags.push(`${name.toUpperCase()}_DELIVERY_RISK`);
 if(!mealAvailable&&crossings.hunger.delivery!=='OUTSIDE_SCENARIO')flags.push('NO_CURRENT_MEAL');
 return {status:flags.length?'RISK_OBSERVED':'NO_RISK_IN_SCENARIO',horizons,delayHorizons,leaseRemaining,windows,crossings,flags,current:{energy,stress,recoveryRequired,mealAvailable},method:'uninterrupted drift; unknown phase bounds; illustrative 25% route delay; energy/stress current only; no success probability'};
}
