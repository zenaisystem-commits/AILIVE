/**
 * Read-only realization view of the ONE canonical city survey and construction
 * ledgers. The survey's historical NOT_BUILT flag is a registration-time
 * assertion, not the live state of a surveyed parcel.
 */
import {constructionProjects,parseConstructionProposal} from '../dist/core/domain-construction.js';

const priority={COMPLETED:5,WORKING:4,PAUSED:4,ASSIGNED:4,MATERIALS_READY:4,ORDERED:4,APPROVED:3,PENDING:2,REJECTED:1,CANCELLED:1};
export function projectCityRealization(world){
 const districts=world.citySurveyState()?.districts??{};
 const construction=world.constructionState();
 const proposals=Object.values(world.communityConsentState()?.proposals??{}).flatMap(p=>{
  const parsed=parseConstructionProposal(p);
  return parsed?.districtId?[{districtId:parsed.districtId,parcelId:parsed.parcelId,kind:'PROPOSAL',status:p.status,
   proposalId:p.id,proposerId:p.proposerId}]:[];
 });
 const projects=constructionProjects(construction).filter(p=>p.districtId).map(p=>({districtId:p.districtId,
  parcelId:p.parcelId,kind:'PROJECT',status:p.status,proposalId:p.proposalId,projectId:p.id,
  ...(p.status==='COMPLETED'?{footprint:{x:p.site.x,y:p.site.y,w:p.site.w,h:p.site.h},completedAt:p.completedAt}:{})}));
 const byDistrict={};let built=0,working=0;
 for(const [id,district] of Object.entries(districts)){
  const parcels={};
  for(const parcel of district.parcels){
   const linked=[...proposals,...projects].filter(x=>x.districtId===id&&x.parcelId===parcel.id)
    .sort((a,b)=>(priority[b.status]??0)-(priority[a.status]??0)||Number(b.kind==='PROJECT')-Number(a.kind==='PROJECT'));
   const latest=linked[0]??null;
   const state=latest?.status==='COMPLETED'?'BUILT':latest?.kind==='PROJECT'&&
    !['CANCELLED'].includes(latest.status)?'IN_PROGRESS':latest?.status==='APPROVED'?'CONSENT_GRANTED':
    latest?.status==='PENDING'?'AWAITING_CONSENT': 'NO_ACTIVE_BUILD';
   built+=Number(state==='BUILT');working+=Number(state==='IN_PROGRESS');
   parcels[parcel.id]={status:state,...(latest?{evidence:latest}:{}),landTitle:'NOT_GRANTED_BY_SURVEY'};
  }
  byDistrict[id]={parcels};
 }
 return {schemaVersion:1,worldVersion:world.frame().worldVersion,built,working,districts:byDistrict,
  authority:'DERIVED_FROM_CANONICAL_JOURNAL_NOT_A_CONSTRUCTION_COMMAND'};
}
