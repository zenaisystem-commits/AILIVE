/** A read-only, reproducible reason to yield an *active* voluntary task.
 * The domain task and its credited minutes/cargo remain canonical; no local
 * pause timers, extra inventory, or unjournaled task ownership are created.
 */
import {careBusy} from './care-view.mjs';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';

export function taskInterruption(world,personId,{pumpRecovery=false}={}){
 const care=world.careState(),needs=care?.needs?.[personId]??{};
 const bladder=pumpRecovery&&(care?.waterRemaining??80)<1?0:needs.bladder??0;
 const hygiene=pumpRecovery&&(care?.waterRemaining??80)<5?100:needs.hygiene??100;
 if(careBusy(world.careState(),personId)||bladder>=85||hygiene<=43)return 'CARE';
 if((world.lifeState()?.hunger?.[personId]??0)>=FOOD_POLICY_THRESHOLD_V1)return 'FOOD';
 // Reserve the bathroom at its actual host trigger, rather than waiting for a
 // near-critical bladder while the worker repeatedly walks back to the desk.
 if(bladder>=73)return 'CARE';
 return null;
}
