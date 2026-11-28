import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {WorldStore} from '../adapters/sqlite.mjs';
import {applyDomainEvent} from '../dist/core/domain-v2.js';
import {replay} from '../dist/core/runtime.js';

const relationship={schemaVersion:1,familiarityDecayDays:14,inclinationDecayDays:7,expectationDecayDays:10};
const config=(extra={})=>({schemaVersion:1,ruleVersion:2,enabled:true,autoRespond:false,
  intervalMinutes:1440,durationMinutes:30,responseWindowMinutes:10,cooldownMinutes:30,
  needThreshold:0,minInviteScore:200,minAcceptScore:-100,maxRecords:64,
  relationship,...extra});
function seed(worldId,opts={}){return createDomainSeedV3({worldId,contexts:[{id:'room',kind:'LOGICAL'}],memory:true,
  npcs:[{id:'ada',name:'Ada',traits:{initiative:8,disclosure:8,quietPreference:1},interests:['books']},
    {id:'bea',name:'Bea',traits:{initiative:2,disclosure:4,quietPreference:7},interests:['music']},
    {id:'cy',name:'Cy',traits:{initiative:3,disclosure:3,quietPreference:5}}],
  socialContacts:config(opts.socialContacts??{})});}
const advance=(w,minutes,key)=>w.advance({idempotencyKey:key,minutes,expectedVersion:w.snapshot().worldVersion});
function meeting(w,id,response='ACCEPTED',from='ada',to='bea'){
  w.npc(from).submit({idempotencyKey:`ask-${id}`,action:{type:'INVITE_CONTACT',actorId:from,recipientId:to,contactId:id}});
  w.npc(to).submit({idempotencyKey:`reply-${id}`,action:{type:'RESPOND_CONTACT',actorId:to,contactId:id,response}});
  if(response==='ACCEPTED')advance(w,30,`finish-${id}`);
}

test('V2: shared meeting creates two unequal owner-directed relationships, never a friendship label',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed('rel_meeting'));
  assert.equal(w.npc('ada').relationshipTo('bea'),null);
  meeting(w,'meet');const a=w.npc('ada').relationshipTo('bea'),b=w.npc('bea').relationshipTo('ada');
  assert.equal(a.familiarity,6);assert.equal(b.familiarity,6);
  assert.equal(a.inclination,5);assert.equal(b.inclination,4);
  assert.equal(a.expectation,5);assert.equal(b.expectation,3);
  assert.equal(a.encounters,1);assert.equal(b.encounters,1);
  assert.equal(a.sourceEventId,w.npc('ada').contactHistory()[0].terminalEventId);
  assert.equal(Object.hasOwn(a,'friendship'),false);
  assert.deepEqual(w.npc('cy').relationships(),[]);
  assert.equal(w.npc('cy').relationshipTo('ada'),null);
  assert.equal(JSON.stringify(w.snapshot()).includes('lastPositiveAt'),false);
  assert.equal(JSON.stringify(w.events()).includes('lastPositiveAt'),false);
  assert.ok(w.verify().events>0);
 }finally{core.close();}
});

test('V2: rejected invitation is asymmetric; recipient does not inherit inviter disappointment',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed('rel_refusal'));meeting(w,'no','DECLINED');
  assert.equal(w.npc('ada').relationshipTo('bea').inclination,-7);
  assert.equal(w.npc('ada').relationshipTo('bea').expectation,-12);
  assert.equal(w.npc('bea').relationshipTo('ada'),null);
  assert.ok(w.npc('ada').evaluateContact('bea').components.relationship<0);
  assert.equal(w.npc('bea').evaluateContact('ada').components.relationship,0);
  assert.equal(w.npc('ada').evaluateContact('bea').components.history,0);
  assert.ok(w.verify().events>0);
 }finally{core.close();}
});

