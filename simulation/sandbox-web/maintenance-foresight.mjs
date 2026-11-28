/** Pure scenario based on the existing computer's one-point-per-confirmed-use
 * wear and repair eligibility threshold. No forecast writes or permissions. */
import {EQUIPMENT_MAX} from '../dist/core/domain-maintenance.js';
import {COMMISSION_MINUTES} from '../dist/core/domain-livelihood.js';
export function previewComputerWear(condition,{workMinutes=COMMISSION_MINUTES,orders=0}={}){
 if(!Number.isSafeInteger(condition)||condition<0||condition>EQUIPMENT_MAX||!Number.isSafeInteger(workMinutes)||workMinutes<0||!Number.isSafeInteger(orders)||orders<0||!Number.isSafeInteger(workMinutes+orders))return null;
 const demand=workMinutes+orders;
 return {condition,demand,remaining:Math.max(0,condition-demand),fits:demand<=condition,maintenanceEligibleNow:condition<=60,maintenanceEligibleAfter:condition-demand<=60,exhaustedAfter:condition-demand<=0,unservedWearUnits:Math.max(0,demand-condition)};
}

/** Research preference for NEW commissions only. Unknown legacy equipment
 * retains existing availability; a busy or exhausted computer never qualifies. */
export function sharedComputerAvailable(equipment,{maintenancePilot=false,workMinutes=COMMISSION_MINUTES}={}){
 const condition=equipment?.condition?.computer;
 if(condition===undefined)return true;
 if(!(condition>0)||equipment.job?.equipment==='computer')return false;
 return !maintenancePilot||previewComputerWear(condition,{workMinutes})?.fits===true;
}
