import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareResidencyProspect,applyResidencyProspect,validateResidencyProspects,residencyProspectDue} from '../dist/core/domain-residency-prospects.js';
import {chooseResidencyDiscussion} from './residency-prospect-policy.mjs';

function world({contactId='tessa',inviterId='lea',metAt=590,minute=600}={}){
 const contactName={tessa:'Tessa',emil:'Emil',aylin:'Aylin'}[contactId];
 const visit={id:`visit-${contactId}-480`,contactId,name:contactName,inviterId,
  status:'LEFT',answer:'ACCEPTED',invitedAt:480,arrivesAt:510,answeredAt:485,
  answerReason:'AVAILABLE_FOR_VISIT',tile:null,metAt,leftAt:599};
 return {simMinute:minute,life:{},localSpace:{config:{houseProfile:{layoutRevision:'house_P07'}}},
  people:{lea:{id:'lea'},jonas:{id:'jonas'}},scheduler:{agents:{lea:{},jonas:{}}},
  externalVisits:{schemaVersion:1,visits:[visit]},residencyProspects:undefined};
}
const apply=(s,a)=>{const change=prepareResidencyProspect(s,a);applyResidencyProspect(s,change.type,change.payload);return change;};

test('outside people are prospects only after a real meeting; no rights or housing assigned',()=>{
 const s=world();const invite={type:'RESIDENCE_EXPLORE',actorId:'lea',visitId:'visit-tessa-480'};
 const originalPeople=structuredClone(s.people),originalLocal=structuredClone(s.localSpace);
 assert.throws(()=>prepareResidencyProspect({...s,externalVisits:{schemaVersion:1,visits:[{...s.externalVisits.visits[0],metAt:null}]}},invite),/RESIDENCE_NO_CONFIRMED_RELATION/);
 assert.throws(()=>prepareResidencyProspect(s,{...invite,actorId:'jonas'}),/RESIDENCE_NO_CONFIRMED_RELATION/);
 const opened=apply(s,invite);
 assert.equal(opened.type,'ResidencyProspectOpenedV1');
 assert.equal(s.residencyProspects.items[0].status,'ASKED');
 assert.deepEqual(s.people,originalPeople);
 assert.deepEqual(s.localSpace,originalLocal);
 assert.equal(residencyProspectDue(s),false);
 assert.throws(()=>prepareResidencyProspect(s,{type:'RESIDENCE_GUEST_CONSIDER',actorId:'world'}),/RESPONSE_NOT_DUE/);
 s.simMinute=615;
 assert.equal(residencyProspectDue(s),true);
 const answer=apply(s,{type:'RESIDENCE_GUEST_CONSIDER',actorId:'world'});
 assert.equal(answer.payload.status,'INTERESTED');
 assert.equal(s.residencyProspects.items[0].status,'INTERESTED');
 const id=s.residencyProspects.items[0].id;
 assert.throws(()=>prepareResidencyProspect(s,{type:'RESIDENCE_VOTE',actorId:'stranger',prospectId:id,vote:'YES'}),/RESIDENCE_VOTE_DENIED/);
 apply(s,{type:'RESIDENCE_VOTE',actorId:'lea',prospectId:id,vote:'YES'});
 assert.throws(()=>prepareResidencyProspect(s,{type:'RESIDENCE_VOTE',actorId:'lea',prospectId:id,vote:'YES'}),/RESIDENCE_VOTE_DENIED/);
 apply(s,{type:'RESIDENCE_VOTE',actorId:'jonas',prospectId:id,vote:'YES'});
 assert.equal(s.residencyProspects.items[0].status,'SUPPORTED');
 assert.deepEqual(s.people,originalPeople);
 assert.deepEqual(s.localSpace,originalLocal);
 validateResidencyProspects(s);
});

test('outside person can decline; community can reject; another verified visit allows reconsideration',()=>{
 const s=world({contactId:'emil',inviterId:'jonas'});
 apply(s,{type:'RESIDENCE_EXPLORE',actorId:'jonas',visitId:'visit-emil-480'});
 s.simMinute=620;
 assert.equal(apply(s,{type:'RESIDENCE_GUEST_CONSIDER',actorId:'world'}).payload.status,'DECLINED');
 assert.throws(()=>prepareResidencyProspect(s,{type:'RESIDENCE_VOTE',actorId:'lea',prospectId:s.residencyProspects.items[0].id,vote:'YES'}),/RESIDENCE_VOTE_DENIED/);
 s.simMinute=2180;
 s.externalVisits.visits.push({...s.externalVisits.visits[0],id:'visit-emil-2000',invitedAt:2000,arrivesAt:2030,metAt:2100,leftAt:2130});
 apply(s,{type:'RESIDENCE_EXPLORE',actorId:'jonas',visitId:'visit-emil-2000'});
 s.simMinute=2195;
 assert.equal(apply(s,{type:'RESIDENCE_GUEST_CONSIDER',actorId:'world'}).payload.status,'INTERESTED');
 apply(s,{type:'RESIDENCE_VOTE',actorId:'lea',prospectId:s.residencyProspects.items[1].id,vote:'NO'});
 assert.equal(s.residencyProspects.items[1].status,'REJECTED');
 validateResidencyProspects(s);
});

test('optional candidacy proposal requires available resident and no standing application',()=>{
 let history=[];
 const visit={id:'visit-tessa-480',contactId:'tessa',inviterId:'lea',metAt:590,answer:'ACCEPTED'};
 const frame={simMinute:600,externalVisitors:[visit],residencyProspects:history,residents:[{id:'lea',localTile:{x:22,y:8}}]};
 const fake={frame:()=>frame,npc:()=>({personality:()=>({traits:{initiative:8,quietPreference:3}})})};
 assert.deepEqual(chooseResidencyDiscussion(fake,()=>true),{personId:'lea',visitId:visit.id});
 assert.equal(chooseResidencyDiscussion(fake,()=>false),null);
 history.push({contactId:'tessa',visitId:visit.id,status:'ASKED'});
 assert.equal(chooseResidencyDiscussion(fake,()=>true),null);
});