test('V2: time decay is derived, gradual, read-only, and never manufactures new events',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed('rel_decay'));meeting(w,'meet');
  const first=w.npc('ada').relationshipTo('bea'),before=w.verify().events;
  for(let i=0;i<7;i++)advance(w,4320,`travel-${i}`); // 21 model days
  const later=w.npc('ada').relationshipTo('bea');
  assert.equal(later.familiarity,5);assert.equal(later.inclination,2);assert.equal(later.expectation,3);
  assert.equal(later.encounters,1);assert.equal(later.lastPositiveAt,first.lastPositiveAt);
  assert.equal(later.updatedAt,first.updatedAt); // projection does not secretly mutate canonical state
  assert.deepEqual(w.npc('ada').relationshipTo('bea'),later);
  assert.equal(w.npc('ada').contactHistory().length,1);
  assert.ok(w.verify().events>before);
 }finally{core.close();}
});

test('V2: fresh completed contact refreshes decayed baseline, not historical undiminished values',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed('rel_refresh'));meeting(w,'first');
  for(let i=0;i<5;i++)advance(w,4320,`gap-${i}`); // 15 model days
  const before=w.npc('ada').relationshipTo('bea');
  meeting(w,'second');const after=w.npc('ada').relationshipTo('bea');
  assert.equal(after.familiarity,before.familiarity+6);
  assert.equal(after.inclination,before.inclination+5);
  assert.equal(after.encounters,2);
  assert.equal(after.updatedAt,w.snapshot().simMinute);
  w.verify();
 }finally{core.close();}
});

test('V2: differing first-hand outcomes produce different private relationship contributions',()=>{
 function run(response){const core=createLivingCore();try{
  const w=core.createWorld(seed(`rel_causal_${response}`,{socialContacts:{minInviteScore:72}}));
  meeting(w,'initial',response);
  // Deliberately compare personal relationship contribution, not mutable social needs.
  const ev=w.npc('ada').evaluateContact('bea');
  return {base:ev.components.base,relationship:ev.components.relationship,
    trace:ev.relationship?.sourceEventId,score:ev.score,events:w.verify().events};
 }finally{core.close();}}
 const yes=run('ACCEPTED'),no=run('DECLINED');
 assert.equal(yes.base,no.base);
 assert.ok(yes.relationship>0&&no.relationship<0);
 assert.ok(yes.score>no.score);
 assert.match(yes.trace,/rel_causal_ACCEPTED/);
});

