import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHouseLocalSpaceConfig} from './settlement-layout.mjs';
import {HOUSE_RESIDENTS} from './house-residents.mjs';
import {prepareResidentialHousing,applyResidentialHousing,validateResidentialHousing,eligibleHousingUnits,liveHousingOffers} from '../dist/core/domain-residential-housing.js';
import {prepareRoomDecision,applyRoomDecision,roomDecisionDue} from '../dist/core/domain-resident-admission.js';
import {generateDomainPersonalities} from '../dist/core/portable-personality.js';
const initial=()=>({simMinute:800,life:{},scheduler:{enabled:true},localSpace:{config:makeHouseLocalSpaceConfig(HOUSE_RESIDENTS)},
 people:Object.fromEntries(HOUSE_RESIDENTS.map(x=>[x.id,x])),
 residencyProspects:{schemaVersion:1,items:[{id:'prospect-visit-tessa-480',contactId:'tessa',name:'Tessa',visitId:'visit-tessa-480',sponsorId:'lea',purpose:'RESIDENCE',status:'SUPPORTED',openedAt:600,
 respondedAt:615,responseReason:'KNOWN_PERSON',electorate:HOUSE_RESIDENTS.map(p=>p.id).sort(),votes:Object.fromEntries(HOUSE_RESIDENTS.map(p=>[p.id,'YES']))}]}});
const offer=(s,prospectId='prospect-visit-tessa-480',actorId='lea')=>prepareResidentialHousing(s,{type:'RESIDENCE_ROOM_OFFER',actorId,prospectId,buildingId:'main-dwelling',roomId:'room-vacant'});
const submit=(s,change)=>applyResidentialHousing(s,change.type,structuredClone(change.payload));
test('verified unit and community support allow only a reversible conditional room offer',()=>{
 const s=initial(),old=structuredClone(s.people),oldPositions=structuredClone(s.localSpace);
 assert.deepEqual(eligibleHousingUnits(s).map(x=>x.roomId),['room-vacant']);
 assert.throws(()=>offer({...s,residencyProspects:{schemaVersion:1,items:[{...s.residencyProspects.items[0],status:'INTERESTED'}]}}),/HOUSING_CONSENT_REQUIRED/);
 assert.throws(()=>offer(s,undefined,'jonas'),/HOUSING_CONSENT_REQUIRED/);
 assert.throws(()=>prepareResidentialHousing(s,{type:'RESIDENCE_ROOM_OFFER',actorId:'lea',prospectId:s.residencyProspects.items[0].id,buildingId:'main-dwelling',roomId:'room-lea'}),/HOUSING_UNIT_NOT_VERIFIED/);
 const change=offer(s);assert.equal(change.type,'ResidentialRoomOfferedV1');submit(s,change);
 assert.equal(liveHousingOffers(s).length,1);
 assert.deepEqual(s.people,old);assert.deepEqual(s.localSpace,oldPositions);
 assert.throws(()=>offer(s),/HOUSING_ALREADY_HELD/);
 validateResidentialHousing(s);
 assert.throws(()=>prepareResidentialHousing(s,{type:'RESIDENCE_ROOM_RELEASE',actorId:'jonas',offerId:change.payload.offer.id}),/HOUSING_RELEASE_DENIED/);
 const release=prepareResidentialHousing(s,{type:'RESIDENCE_ROOM_RELEASE',actorId:'lea',offerId:change.payload.offer.id});submit(s,release);
 assert.equal(liveHousingOffers(s).length,0);validateResidentialHousing(s);
});
test('expiry frees the bed without mutating rights, while corrupt terms and double claims are refused',()=>{
 const s=initial();submit(s,offer(s));const copy=structuredClone(s);
 s.simMinute+=1440;assert.equal(liveHousingOffers(s).length,0);
 validateResidentialHousing(s);
 assert.deepEqual(copy.people,s.people);
 assert.throws(()=>{const corrupted=structuredClone(copy);corrupted.residentialHousing.offers[0].unit.bedId='made-up';validateResidentialHousing(corrupted)},/HOUSING_LEDGER_INVALID/);
 assert.throws(()=>{const corrupted=structuredClone(copy);corrupted.residentialHousing.offers.push({...corrupted.residentialHousing.offers[0],id:'housing-prospect-visit-emil-480-800'});validateResidentialHousing(corrupted)},/HOUSING_LEDGER_INVALID/);
});

test('the outside contact can refuse a current offer while offers alone cannot register a resident',()=>{
 const state=initial(),prospect=state.residencyProspects.items[0];
 Object.assign(state,{life:{schemaVersion:2,residents:{}},houseCare:{schemaVersion:2},property:{},memory:{},
  homeRecovery:{routines:[{}]},externalVisits:{visits:[{
   id:prospect.visitId,contactId:prospect.contactId,answer:'ACCEPTED',status:'LEFT',metAt:590
  }]}});
 const offered=offer(state),{offer:terms}=offered.payload;
 submit(state,offered);
 const action={type:'RESIDENCE_ROOM_REVIEW',actorId:'world',offerId:terms.id};
 assert.throws(()=>prepareRoomDecision(state,action),{code:'HOUSING_RESPONSE_NOT_DUE'});
 state.simMinute+=30;
 state.personalities=generateDomainPersonalities([{id:'tessa'}],17);
 assert.equal(roomDecisionDue(state),null,'No supply evidence');
 assert.throws(()=>prepareRoomDecision(state,{...action,actorId:'lea'}),{code:'HOUSING_RESPONSE_DENIED'});
 // A different personality seed can make the same contact want another meeting.
 const cautiousSeed=[1,2,3,4,5,6,7,8,9,10].find(seed=>
  generateDomainPersonalities([{id:'tessa'}],seed).profiles[0].traits.uncertaintyTolerance<4);
 assert.ok(cautiousSeed);
 state.personalities.generationSeed=cautiousSeed;
 const people=structuredClone(state.people);
 const reply=prepareRoomDecision(state,action);
 assert.equal(reply.type,'ResidentialRoomDeclinedV1');
 applyRoomDecision(state,reply.type,reply.payload);
 validateResidentialHousing(state);
 assert.deepEqual(state.people,people);
 assert.equal(liveHousingOffers(state).length,0);
 assert.throws(()=>offer(state),/HOUSING_CONTACT_DECLINED/);
 assert.throws(()=>prepareRoomDecision(state,action),{code:'HOUSING_RESPONSE_NOT_DUE'});
});
