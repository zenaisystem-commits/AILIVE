import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFurnishingPort,createFurnishingUsePort,createResidencyDiscussionPort,createResidencyDecisionPort} from './operational-world-ports.mjs';
import {dispatchFurnishings} from './furnishing-policy.mjs';
import {dispatchResidencyDiscussion,dispatchResidencyDecisions} from './residency-prospect-policy.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
const invalid={code:'OPERATIONAL_COMMAND_INVALID'},denied={code:'OPERATIONAL_SCOPE_DENIED'};
const cmd=(type,extra={},actorId='lea')=>({expectedVersion:20,idempotencyKey:'test-123',action:{type,actorId,...extra}});
function fixture(){
 const actions=[],tile={x:1,y:1};
 const frame={worldVersion:20,simMinute:660,residents:[{id:'lea',activity:'WAIT',localTile:tile},{id:'mia',activity:'WAIT',localTile:{x:2,y:1}}],externalVisitors:[{id:'visit-1',contactId:'tessa',inviterId:'lea',answer:'ACCEPTED',metAt:650}],residencyProspects:[]};
 const authority={founderIds:['lea'],mandates:{lea:{PROCUREMENT:720}}};
 const design={orders:[],proposals:[],rooms:frame.residents.map(a=>({id:`room-${a.id}`,ownerId:a.id,scope:'PRIVATE',spots:[tile]})),products:[{id:'decor',kind:'decoration',style:'loft',priceCents:300,stock:1}],budgets:{lea:800,mia:800}};
 const rows=[{orderId:'furnishing-1',actorId:'lea',eligible:true,accessTiles:[tile],use:null,repairNeeded:true,repairEligible:true,repairHammerId:'hammer-1'}];
 const world=Object.fromEntries([...new Set(Object.values(policy.ports).flatMap(p=>p.reads))].map(k=>[k,()=>null]));
 let due=null;
 Object.assign(world,{frame:()=>frame,founderAuthorityState:()=>authority,furnishingState:()=>design,furnishingUseState:()=>rows,furnishingDeliveryDue:()=>due,furnishingDelivery:(...a)=>actions.push(a),furnishingUseObserve:(...a)=>actions.push(a),housingOffers:()=>[],housingUnits:()=>[{buildingId:'cottage-1',roomId:'room-1',bedId:'bed-1'}],lifeState:()=>({hunger:{lea:40,mia:30}}),cottageState:()=>({water:12}),npc:()=>({personality:()=>({traits:{initiative:10,quietPreference:3,uncertaintyTolerance:8,curiosity:10,persistence:10}}),submit:({action})=>{actions.push(action);if(action.type==='FOUNDER_MANDATE_SET')authority.mandates.lea.ADMISSION=action.expiresAt;}})});
 return {world,frame,authority,design,rows,actions,setDue:v=>due=v,tile};
}
test('design scope allows own private purchase only with live founder mandate; spots are detached',()=>{
 const f=fixture(),p=createFurnishingPort(f.world),a={productId:'decor',roomId:'room-lea',tile:f.tile,proposalId:null};
 const copy=p.furnishingState({includeSpots:true});copy.products[0].stock=0;assert.equal(f.design.products[0].stock,1);
 assert.throws(()=>p.furnishingState({includeSpots:true,other:true}),{code:'OPERATIONAL_READ_DENIED'});
 assert.throws(()=>p.npc('lea').submit(cmd('FURNISH_ORDER',{...a,roomId:'room-mia'})),invalid);
 assert.throws(()=>p.npc('lea').submit(cmd('FURNISH_USE_START',{orderId:'furnishing-1'})),denied);
 f.authority.mandates.lea.PROCUREMENT=660;assert.throws(()=>p.npc('lea').submit(cmd('FURNISH_ORDER',a)),invalid);
 f.authority.mandates.lea.PROCUREMENT=720;p.npc('lea').submit(cmd('FURNISH_ORDER',a));assert.equal(f.actions.length,1);
});
test('production furnishing dispatcher reaches scoped purchase with unchanged action',()=>{
 const f=fixture();dispatchFurnishings(createFurnishingPort(f.world),HOUSE_LAYOUT,{autoDevelopment:true});assert.equal(f.actions.length,1);assert.equal(f.actions[0].type,'FURNISH_ORDER');assert.equal(f.actions[0].actorId,'lea');
});
test('delivery, placement and use controls are separated and tied to current order',()=>{
 const f=fixture(),p=createFurnishingPort(f.world),u=createFurnishingUsePort(f.world);f.setDue('furnishing-1');
 assert.equal(u.furnishingDelivery,undefined);assert.equal(p.furnishingUseObserve,undefined);
 assert.throws(()=>p.furnishingDelivery('furnishing-2',20),invalid);assert.throws(()=>p.furnishingDelivery('furnishing-1',19),invalid);p.furnishingDelivery('furnishing-1',20);
 f.design.orders.push({id:'furnishing-1',actorId:'lea',status:'DELIVERED'});
 assert.throws(()=>p.npc('mia').submit(cmd('FURNISH_COLLECT',{orderId:'furnishing-1'},'mia')),invalid);p.npc('lea').submit(cmd('FURNISH_COLLECT',{orderId:'furnishing-1'}));
 assert.throws(()=>u.npc('mia').submit(cmd('FURNISH_USE_RESERVE',{orderId:'furnishing-1',tile:f.tile},'mia')),invalid);
 assert.throws(()=>u.npc('lea').submit(cmd('FURNISH_USE_REPAIR',{orderId:'furnishing-1',tile:f.tile,hammerId:'other'})),invalid);
 u.npc('lea').submit(cmd('FURNISH_USE_RESERVE',{orderId:'furnishing-1',tile:f.tile}));assert.throws(()=>u.furnishingUseObserve('furnishing-1',20),invalid);
 f.rows[0].use={actorId:'lea',observedAt:659,startedAt:659,reservedAt:658};u.furnishingUseObserve('furnishing-1',20);
 assert.throws(()=>u.npc('mia').submit(cmd('FURNISH_USE_CANCEL',{orderId:'furnishing-1'},'mia')),invalid);
});
test('discussion requires own met visitor, cannot approve admission',()=>{
 const f=fixture(),p=createResidencyDiscussionPort(f.world);
 assert.throws(()=>p.npc('mia').submit(cmd('RESIDENCE_EXPLORE',{visitId:'visit-1'},'mia')),invalid);
 assert.throws(()=>p.npc('lea').submit(cmd('RESIDENCE_VOTE',{prospectId:'x',vote:'YES'})),denied);
 p.npc('lea').submit(cmd('RESIDENCE_EXPLORE',{visitId:'visit-1'}));assert.equal(f.actions.length,1);
 // The actual discussion dispatch uses the existing interest threshold.
 f.frame.externalVisitors.push({...f.frame.externalVisitors[0],id:'visit-2',metAt:651});
 assert.equal(dispatchResidencyDiscussion(p,()=>true),true);
});
test('admission votes, sponsorship and mandates stay separate from unrelated powers',()=>{
 const f=fixture(),p=createResidencyDecisionPort(f.world),prospect={id:'prospect-1',sponsorId:'lea',contactId:'tessa',status:'INTERESTED',electorate:['lea'],votes:{},respondedAt:650};f.frame.residencyProspects=[prospect];
 assert.throws(()=>p.npc('mia').submit(cmd('RESIDENCE_VOTE',{prospectId:prospect.id,vote:'YES'},'mia')),invalid);
 p.npc('lea').submit(cmd('RESIDENCE_VOTE',{prospectId:prospect.id,vote:'YES'}));
 prospect.status='SUPPORTED';prospect.votes.lea='YES';
 const offer={type:'RESIDENCE_ROOM_OFFER',actorId:'lea',prospectId:prospect.id,buildingId:'cottage-1',roomId:'room-1'};
 assert.throws(()=>p.npc('lea').submit(cmd('FOUNDER_MANDATE_SET',{scope:'PROCUREMENT',expiresAt:720})),invalid);
 assert.throws(()=>p.npc('lea').submit(cmd('RESIDENCE_ROOM_OFFER',{prospectId:prospect.id,buildingId:'cottage-1',roomId:'room-1'})),invalid);
 dispatchResidencyDecisions(p,f.frame,{roomOffer:offer});assert.equal(f.actions.at(-1).scope,'ADMISSION');
 dispatchResidencyDecisions(p,f.frame,{roomOffer:offer});assert.deepEqual(f.actions.at(-1),offer);
 assert.throws(()=>p.npc('lea').submit(cmd('RESIDENCE_ROOM_OFFER',{prospectId:prospect.id,buildingId:'other',roomId:'room-1'})),invalid);
});
