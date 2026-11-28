/** Advisory V2 commission planning. No task ownership or clock is created.
 * Conservative upper bound on need drift over physical route and work.
 * Keep the arrival thresholds consistent with the current interruption policy;
 * at the desk the existing short-session grace applies. */
import {HUNGER_POINT_MINUTES} from '../dist/core/domain-life.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {COMMISSION_MINUTES} from '../dist/core/domain-livelihood.js';
const BLADDER_POINT_MINUTES=15, HYGIENE_POINT_MINUTES=25;
export function paidWorkWindow({hunger=0,bladder=0,hygiene=100},steps,minutes=COMMISSION_MINUTES){
 if(!Number.isSafeInteger(steps)||steps<0||!Number.isSafeInteger(minutes)||minutes<1)return false;
 const arrival=steps+1,finish=arrival+minutes;
 const h=t=>hunger+Math.ceil(t/HUNGER_POINT_MINUTES);
 const b=t=>bladder+Math.ceil(t/BLADDER_POINT_MINUTES);
 const y=t=>hygiene-Math.ceil(t/HYGIENE_POINT_MINUTES);
 return h(arrival)<FOOD_POLICY_THRESHOLD_V1&&b(arrival)<73&&y(arrival)>43&&h(finish)<90&&b(finish)<92&&y(finish)>43;
}
export function canPlanPaidWork(world,actor,steps,minutes=COMMISSION_MINUTES){
 // Existing legacy/V1 policy remains unchanged. V2 is still opt-in.
 if(world.founderAuthorityState?.()?.ruleVersion!==2)return true;
 if(actor.activity!=='WAIT')return false;
 const n=world.careState()?.needs?.[actor.id]??{};
 return paidWorkWindow({...n,hunger:world.lifeState()?.hunger?.[actor.id]??0},steps,minutes);
}
