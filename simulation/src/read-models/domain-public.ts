import {housePracticeStation} from '../core/domain-workshop.js';
import {FURNISHING_EVENTS} from '../core/domain-furnishings.js';
import {clone} from '../core/canonical.js';
import {WorldError} from '../core/types.js';
import type {HousingOffer} from '../core/domain-residential-housing.js';
import type {HousingPositionV1} from '../core/domain-community-consent.js';
import type {DomainStateV2,DomainEventV2} from '../core/domain-v2.js';
const constructionMilestone=(type:string)=>/^Construction(ProjectRegistered|MaterialsOrdered|MaterialsDelivered|WorkerVolunteered|WorkStarted|WorkPaused|Completed|Cancelled)V[12]$/.test(type);
const publicContextEvent=(e:DomainEventV2)=>e.visibility==='PUBLIC'&&['ContextEnteredV2','ContextTravelStartedV2','ActionStartedV2','ActionCompletedV2'].includes(e.type)||
  e.type==='SchedulerStep'&&e.payload.choice==='CONTEXT_ARRIVED'||
  e.type==='OfficeNpcHiredV1'||e.type==='CognitionRecordedV1'||
  ['GovernanceFoundedV1','GovernanceElectionOpenedV1','GovernanceElectionClosedV1'].includes(e.type)||
  ['ResidencyProspectOpenedV1','ResidencyProspectRespondedV1','ResidencyProspectVotedV1',
    'ResidentialRoomOfferedV1','ResidentialRoomReleasedV1','ResidentialRoomDeclinedV1','ResidentAdmittedV1'].includes(e.type)||
  (e.visibility==='PUBLIC'&&e.type==='CommunityPositionRecordedV1')||
  (e.visibility==='PUBLIC'&&FURNISHING_EVENTS.some(type=>type===e.type))||
  ['CottageFoodOrderedV1','CottageFoodDeliveredV1','CottageWaterCollectedV1','CottageProcurementRequestedV1','CottageProcurementCancelledV1','CottageProcurementApprovedV1'].includes(e.type)||
  ['ExternalVisitorInvitedV1','ExternalVisitorInvitedV2','ExternalVisitorRespondedV1','ExternalVisitorAdvancedV1','ExternalVisitorAdvancedV2','ExternalVisitorPeerMetV1'].includes(e.type)||
  (e.visibility==='PUBLIC'&&constructionMilestone(e.type))||
  (e.visibility==='PUBLIC'&&['MarketEmploymentAcceptedV1','MarketEmploymentEndedV1','MarketShiftChangedV1','MarketSaleCompletedV1','LifeSupplyChangedV1'].includes(e.type))||
  (e.type==='WaterCatchmentChangedV1'&&(e.payload.installed===true||
   ['WATER_CATCHMENT_ORDER','WATER_CATCHMENT_DELIVER'].includes((e.payload.action as {type:string}).type)))||
  ['LocalWorldRouteRequestedV2','LocalMoveRequestedV2','LocalMoveInterruptedV1','LocalDoorChangedV2','LocalPositionAdvancedV2','LocalGoalChosenV2','LocalExitRequestedV2','LocalExitCheckedV2'].includes(e.type);
