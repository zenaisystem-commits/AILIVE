import type {WorldState, DomainEvent, AgentActivity} from '../core/types.js';
import {WorldError} from '../core/types.js';
import {JOB_TEMPLATES,GoalPerson,OperationalGoal} from '../core/goals.js';

type PublicActivityV1='HOME'|'REST'|'WORK'|'LEISURE'|'WAIT'|'TRAVEL';
function activityV1(activity:AgentActivity):PublicActivityV1 {
  if(activity==='SLEEP')return 'REST';
  if(activity==='EAT')return 'HOME';
  if(['EXERCISE','ENTERTAINMENT','PROJECT'].includes(activity))return 'LEISURE';
  return activity as PublicActivityV1;
}

/** Public contracts are explicit allowlists. Never spread a domain object here. */
export interface CharacterPublicStatusV1 {
  model:'CharacterPublicStatus'; schemaVersion:1; id:string; name:string;
  kind:'NPC'|'PLAYER'; occupation:string; activity:PublicActivityV1|null;
  placeId:string|null;
  transit:null|{fromPlaceId:string;toPlaceId:string;departAt:number;arriveAt:number;routePlaceIds:string[]};
  operationalGoal:PublicGoalV1|null;recentGoals:PublicGoalV1[];
}
export interface PublicGoalV1 {
  id:string;jobId:string;label:string;status:OperationalGoal['status'];jobStatus:OperationalGoal['job']['status'];
  placeId:string;openedAt:number;expiresAt:number;completedMinutes:number;requiredMinutes:number;
  startedAt:number|null;finishAt:number|null;lastReason:string|null;
}
export interface PublicEventV1 {
  id:string; sequence:number; at:number; type:string; personId:string; placeId:string;
  goalId?:string;jobId?:string;label?:string;reason?:string;
}
export interface EventFeedV1 {
  model:'EventFeed'; schemaVersion:1; worldId:string; throughVersion:number;
  nextCursor:number; hasMore:boolean; items:PublicEventV1[];
}
export interface WorldSnapshotV1 {
  model:'WorldSnapshot'; schemaVersion:1; worldId:string; worldVersion:number;
  simMinute:number; initialMinute:number; elapsedMinutes:number;
  capabilities:{goalsJobs:boolean};
  residents:CharacterPublicStatusV1[];
  places:{id:string;name:string;connectedPlaceIds:string[]}[];
  feed:EventFeedV1;
  stats:{processedTasks:number;publicEvents:number};
}
export function characterPublicStatusV1(state:WorldState,id:string):CharacterPublicStatusV1 {
  if(!Object.hasOwn(state.people,id))throw new WorldError('UNKNOWN_PERSON','Unknown resident');
  const p=state.people[id],a=state.scheduler.agents[id];
  return {model:'CharacterPublicStatus',schemaVersion:1,id:p.id,name:p.name,kind:p.kind,
    occupation:p.job,activity:a?activityV1(a.activity):null,placeId:a?.locationId??null,
    transit:a?.transit?{fromPlaceId:a.transit.fromId,toPlaceId:a.transit.toId,
      departAt:a.transit.departAt,arriveAt:a.transit.arriveAt,routePlaceIds:[...a.transit.route]}:null,
    operationalGoal:state.goalsJobs?.byNpc[id as GoalPerson]?.active?publicGoal(state.goalsJobs.byNpc[id as GoalPerson].active!):null,
    recentGoals:(state.goalsJobs?.byNpc[id as GoalPerson]?.recent??[]).map(publicGoal)};
}
function publicGoal(g:OperationalGoal):PublicGoalV1 {
  return {id:g.id,jobId:g.job.id,label:JOB_TEMPLATES[g.personId].label,status:g.status,jobStatus:g.job.status,
    placeId:g.locationId,openedAt:g.openedAt,expiresAt:g.expiresAt,completedMinutes:g.job.completedMinutes,
    requiredMinutes:g.job.durationMinutes,startedAt:g.job.startedAt,finishAt:g.job.finishAt,lastReason:g.job.lastReason};
}
function publicEvent(state:WorldState,e:DomainEvent):PublicEventV1|null {
  // Private events are never made public by merely recognising their type.
  if(e.visibility==='PRIVATE')return null;
  const jobTypes=new Set(['GoalOpened','JobTravelStarted','JobStarted','JobInterrupted','JobCompleted','GoalCompleted','GoalExpired']);
  if(e.visibility==='PUBLIC'&&jobTypes.has(e.type)){
    const id=String(e.payload.personId) as GoalPerson;
    if(!Object.hasOwn(JOB_TEMPLATES,id))return null;
    const template=JOB_TEMPLATES[id];
    return {id:e.eventId,sequence:e.seq,at:Number(e.payload.at),type:e.type,personId:id,
      placeId:template.placeId,goalId:String(e.payload.goalId),jobId:`${String(e.payload.goalId)}:job`,label:template.label,
      ...(e.type==='JobInterrupted'?{reason:String(e.payload.reason)}:{})};
  }
  if(['ShiftCompleted','ShiftMissed','RecurringShiftCompleted','RecurringShiftMissed'].includes(e.type)){
    const o=state.obligations[String(e.payload.obligationId)];
    if(!o)return null;
    const day=Number(e.payload.day??0);
    return {id:e.eventId,sequence:e.seq,at:o.endsAt+day*1440,type:e.type,
      personId:o.ownerId,placeId:o.locationId};
  }
  return null;
}
export function eventFeedV1(state:WorldState,events:DomainEvent[],{after=0,limit=200}:{after?:number;limit?:number}={}):EventFeedV1 {
  if(!Number.isSafeInteger(after)||after<0||after>state.version||!Number.isSafeInteger(limit)||limit<1||limit>500)
    throw new WorldError('INVALID_READ','Invalid event cursor/limit');
  const eligible=events.filter(e=>e.seq>after&&e.seq<=state.version)
    .map(e=>publicEvent(state,e)).filter((e):e is PublicEventV1=>e!==null);
  const items=eligible.slice(0,limit),hasMore=eligible.length>limit;
  return {model:'EventFeed',schemaVersion:1,worldId:state.worldId,throughVersion:state.version,
    nextCursor:hasMore?items.at(-1)!.sequence:state.version,hasMore,items};
}
export function worldSnapshotV1(state:WorldState,events:DomainEvent[],initialMinute:number):WorldSnapshotV1 {
  return {model:'WorldSnapshot',schemaVersion:1,worldId:state.worldId,worldVersion:state.version,
    simMinute:state.simMinute,initialMinute,elapsedMinutes:state.simMinute-initialMinute,
    capabilities:{goalsJobs:state.goalsJobs!==undefined},
    residents:Object.keys(state.people).sort().map(id=>characterPublicStatusV1(state,id)),
    places:Object.keys(state.locations).sort().map(id=>({id,name:state.locations[id].name,
      connectedPlaceIds:[...state.locations[id].connections].sort()})),
    feed:eventFeedV1(state,events),stats:{processedTasks:state.scheduler.processedTasks,
      publicEvents:events.filter(e=>publicEvent(state,e)!==null).length}};
}
