import test from 'node:test';
import assert from 'node:assert/strict';
import {householdExperience} from '../dist/core/house-experience.js';
import {rankExternalInvitation,planVisitorHostApproach} from './external-visitor-policy.mjs';

test('only a verified modern arrival generates a private visit memory',()=>{
 const modern={type:'ExternalVisitorAdvancedV2',affectedIds:['lea'],payload:{visitId:'visit-tessa-480',status:'MET'}};
 assert.deepEqual(householdExperience(modern),{ownerId:'lea',topic:'alltag:besuch:tessa',
  summary:'Ich habe Tessa im Hof persönlich getroffen.',importance:64,valence:25});
 assert.equal(householdExperience({...modern,payload:{...modern.payload,status:'WAITING'}}),null);
 assert.equal(householdExperience({...modern,type:'ExternalVisitorAdvancedV1'}),null,
  'legacy visit replay must not gain a new memory consequence');
});

test('host may interrupt only for accepted real visit, not a declined or pending invitation',()=>{
 const host={id:'lea',localTile:{x:8,y:9},localGoal:{x:42,y:5},transit:null};
 const fake={frame:()=>({externalVisitors:visits,residents:[host]})};
 const visit={id:'visit-tessa-480',inviterId:'lea',status:'WALKING_IN',answer:'ACCEPTED',tile:{x:77,y:39}};
 let visits=[visit];
 assert.deepEqual(planVisitorHostApproach(fake,null,()=>true),{personId:'lea',visitId:visit.id,
  action:{type:'INTERRUPT_LOCAL',reason:'SOCIAL'}});
 visits=[{...visit,answer:'PENDING',status:'INVITED'}];
 assert.equal(planVisitorHostApproach(fake,null,()=>true),null);
 visits=[{...visit,answer:'DECLINED',status:'DECLINED'}];
 assert.equal(planVisitorHostApproach(fake,null,()=>true),null);
});

test('actual past meetings improve rank; rejection lowers it without forging meetings',()=>{
 let visits=[];
 const fake={frame:()=>({simMinute:3480,externalVisitors:visits}),
  npc:()=>({personality:()=>({traits:{initiative:7,quietPreference:2}})})};
 const free=[{id:'jonas',localTile:{x:42,y:38}}];
 const original=rankExternalInvitation(fake,free);
 assert.ok(original&&original.score===48);
 visits=[{contactId:'emil',status:'LEFT',invitedAt:1000,metAt:1040}];
 assert.equal(rankExternalInvitation(fake,free)?.score,original.score+6);
 visits=[{contactId:'emil',status:'DECLINED',invitedAt:1000,metAt:null}];
 assert.equal(rankExternalInvitation(fake,free)?.score,original.score-4);
});

test('V2 invitation is a voluntary scoped mandate followed by a separate authorized action',async()=>{
 const {dispatchExternalInvitation}=await import('./external-visitor-policy.mjs');
 const person={id:'jonas',activity:'WAIT',localTile:{x:42,y:38},localGoal:null};
 let authority={founderIds:['jonas'],mandates:{}},minute=540;const actions=[];
 const world={frame:()=>({simMinute:minute,worldVersion:actions.length,residents:[person],externalVisitors:[]}),founderAuthorityState:()=>authority,npc:()=>({personality:()=>({traits:{initiative:7,quietPreference:2}}),submit:({action})=>actions.push(action)})};
 const choice=rankExternalInvitation(world,[person]);assert.ok(choice);
 assert.equal(dispatchExternalInvitation(world,choice),false);assert.deepEqual(actions,[{type:'FOUNDER_MANDATE_SET',actorId:'jonas',scope:'ADMISSION',expiresAt:600}]);
 authority.mandates.jonas={ADMISSION:600};minute++;
 assert.equal(dispatchExternalInvitation(world,choice),true);assert.equal(actions.at(-1).type,'EXTERNAL_VISIT_INVITE');
 authority={founderIds:['lea'],mandates:{jonas:{ADMISSION:600}}};assert.equal(rankExternalInvitation(world,[person]),null);assert.equal(dispatchExternalInvitation(world,choice),false);assert.equal(actions.length,2);
});
