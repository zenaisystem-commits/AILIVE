import {gardenActorJob} from '../dist/core/domain-garden.js';
/** Trusted read-only diagnostic projection. No commands, clocks or persisted state. */
import {careActivity,careNeeds} from '../dist/core/domain-house-care.js';
import {constructionBlock,constructionOnDuty} from '../dist/core/domain-construction.js';
import {workshopOnDuty} from '../dist/core/domain-workshop.js';
import {marketOnDuty} from '../dist/core/local-market-state.js';
import {recoveryProtected,ownRecovery,inRestWindow} from '../dist/core/domain-home-recovery.js';
import {contactBusy} from '../dist/core/domain-contacts.js';
import {runningAction} from '../dist/core/capabilities.js';
import {lifeHunger} from '../dist/core/domain-life.js';
import {studyCapability} from '../dist/core/study-capabilities.js';
import {directSight} from '../dist/core/domain-local-space.js';
const xy=t=>t?{x:t.x,y:t.y}:null;
const same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const inside=(p,r)=>!!p&&p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h;
export function activityAudit(s){
 return {minute:s.simMinute,version:s.version,actors:Object.fromEntries(Object.entries(s.scheduler.agents).map(([id,a])=>{
  const p=s.localSpace?.positions[id],care=careActivity(s,id),intent=s.cognition?.intentLedger?.pending?.[id];
  const recovery=ownRecovery(s,id),rest=recoveryProtected(s,id,s.simMinute);
  const workshop=Object.values(s.property?.workshop?.jobs??{}).find(j=>j.actorId===id);
  const task= s.water?.task?.actorId===id?'WATER':s.life?.supply?.task?.actorId===id?'FOOD_SUPPLY':
    !!gardenActorJob(s.garden,id)?'GARDEN':s.civicGreen?.job?.actorId===id?'CIVIC_GREEN':
    s.livelihood?.active?.actorId===id?'PAID_WORK':workshopOnDuty(s,id)?(workshop?.purpose==='PRACTICE'?'PRACTICE':'WORKSHOP'):
    constructionOnDuty(s.construction?.project,id)?'CONSTRUCTION':marketOnDuty(s.localMarket,id,s.simMinute)?'MARKET':null;
  return [id,{energy:a.needs.energy,needsUpdatedAt:a.updatedAt??null,social:a.needs.social,stress:a.needs.stress,recoveryRequired:!!recovery&&(inRestWindow(recovery,s.simMinute)||a.needs.energy<=s.homeRecovery.seekEnergyBelow||rest),activity:a.activity,tile:xy(p?.tile),goal:xy(p?.goal),contextId:p?.contextId??a.contextId,transit:!!a.transit,
    care:care?{kind:care.kind,phase:care.phase}:null,task,rest:rest?(recovery&&inRestWindow(recovery,s.simMinute)?'REST_WINDOW':'DAY_RECOVERY'):null,
    contact:contactBusy(s,id),action:!!runningAction(s,id),intent:intent?{kind:intent.kind,stage:intent.stage,reason:intent.reason}:null}];
 }))};
}
/** Capture the actual domain constructionBlock result plus the physical facts
 * used by STUDY. This is evidence, not a second validator or grant of rights. */
export function studyAudit(s,intent){
 const id=intent.personId,p=s.localSpace?.positions[id],target=intent.target,c=studyCapability(intent.studyObjectId??'house-workbench');
 const l=s.localSpace,m=l?.config.autonomy?.landmarks.find(x=>x.id===c?.id&&x.contextId===c?.contextId);
 const care=careNeeds(s,id),a=s.scheduler.agents[id],priv=l?.config.privateRooms??[];
 return {minute:s.simMinute,version:s.version,priorStage:intent.stage??null,priorReason:intent.reason??null,priorUpdatedAt:intent.updatedAt??null,
  actor:{activity:a?.activity??null,contextId:p?.contextId??null,tile:xy(p?.tile),goal:xy(p?.goal),transit:!!a?.transit},target:xy(target),
  objectId:intent.studyObjectId??'house-workbench',objectContext:m?.contextId??null,objectTile:xy(m),
  atTarget:same(p?.tile,target),contextMatches:!!m&&p?.contextId===m.contextId,
  withinRadius:!!m&&!!target&&Math.abs(m.x-target.x)+Math.abs(m.y-target.y)<=(l.config.perception?.radiusTiles??2),
  visible:!!l&&!!m&&!!target&&directSight(s,target,m),privateTarget:priv.some(r=>r.personId!==id&&inside(target,r)),
  privateObject:priv.some(r=>r.personId!==id&&inside(m,r)),
  constructionBlock:constructionBlock(s,id),constructionDuty:!!constructionOnDuty(s.construction?.project,id),workshopDuty:workshopOnDuty(s,id),marketDuty:marketOnDuty(s.localMarket,id,s.simMinute),
  civicDuty:s.civicGreen?.job?.actorId===id,care:careActivity(s,id),hunger:lifeHunger(s,id)??null,bladder:care?.bladder??null,hygiene:care?.hygiene??null,
  recoveryProtected:recoveryProtected(s,id,s.simMinute),waterTask:s.water?.task?.actorId===id,foodSupplyTask:s.life?.supply?.task?.actorId===id,
  gardenTask:!!gardenActorJob(s.garden,id),paidWork:s.livelihood?.active?.actorId===id,contactBusy:contactBusy(s,id),runningAction:!!runningAction(s,id)};
}
