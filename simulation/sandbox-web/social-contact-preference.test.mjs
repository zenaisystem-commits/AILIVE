import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {projectSocialExperience} from './social-experience-evidence.mjs';
import {planResidentGoalPilot} from './resident-goal-pilot.mjs';
import {projectResidentGoals} from './resident-goals.mjs';
import {prepareBasketResearchSave,isBasketResearchDir,rejectAlphaSaveInLegacyLauncher} from './alpha-home-save.mjs';
import {validBasketResearch} from './alpha-home-profile.mjs';

const actor={id:'ada',hunger:30,bladder:20,hygiene:90,energy:70,social:30};
function plan({at=600,version=100,read=null,eligible=['bea','cy','dan'],actor:own=actor,recentOutcomes=[],pendingIntent=null}={}){
 const view={personId:own.id,simMinute:at,worldVersion:version,pendingIntent,choices:['bea','cy','dan'].map(id=>({id:`SOCIAL:${own.id}:${id}`,personId:own.id,kind:'SOCIAL',sourceId:'resident',partnerId:id,leisureEligible:eligible.includes(id),worldVersion:version}))};
 view.goalProjection=projectResidentGoals({actor:own,opportunities:view,simMinute:at});
 return planResidentGoalPilot({actor:own,opportunities:view,simMinute:at,goalId:'CONNECT',includeLeisure:true,recentOutcomes,readOwnSocialExperience:read});
}
const sample=(episodes=[],extra={})=>({schemaVersion:1,authority:'READ_ONLY_OWN_SOCIAL_EVIDENCE',personId:'ada',worldVersion:100,at:600,saturatedQueries:0,conflictingSources:0,modules:{contacts:true,commitments:false},episodes,...extra});
const row=(minute,extra={})=>({domain:'CONTACT',role:'INITIATOR',partnerId:'cy',outcome:'COMPLETED',minute,sourceEventId:`w:${minute}`,...extra});
const choose=read=>plan({read}).proposal.intent.partnerId;
test('positive own repeated contact changes the existing goal choice by at most one position',()=>{
 assert.equal(choose(null),'bea');assert.equal(choose(()=>sample([row(100)])),'bea');
 const evidence=sample([row(100),row(200)]);const before=structuredClone(evidence);const p=plan({read:()=>evidence});assert.equal(p.proposal.intent.partnerId,'cy');assert.ok(p.proposal.reasonCodes.includes('OWN_REPEATED_COMPLETED_CONTACT'));assert.deepEqual(evidence,before);
 assert.equal(choose(()=>sample([row(100,{partnerId:'dan'}),row(200,{partnerId:'dan'})])),'bea');
 assert.equal(choose(()=>sample([...evidence.episodes,row(300,{partnerId:'bea'}),row(400,{partnerId:'bea'})])),'bea');
});
test('refusals and interrupted meetings are not penalties, other domains and roles do not transfer',()=>{
 for(const rows of [[row(100,{outcome:'DECLINED'}),row(200,{outcome:'DECLINED'})],[row(100,{role:'RECIPIENT'}),row(200,{role:'RECIPIENT'})],[row(100,{outcome:'INTERRUPTED'}),row(200,{outcome:'INTERRUPTED'})],[row(100,{domain:'FOOD_AID',role:'RECIPIENT',outcome:'RECEIVED'}),row(200,{domain:'FOOD_AID',role:'RECIPIENT',outcome:'RECEIVED'})]])assert.equal(choose(()=>sample(rows)),'bea');
 assert.equal(choose(()=>sample([row(100),row(200),row(300,{outcome:'DECLINED'})])),'cy');
});
test('bounded/ambiguous recall and same-minute episodes cannot increase the preference',()=>{
 for(const extra of [{saturatedQueries:1},{conflictingSources:1},{modules:{contacts:false,commitments:false}}])assert.equal(choose(()=>sample([row(100),row(200)],extra)),'bea');
 assert.equal(choose(()=>sample([row(100),row(100,{sourceEventId:'w:101'})])),'bea');
 assert.throws(()=>choose(()=>sample([row(100),row(200)],{personId:'bea'})),/INVALID_SOCIAL_PREFERENCE_SCOPE/);
 assert.throws(()=>choose(()=>sample([row(100),row(200)],{worldVersion:99})),/INVALID_SOCIAL_PREFERENCE_SCOPE/);
 assert.throws(()=>choose(()=>sample([row(100),row(200)],{at:599})),/INVALID_SOCIAL_PREFERENCE_SCOPE/);
});
test('existing needs, contact eligibility, cooldown and pending intention precede private recall',()=>{
 const read=()=>{throw Error('unexpected recall');};
 assert.equal(plan({read,actor:{...actor,hunger:90}}).status,'FOOD_HAS_PRIORITY');
 assert.equal(plan({read,actor:{...actor,bladder:90}}).status,'CARE_HAS_PRIORITY');
 assert.equal(plan({read,pendingIntent:{kind:'REST',stage:'ACTIVE'}}).status,'INTENT_ALREADY_PENDING');
 assert.equal(plan({read,recentOutcomes:[{personId:'ada',kind:'SOCIAL',stage:'CONFIRMED',updatedAt:500}]}).status,'RECENT_LEISURE');
 assert.equal(plan({read,eligible:[]}).status,'NO_LEISURE_OPPORTUNITY');
 assert.equal(plan({read,eligible:['bea']}).proposal.intent.partnerId,'bea');
 assert.equal(plan({read:()=>sample([row(100),row(200)]),eligible:['bea','dan']}).proposal.intent.partnerId,'bea');
});
test('research directories use the canonical mode list, including PERSONALITY and SOCIAL',()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-social-profile-'));try{
 for(const mode of ['PERSONALITY','SOCIAL','LIFE']){assert.ok(validBasketResearch(73,mode));const db=prepareBasketResearchSave(root,73,mode).db;assert.ok(isBasketResearchDir(dirname(db)));assert.throws(()=>rejectAlphaSaveInLegacyLauncher(db),/ALPHA_SAVE_REQUIRES/);}
 assert.notEqual(prepareBasketResearchSave(root,73,'PERSONALITY').db,prepareBasketResearchSave(root,73,'SOCIAL').db);assert.equal(isBasketResearchDir('/a/basket-research-v1-73-unknown'),false);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('two real completed meetings inform own goal selection, remain private and survive cold reopen',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-social-contact-pref-')),db=join(dir,'w.sqlite');let core;
 try{
  core=createLivingCore({databaseFile:db});const seed=createDomainSeedV3({worldId:'rel_contact_pref',contexts:[{id:'room',kind:'LOGICAL'}],memory:true,npcs:[{id:'ada',name:'Ada'},{id:'bea',name:'Bea'},{id:'cy',name:'Cy'}],socialContacts:{schemaVersion:1,ruleVersion:2,enabled:true,autoRespond:false,intervalMinutes:1440,durationMinutes:30,responseWindowMinutes:10,cooldownMinutes:30,needThreshold:0,minInviteScore:200,minAcceptScore:-100,maxRecords:64,relationship:{schemaVersion:1,familiarityDecayDays:14,inclinationDecayDays:7,expectationDecayDays:10}}});
  let w=core.createWorld(seed);let step=0;const advance=minutes=>w.advance({idempotencyKey:`tick-${++step}`,minutes,expectedVersion:w.snapshot().worldVersion});
  const meet=id=>{w.npc('ada').submit({idempotencyKey:`ask-${id}`,action:{type:'INVITE_CONTACT',actorId:'ada',recipientId:'cy',contactId:id}});w.npc('cy').submit({idempotencyKey:`reply-${id}`,action:{type:'RESPOND_CONTACT',actorId:'cy',contactId:id,response:'ACCEPTED'}});advance(30);advance(100);};
  const read=id=>{const f=w.snapshot();return projectSocialExperience({npc:w.npc(id),personId:id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion});};
  const decision=pilot=>{const f=w.snapshot();return plan({at:f.simMinute,version:f.worldVersion,read:pilot?()=>read('ada'):null});};
  meet('first');assert.equal(decision(true).proposal.intent.partnerId,'bea');meet('second');
  const own=read('ada');assert.equal(own.episodes.filter(e=>e.outcome==='COMPLETED').length,2);assert.ok(own.episodes.every(e=>e.role==='INITIATOR'));assert.equal(read('bea').episodes.length,0);assert.ok(read('cy').episodes.every(e=>e.role==='RECIPIENT'));
  const before=w.verify(),baseline=decision(false),preferred=decision(true);assert.equal(baseline.proposal.intent.partnerId,'bea');assert.equal(preferred.proposal.intent.partnerId,'cy');assert.deepEqual(w.verify(),before);
  core.close();core=createLivingCore({databaseFile:db});w=core.world(seed.worldId,{domainContractVersion:2});assert.deepEqual(read('ada'),own);assert.deepEqual(decision(true),preferred);assert.deepEqual(w.verify(),before);
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
});