export function domainCharacter(s:DomainStateV2,id:string){
  if(!Object.hasOwn(s.people,id))throw new WorldError('UNKNOWN_PERSON','Unknown domain NPC');
  const p=s.people[id];
  const a=s.scheduler.agents[id];
  return {model:'CharacterPublicStatus' as const,schemaVersion:2 as const,id:p.id,name:p.name,kind:'NPC' as const,
    contextId:p.contextId,activity:a?.activity??null,transit:a?.transit?clone(a.transit):null,
    ...(s.localSpace?{localTile:clone(s.localSpace.positions[id].tile),localGoal:clone(s.localSpace.positions[id].goal),
      ...(s.localSpace.config.schemaVersion===3?{localExit:s.localSpace.pending?.[id]?
        {status:'APPROACHING_EXIT',waitedMinutes:s.localSpace.pending[id]!.waited}:null}:{})}:{})};
}
export function domainEventFeed(s:DomainStateV2,events:DomainEventV2[],{after=0,limit=200}={}){
  if(!Number.isSafeInteger(after)||after<0||after>s.version||!Number.isSafeInteger(limit)||limit<1||limit>500)
    throw new WorldError('INVALID_READ','Invalid domain event cursor/limit');
  const eligible=events.filter(e=>e.seq>after&&e.seq<=s.version&&publicContextEvent(e));
  const items=eligible.slice(0,limit).map(e=>{
    if(e.type.startsWith('Governance')){
      const p=e.payload as {result?:{winnerId:string|null;turnout:number;electorateSize:number}};
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
       personId:e.type==='GovernanceElectionOpenedV1'?null:e.affectedIds[0]??null,...(p.result??{})};
    }
    if(e.type.startsWith('Furnishing'))return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
      personId:e.affectedIds[0]??null,...(e.payload.productId?{productId:e.payload.productId}:{})};
    if(e.type==='CottageProcurementRequestedV1'){
      const r=e.payload.request as {id:string;residentId:string;food:string;costCents:number;expiresAt:number};
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:r.residentId,requestId:r.id,food:r.food,costCents:r.costCents,expiresAt:r.expiresAt};
    }
    if(e.type==='CottageProcurementApprovedV1'||e.type==='CottageProcurementCancelledV1')return {
      id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId,requestId:e.payload.requestId,
      ...(e.type==='CottageProcurementApprovedV1'?{residentId:e.affectedIds[0],food:e.payload.food,costCents:e.payload.costCents}:{})};
    if(e.type.startsWith('Cottage'))return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId??e.affectedIds[0]??null,
      ...(e.payload.food?{food:e.payload.food}:{}),...(e.payload.quantity!==undefined?{quantity:e.payload.quantity}:{})};
    if(e.type==='ResidentialRoomOfferedV1'){
      const {id,prospectId,contactId,unit}=e.payload.offer as HousingOffer;
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId,offerId:id,prospectId,contactId,unit:clone(unit)};
    }
    if(e.type==='ResidentialRoomReleasedV1'||e.type==='ResidentialRoomDeclinedV1'||e.type==='ResidentAdmittedV1')
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
        personId:e.type==='ResidentAdmittedV1'?e.affectedIds[0]:e.actorId??e.affectedIds[0],
        offerId:e.payload.offerId,
        ...(e.type==='ResidentAdmittedV1'?{unit:clone(e.payload.unit),tile:clone(e.payload.arrival)}:{})};
    if(['ResidencyProspectOpenedV1','ResidencyProspectRespondedV1','ResidencyProspectVotedV1'].includes(e.type))return {
      id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId??e.affectedIds[0]??null,
      prospectId:e.type==='ResidencyProspectOpenedV1'?(e.payload.prospect as {id:string}).id:e.payload.prospectId,
      status:e.type==='ResidencyProspectOpenedV1'?'ASKED':e.payload.status,
      ...(e.type==='ResidencyProspectRespondedV1'?{reason:e.payload.reason}:{})};
    if(e.type==='CommunityPositionRecordedV1'){
      const {preference,reason}=e.payload.position as HousingPositionV1;
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId,
        proposalId:e.payload.proposalId,preference,reason};
    }
    if(e.type==='ExternalVisitorPeerMetV1')return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
      personId:e.actorId,visitId:e.payload.visitId,contactId:e.payload.contactId,status:'MET'};
    if(['ExternalVisitorInvitedV1','ExternalVisitorInvitedV2','ExternalVisitorRespondedV1','ExternalVisitorAdvancedV1','ExternalVisitorAdvancedV2'].includes(e.type))return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
      personId:e.affectedIds[0]??null,visitId:e.type.startsWith('ExternalVisitorInvited')?(e.payload.visit as {id:string}).id:e.payload.visitId,
      status:e.type.startsWith('ExternalVisitorInvited')?'INVITED':e.payload.status,
      ...(e.type==='ExternalVisitorRespondedV1'?{reason:e.payload.reason}:{})};
    if(e.type==='OfficeNpcHiredV1')return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
      personId:(e.payload.candidate as {id:string}).id,name:(e.payload.candidate as {name:string}).name};
    if(constructionMilestone(e.type)){
      const p=e.payload as Record<string,any>;
      const participant=/^Construction(Work|Completed)/.test(e.type)?e.affectedIds[0]:null;
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
        personId:e.actorId??participant??null,projectId:p.projectId??p.project?.id,
        ...(p.reason?{reason:p.reason}:{}),...(p.structure?.label?{building:p.structure.label}:{})};
    }
    if(['MarketEmploymentAcceptedV1','MarketEmploymentEndedV1','MarketShiftChangedV1'].includes(e.type)){
      const action=e.payload.action as {type:string;stallId:string};
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId,stallId:action.stallId,stage:action.type};
    }
    if(e.type==='MarketSaleCompletedV1'){
      const sale=e.payload.receipt as {buyerId:string;sellerId:string;stallId:string;food:string;priceCents:number};
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:sale.buyerId,sellerId:sale.sellerId,
        stallId:sale.stallId,food:sale.food,priceCents:sale.priceCents};
    }
    if(e.type==='LifeSupplyChangedV1'){
      const delivery=e.payload.entry as {marketId:string;food:string;quantity:number};
      return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,personId:e.actorId,
        stallId:delivery.marketId,food:delivery.food,quantity:delivery.quantity};
    }
    if(e.type==='CognitionRecordedV1'){
      const r=e.payload.record as {id:string;traceId:string;personId:string|null;kind:string;provider:string;model:string|null;summary:string;outcome:string;simMinute:number};
      return {id:e.eventId,sequence:e.seq,at:r.simMinute,type:e.type,personId:r.personId,recordId:r.id,traceId:r.traceId,
        kind:r.kind,provider:r.provider,model:r.model,summary:r.summary,outcome:r.outcome};
    }
    if(e.type==='WaterCatchmentChangedV1')return {id:e.eventId,sequence:e.seq,at:e.simMinute,type:e.type,
      personId:e.actorId,stage:e.payload.installed===true?'INSTALLED':
       (e.payload.action as {type:string}).type==='WATER_CATCHMENT_ORDER'?'ORDERED':'DELIVERED'};
    if(e.type==='ActionStartedV2'||e.type==='ActionCompletedV2'){
      const x=e.payload.execution as {id:string;actionId:string;actorId:string;contextId:string;status:string};
      return {id:e.eventId,sequence:e.seq,at:Number(e.payload.at??e.simMinute),type:e.type,
        personId:x.actorId,contextId:x.contextId,actionId:x.actionId,executionId:x.id,status:x.status};
    }
    if(['LocalWorldRouteRequestedV2','LocalMoveRequestedV2','LocalMoveInterruptedV1','LocalDoorChangedV2','LocalPositionAdvancedV2','LocalGoalChosenV2','LocalExitRequestedV2','LocalExitCheckedV2'].includes(e.type)){
      return {id:e.eventId,sequence:e.seq,at:Number(e.payload.at??e.simMinute),type:e.type,personId:String(e.payload.personId),
        ...(e.type==='LocalPositionAdvancedV2'?{tile:clone(e.payload.tile),outcome:e.payload.outcome,
          ...(typeof e.payload.enteredContextId==='string'?{enteredContextId:e.payload.enteredContextId}:{}),
          ...(e.payload.blocked?{blocked:clone(e.payload.blocked),retry:(e.payload.goal as any)?.blockedSteps??null,nextAttemptAt:(e.payload.follow as any)?.at??null}:{})}:{}),
        ...(e.type==='LocalWorldRouteRequestedV2'?{contextId:e.payload.toContextId,target:clone(e.payload.to)}:{}),
        ...(e.type==='LocalGoalChosenV2'?{choice:e.payload.choice,reason:e.payload.reason,
          landmarkId:e.payload.landmarkId,target:clone(e.payload.target),
          ...(e.payload.recovery?{recovery:clone(e.payload.recovery)}:{})}:{}),
        ...(e.type==='LocalMoveRequestedV2'?{target:clone(e.payload.to)}:{}),
        ...(e.type==='LocalMoveInterruptedV1'?{reason:e.payload.reason,from:clone(e.payload.from),target:clone(e.payload.to)}:{}),
        ...(e.type==='LocalDoorChangedV2'?{doorId:e.payload.doorId,open:e.payload.open}:{}),
        ...(e.type==='LocalExitRequestedV2'?{outcome:'REQUESTED',contextId:e.payload.toContextId}:{}),
        ...(e.type==='LocalExitCheckedV2'?{outcome:e.payload.outcome,reason:e.payload.reason,
          ...(e.payload.outcome==='DEPART'?{contextId:e.payload.toContextId}:{}),gate:clone(e.payload.gate)}:{})};
    }
    return {id:e.eventId,sequence:e.seq,at:Number(e.payload.at??e.simMinute),type:e.type==='SchedulerStep'?'ContextArrivedV2':e.type,
      personId:String(e.payload.personId),contextId:String(e.payload.toContextId??(e.payload.agent as {contextId:string}).contextId)};
  });
  return {model:'EventFeed' as const,schemaVersion:2 as const,worldId:s.worldId,throughVersion:s.version,
    nextCursor:eligible.length>limit?items.at(-1)!.sequence:s.version,hasMore:eligible.length>limit,items};
}
export function domainSnapshot(s:DomainStateV2,events:DomainEventV2[],initialMinute:number,options={}){
  const feed=domainEventFeed(s,events,options);
  return {model:'WorldSnapshot' as const,schemaVersion:2 as const,domainContractVersion:2 as const,
    worldId:s.worldId,worldVersion:s.version,simMinute:s.simMinute,initialMinute,elapsedMinutes:s.simMinute-initialMinute,
    residents:Object.keys(s.people).sort().map(id=>domainCharacter(s,id)),
    externalVisitors:clone(s.externalVisits?.visits??[]),
    residencyProspects:clone(s.residencyProspects?.items??[]),
    contexts:Object.values(s.contexts).sort((a,b)=>a.id<b.id?-1:1).map(c=>clone(c)),feed,
    ...(s.localSpace?{localDoors:clone(s.localSpace.doors),localSpaceVersion:s.localSpace.config.schemaVersion}:{}),
    ...(housePracticeStation(s)?{housePracticeStation:housePracticeStation(s)}:{}),
    ...(s.worldGeometry?{worldGeometry:{schemaVersion:1 as const,profileId:s.worldGeometry.profileId,revision:s.worldGeometry.revision,
      width:s.worldGeometry.width,height:s.worldGeometry.height,objects:clone(s.worldGeometry.objects)}}:{}),
    ...(s.economy?{economy:{currency:s.economy.currency,profileId:s.economy.profileId,
      balances:clone(s.economy.balances),transferCount:s.economy.transfers.length}}:{}),
    ...(s.life?{lifeEnabled:true}:{}),
    stats:{processedTasks:s.scheduler.processedTasks,publicEvents:events.filter(publicContextEvent).length}};
}
