/** Canonical domain construction worker policy; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import type {ConstructionProjectV1,ConstructionPauseReason} from './domain-construction.js';
import {careActivity,careNeeds,CARE_REQUEST_THRESHOLDS} from './domain-house-care.js';
import {lifeHunger} from './domain-life-needs.js';
import {FOOD_POLICY_THRESHOLD_V1} from './life-policy.js';
import {inRestWindow,ownRecovery,recoveryProtected} from './domain-home-recovery.js';
import {contactBusy} from './domain-contact-activity.js';
import {runningAction} from './domain-action-state.js';
import {gardenActorJob} from './domain-garden-state.js';
export function constructionOnDuty(project:ConstructionProjectV1|null|undefined,id:string){
 return project?.workerId===id&&(project.status==='WORKING'||project.status==='ASSIGNED'&&!!project.crew);
}

export function constructionBlock(s:DomainStateV2,id:string):ConstructionPauseReason|null{
 const pos=s.localSpace?.positions[id],agent=s.scheduler.agents[id];
 if(!pos?.tile||agent?.transit||agent?.activity!=='WAIT')return 'BUSY';
 const care=careNeeds(s,id);
 if(careActivity(s,id)||(care&&(care.bladder>=CARE_REQUEST_THRESHOLDS.TOILET||
    care.hygiene<=CARE_REQUEST_THRESHOLDS.SHOWER)))return 'CARE';
 if((lifeHunger(s,id)??0)>=FOOD_POLICY_THRESHOLD_V1)return 'FOOD';
 const recovery=ownRecovery(s,id);
 if(recovery&&(inRestWindow(recovery,s.simMinute)||agent.needs.energy<=s.homeRecovery!.seekEnergyBelow||
    recoveryProtected(s,id,s.simMinute)))return 'REST';
 if(contactBusy(s,id)||runningAction(s,id)||s.livelihood?.active?.actorId===id||
    s.water?.task?.actorId===id||(s.life?.schemaVersion===2&&s.life.supply?.task?.actorId===id)||!!gardenActorJob(s.garden,id)||
    Object.values(s.officeWork?.leases??{}).some(x=>x.personId===id))return 'BUSY';
 return null;
}
