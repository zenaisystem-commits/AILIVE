import {COTTAGE_BLUEPRINT_ID,MARKET_BLUEPRINT_ID,WORKSHOP_BLUEPRINT_ID,YARD_SHED_BLUEPRINT_V1} from '../dist/core/construction-catalog.js';
import {constructionExperience} from './settlement-needs.mjs';

const buildingPriorities={
 SUPPLY:{[YARD_SHED_BLUEPRINT_V1.id]:24,[MARKET_BLUEPRINT_ID]:8},
 BUILD:{[WORKSHOP_BLUEPRINT_ID]:40,[YARD_SHED_BLUEPRINT_V1.id]:12},
 COMMUNITY:{[MARKET_BLUEPRINT_ID]:36,[COTTAGE_BLUEPRINT_ID]:22}
};

export function prioritizeConstruction(needs,style){
 const bonus=buildingPriorities[style];
 if(!bonus)return needs;
 return needs.slice().sort((a,b)=>(b.score+(bonus[b.blueprintId]??0))-(a.score+(bonus[a.blueprintId]??0)));
}

export function dispatchGovernance(world){
 const g=world.governanceState();
 if(!g)return;
 const frame=world.frame(),now=frame.simMinute,e=g.election;
 const control=type=>world.governanceControl({expectedVersion:frame.worldVersion,
  idempotencyKey:`governance-control-${type.toLowerCase().replaceAll('_','-')}-${now}`,action:{type}});
 if(!e){
  if(now>=g.nextElectionAt)control('GOVERNANCE_OPEN_ELECTION');
  return;
 }
 if(now>=e.closesAt||e.voted.length===e.electorate.length){control('GOVERNANCE_CLOSE_ELECTION');return;}
 const voter=frame.residents.find(r=>e.electorate.includes(r.id)&&!e.voted.includes(r.id)&&r.activity==='WAIT'&&r.localTile&&!r.transit);
 if(!voter)return;
 const traits=world.npc(voter.id).personality().traits;
 const work=world.livelihoodState()?.completed??[];
 const crew=new Map(constructionExperience(world.constructionState()).map(person=>[person.personId,person.minutes]));
 const candidates=e.electorate.map(id=>{
  const p=world.npc(id).personality().traits;
  const coordination=(p.initiative+p.uncertaintyTolerance)*(10+traits.curiosity);
  const reliability=(p.persistence+Math.min(4,work.filter(job=>job.actorId===id).length)+Math.min(4,(crew.get(id)??0)/60))*(10+traits.quietPreference);
  return {id,score:coordination+reliability+(id===g.leaderId?traits.persistence:0)};
 });
 candidates.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 world.npc(voter.id).submit({expectedVersion:frame.worldVersion,idempotencyKey:`governance-vote-${e.openedAt}-${voter.id}`,
  action:{type:'GOVERNANCE_VOTE',actorId:voter.id,candidateId:candidates[0].id}});
}