test('V2: restart and full replay reproduce both private directed histories',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alw-rel-'));const db=path.join(dir,'w.sqlite');
 try{
  const first=createLivingCore({databaseFile:db});let before;
  try{const w=first.createWorld(seed('rel_restart'));meeting(w,'first');
   before={ada:w.npc('ada').relationshipTo('bea'),bea:w.npc('bea').relationshipTo('ada'),events:w.verify().events};}
  finally{first.close();}
  const second=createLivingCore({databaseFile:db});try{
   const w=second.world('rel_restart',{domainContractVersion:2});
   assert.deepEqual(w.npc('ada').relationshipTo('bea'),before.ada);
   assert.deepEqual(w.npc('bea').relationshipTo('ada'),before.bea);
   assert.equal(w.verify().events,before.events);
   const st=new WorldStore(db);try{
    const events=st.events('rel_restart');
    const forged=structuredClone(events.find(e=>e.type==='ContactCompletedV2'));
    assert.ok(forged);forged.payload.id='fabricated';
    assert.throws(()=>applyDomainEvent(replay(events.slice(0,events.findIndex(e=>e.eventId===forged.eventId))),forged),
      e=>e.code==='INVALID_EVENT');
   }finally{st.close();}
  }finally{second.close();}
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('V1 remains byte-structure compatible and relationship port is opt-in',()=>{
 const core=createLivingCore();try{
  const old=seed('rel_v1',{socialContacts:{}});old.socialContacts={...config(),ruleVersion:1};delete old.socialContacts.relationship;
  const w=core.createWorld(old);meeting(w,'meet');
  assert.equal(w.npc('ada').evaluateContact('bea').components.history,12);
  assert.equal(Object.hasOwn(w.npc('ada').evaluateContact('bea').components,'relationship'),false);
  assert.throws(()=>w.npc('ada').relationshipTo('bea'),e=>e.code==='FEATURE_NOT_ENABLED');
  w.verify();
 }finally{core.close();}
});

test('V2 configuration strictly rejects malformed decay or unknown fields',()=>{
 const core=createLivingCore();try{
  for(const malformed of [{familiarityDecayDays:0},{inclinationDecayDays:400},{unknown:1}]){
   assert.throws(()=>core.createWorld(seed(`rel_invalid_${Object.keys(malformed)[0]}`,{
     socialContacts:{relationship:{...relationship,...malformed}}})),e=>e.code==='INVALID_CONTACT_CONFIG');
  }
 }finally{core.close();}
});


test('V2: bounded episodic memory does not erase already evidenced directed relationship',()=>{
 const core=createLivingCore();try{
  const src=seed('rel_memory_bounded');src.memory.episodeLimit=4;
  const w=core.createWorld(src);
  for(let i=0;i<6;i++){meeting(w,`meeting_${i}`);if(i<5)advance(w,30,`cooldown_${i}`);}
  const edge=w.npc('ada').relationshipTo('bea');
  assert.equal(edge.encounters,6);assert.equal(edge.familiarity,36);
  assert.ok(w.npc('ada').recall({limit:20}).length<=4);
  assert.ok(w.npc('ada').contactHistory().length===6);
  assert.equal(w.npc('ada').evaluateContact('bea').relationship.encounters,6);
  assert.ok(w.verify().events>0);
 }finally{core.close();}
});

test('V2: deterministic 30-model-day no-contact comparison preserves directional differences and decays',()=>{
 function scenario(response){const core=createLivingCore();try{
  const w=core.createWorld(seed(`rel_month_${response}`));meeting(w,'first',response);
  const earlier=w.npc('ada').relationshipTo('bea');
  for(let day=0;day<10;day++)advance(w,4320,`month_${day}`);
  return {early:[earlier.familiarity,earlier.inclination,earlier.expectation],
    later:w.npc('ada').relationshipTo('bea'),
    recipient:w.npc('bea').relationshipTo('ada'),
    contacts:w.npc('ada').contactHistory().length,verifiable:w.verify().events};
 }finally{core.close();}}
 const success=scenario('ACCEPTED'),refused=scenario('DECLINED');
 assert.ok(success.later.familiarity>refused.later.familiarity);
 assert.ok(success.later.inclination>refused.later.inclination);
 assert.deepEqual(success,scenario('ACCEPTED'));
 assert.deepEqual(refused,scenario('DECLINED'));
 assert.equal(success.contacts,1);assert.equal(refused.contacts,1);
 assert.equal(refused.recipient,null);
 assert.ok(success.later.inclination<success.early[1]);
});

test('V2: a verified past contact changes a later autonomous invitation, not just a reported score',()=>{
 function scenario(response){const core=createLivingCore();try{
  const w=core.createWorld(seed(`rel_autonomous_${response}`,{socialContacts:{
    autoRespond:false,needThreshold:100,minInviteScore:70,intervalMinutes:1440,cooldownMinutes:30}}));
  meeting(w,'initial',response);
  advance(w,1444-w.snapshot().simMinute,'later');
  return {history:w.npc('ada').contactHistory().map(r=>[r.id,r.status,r.initiatorId,r.recipientId]),
    relationship:w.npc('ada').relationshipTo('bea'),verified:w.verify().events};
 }finally{core.close();}}
 const positive=scenario('ACCEPTED'),negative=scenario('DECLINED');
 assert.ok(positive.history.some(([id, ,initiator,recipient])=>id.startsWith('autocontact_')&&initiator==='ada'&&recipient==='bea'),
   'Positive experience should lead Ada to initiate again');
 assert.equal(negative.history.filter(([id,,initiator,recipient])=>id.startsWith('autocontact_')&&initiator==='ada'&&recipient==='bea').length,0,
   'Ada should not re-invite Bea after rejection; other contacts may still arise');
});
