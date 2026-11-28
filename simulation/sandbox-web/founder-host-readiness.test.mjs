/** Narrow host deferral regressions. They are not acceptance of an actual paid
 * procurement service or a complete newcomer admission. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {assertFounderAction} from '../dist/core/domain-founder-authority.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {dispatchCottageSupply} from './cottage-policy.mjs';
import {dispatchResidencyDecisions} from './residency-prospect-policy.mjs';

function fixture(){
 const state=initialDomainState({...makeHouseSeed(17,'everyday',4,3,'P07'),founderAuthorityVersion:2});
 state.people.tessa={id:'tessa',kind:'NPC',name:'Tessa',contextId:'home'};
 const requests=[];
 const frame={simMinute:600,worldVersion:12,residents:[{id:'lea',localTile:{x:1,y:1},activity:'WAIT'},{id:'tessa',localTile:{x:2,y:1},activity:'WAIT'}],residencyProspects:[]};
 state.simMinute=frame.simMinute;
 const cottage={residentId:'tessa',rainDay:0,pending:null,stock:{bread:0,apple:0},balanceCents:2400};
 const world={frame:()=>frame,founderAuthorityState:()=>structuredClone(state.founderAuthority),cottageState:()=>cottage,
  householdState:()=>({marketAvailable:{bread:4,apple:4},pricesCents:{bread:225,apple:120}}),
  lifeState:()=>({residents:{tessa:{inventory:{bread:0,apple:0}}}}),
  npc:id=>({submit:({action})=>{assert.equal(id,action.actorId);assertFounderAction(state,action.type,id,action);requests.push(action);}})};
 const roomOffer={type:'RESIDENCE_ROOM_OFFER',actorId:'lea',prospectId:'prospect-1',buildingId:'house',roomId:'room-1'};
 return {state,world,frame,roomOffer,requests};
}

test('canonical boundary still denies an unauthorized cottage import and room offer',()=>{
 const f=fixture();
 assert.throws(()=>assertFounderAction(f.state,'COTTAGE_ORDER','tessa'),{code:'FOUNDER_REQUIRED'});
 assert.throws(()=>assertFounderAction(f.state,'RESIDENCE_ROOM_OFFER','lea'),{code:'FOUNDER_MANDATE_REQUIRED'});
 assert.deepEqual(f.requests,[]);
});

test('V2 cottage supply should defer an unauthorized external order without aborting (no affordable stock)',()=>{
 const f=fixture();
 f.world.householdState=()=>({marketAvailable:{bread:0,apple:0},pricesCents:{bread:225,apple:120}});
 assert.doesNotThrow(()=>dispatchCottageSupply(f.world));
 assert.deepEqual(f.requests,[]);
});

test('V2 room offer should defer or seek a voluntary valid mandate without aborting',()=>{
 const f=fixture();
 assert.doesNotThrow(()=>dispatchResidencyDecisions(f.world,f.frame,{roomOffer:f.roomOffer}));
 assert.ok(!f.requests.some(a=>a.type==='RESIDENCE_ROOM_OFFER'));
});

test('willing founder first renews an expired admission mandate, then submits the exact housing offer',()=>{
 const f=fixture();
 const prospect={id:'prospect-1',sponsorId:'lea',contactId:'emil',status:'SUPPORTED',votes:{lea:'YES'}};
 f.frame.residencyProspects=[prospect];f.frame.externalVisitors=[{contactId:'emil',metAt:590}];
 f.world.housingOffers=()=>[];f.world.housingUnits=()=>[{buildingId:'cottage-1',roomId:'room-1',bedId:'bed-1'}];
 f.world.cottageState=()=>({water:12});f.world.careState=()=>null;
 f.world.lifeState=()=>({hunger:{lea:40}});
 f.roomOffer.buildingId='cottage-1';
 f.world.npc=id=>({personality:()=>({traits:{initiative:8}}),submit:({action})=>{
  assert.equal(id,action.actorId);assertFounderAction(f.state,action.type,id,action);f.requests.push(action);
  if(action.type==='FOUNDER_MANDATE_SET')f.state.founderAuthority.mandates[id]={ADMISSION:action.expiresAt};
 }});
 dispatchResidencyDecisions(f.world,f.frame,{roomOffer:f.roomOffer});
 assert.deepEqual(f.requests,[{type:'FOUNDER_MANDATE_SET',actorId:'lea',scope:'ADMISSION',expiresAt:660}]);
 f.frame.simMinute=605;f.state.simMinute=605;
 dispatchResidencyDecisions(f.world,f.frame,{roomOffer:f.roomOffer});
 assert.deepEqual(f.requests[1],f.roomOffer);
});

test('nonfounder sponsorship cannot acquire admission privileges; unrelated errors remain visible',()=>{
 const f=fixture();
 dispatchResidencyDecisions(f.world,f.frame,{roomOffer:{...f.roomOffer,actorId:'tessa'}});assert.deepEqual(f.requests,[]);
 f.state.founderAuthority.mandates.lea={ADMISSION:660};
 f.world.npc=()=>({submit:()=>{throw Object.assign(new Error('UNEXPECTED'),{code:'UNEXPECTED'});}});
 assert.throws(()=>dispatchResidencyDecisions(f.world,f.frame,{roomOffer:f.roomOffer}),/UNEXPECTED/);
});

import {dispatchMaintenance} from './maintenance-policy.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {workDeskForLayout} from './livelihood-workstation.mjs';
test('private tool purchasing waits for live founder procurement mandate; local work remains separate',()=>{
 const f=fixture(),desk=workDeskForLayout(HOUSE_LAYOUT);
 const actor={id:'lea',activity:'WAIT',contextId:'work',localTile:{x:desk.x-1,y:desk.y}};
 f.frame.residents=[actor];f.world.cottageState=()=>null;
 f.world.propertyState=()=>({simMinute:600,items:{},maintenance:{orders:[],roots:{},durability:{},job:null}});
 f.world.lifeState=()=>({hunger:{lea:0}});f.world.careState=()=>null;f.world.waterState=()=>null;
 f.world.gardenState=()=>null;f.world.livelihoodState=()=>null;f.world.furnishingState=()=>({budgets:{lea:10000}});
 assert.deepEqual(dispatchMaintenance(f.world,HOUSE_LAYOUT),[]);assert.deepEqual(f.requests,[]);
 f.state.founderAuthority.mandates.lea={PROCUREMENT:600};
 assert.deepEqual(dispatchMaintenance(f.world,HOUSE_LAYOUT),[]);assert.deepEqual(f.requests,[]);
 f.state.founderAuthority.mandates.lea={PROCUREMENT:660};
 assert.deepEqual(dispatchMaintenance(f.world,HOUSE_LAYOUT),['lea']);
 assert.deepEqual(f.requests,[{type:'TOOL_ORDER',kind:'trowel',actorId:'lea'}]);
});
