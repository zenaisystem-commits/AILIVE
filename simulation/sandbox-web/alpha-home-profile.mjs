/** A01: shared, immutable rules for the first home. No authority or state writes. */
import {HOUSE_RESIDENTS} from './house-residents.mjs';
export const ALPHA_HOME_ID='ALPHA_HOME_V1';
export const ALPHA_HOME_V2_ID='ALPHA_HOME_V2';
export const BASKET_RESEARCH_ID='BASKET_RESEARCH_V1';
export function validBasketResearch(seed,mode){return [17,41,73].includes(seed)&&['CONTROL','PILOT','PREDICTIVE','FINANCIAL','INCOME','SCARCITY','COORDINATED','MAINTENANCE','REFLECTION','PERSONALITY','SOCIAL','LIFE','INFRASTRUCTURE','GOODLIFE','CUSTODY','CONTINUITY','COOPERATION','COOPERATIONTIMED','COOPERATIONREQUEST'].includes(mode);}
export function alphaHomeOptions(){
 const people=HOUSE_RESIDENTS.map(p=>p.id).sort();
 return {layoutRevision:'P07',memoryRuleVersion:4,autonomyVersion:3,
  goalPilotPersonIds:people,goalPilotGoalId:'OPEN_CURIOUS',workshopPilotPersonIds:[...people],
  workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableWorkLearning:true,
  enableHousePractice:true,autoDevelopment:false,enableGovernance:false,
  coordinateActivities:true,purposeDrivenProperty:true,includeLeisure:true,includeInterests:true,
  auditStudy:true,auditMovement:true};
}
export function alphaHomeV2Options(){
 return {...alphaHomeOptions(),arbiterRuleVersion:2,dynamicIntentTtl:true,basketLogistics:true,weatherRuleVersion:1,extendedDialogue:true};
}
