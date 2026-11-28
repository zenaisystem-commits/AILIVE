import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {WorldStore} from '../adapters/sqlite.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {projectSubjectiveClaims} from '../dist/core/belief-revision.js';

function pack(){return {schemaVersion:1,capabilities:[{id:'work',version:1}],
 attributes:[{id:'level',min:0,max:100},{id:'effort',min:0,max:100}],
 resources:[{id:'device',contextId:'room',values:{level:10}},
   {id:'device-away',contextId:'away',values:{level:10}}],actorValues:{actor:{effort:0}},
 grants:[{personId:'actor',capabilityId:'work'}],
 actions:[{id:'public.alter',version:1,capabilityId:'work',durationMinutes:0,requiresTarget:true,
  visibility:'PUBLIC',preconditions:[],effects:[{scope:'TARGET',key:'level',op:'add',value:1},
  {scope:'ACTOR',key:'effort',op:'add',value:1}]}]};}
function seed(worldId){return createDomainSeedV3({worldId,
 contexts:[{id:'room',kind:'LOGICAL'},{id:'away',kind:'LOGICAL'}],
 npcs:[{id:'actor',name:'Actor'},{id:'witness',name:'Witness'},{id:'remote',name:'Remote',contextId:'away'}],
 actionPack:pack(),memory:{observePublicActions:true,reportGrants:[
 {senderId:'actor',recipientId:'witness'},{senderId:'witness',recipientId:'actor'}]}});}
const run=(id,targetId='device')=>({idempotencyKey:id,action:{type:'EXECUTE_ACTION',actorId:'actor',actionId:'public.alter',executionId:id,targetId}});
const command=(id,action)=>({idempotencyKey:id,action});
function withCore(worldId,fn){const core=createLivingCore();try{return fn(core.createWorld(seed(worldId)));}finally{core.close();}}
const claim=(view,scope,subjectId,attribute,contextId='room')=>view.claims.find(c=>c.scope===scope&&c.subjectId===subjectId&&c.attribute===attribute&&c.contextId===contextId);

test('A0: production P16 need decisions are opt-in and not silently enabled by launcher',()=>{
 const source=readFileSync(new URL('../sandbox-web/server.mjs',import.meta.url),'utf8');
 const launcher=readFileSync(new URL('../../launcher.mjs',import.meta.url),'utf8');
 assert.match(source,/enableNeedDecisions=false/);
 assert.doesNotMatch(launcher,/enableNeedDecisions\s*:/);
});

test('A2: current P16 world can read the new projection with no simulation or inventory mutations',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const before=app.world.verify();
  const first=app.world.npc('lea').claims();
  const second=app.world.npc('lea').claims();
  assert.equal(first.authority,'READ_ONLY_SUBJECTIVE');
  assert.deepEqual(first,second,'repeated reads cannot invent experience');
  assert.deepEqual(app.world.verify(),before);
 }finally{await app.stop();}
});

// Assertions exercise the actual WorldStore rather than a fake reimplemented event reducer.
test('A2: one verified action yields actor-only, read-only claims with genuine effects',()=>withCore('learning_direct',w=>{
 const actor=w.npc('actor');const receipt=actor.submit(run('first'));
 const before=w.verify();const view=actor.claims();const own=claim(view,'TARGET','device','level');
 assert.equal(view.authority,'READ_ONLY_SUBJECTIVE');assert.equal(view.policyVersion,1);
 assert.equal(own.status,'SUPPORTED');assert.equal(own.alternatives[0].value,11);
 assert.deepEqual(own.alternatives[0].sourceEventIds,[receipt.eventIds[0]]);
 assert.equal(claim(view,'ACTOR','actor','effort').status,'SUPPORTED');
 assert.deepEqual(w.verify(),before,'claim projection must not write to the canonical state');
 assert.equal(w.npc('remote').claims().claims.length,0,'no remote private access');
 assert.equal(w.npc('witness').claims().claims.length,0,'public observation is not a private action effect');
}));

test('A2: false inferred technique is REFUTED by owned direct evidence without editing historical beliefs',()=>withCore('learning_false',w=>{
 const actor=w.npc('actor');actor.submit(run('first'));
 const original=actor.recall()[0].memory;
 actor.submit(command('wrong',{type:'INTERPRET_MEMORY',actorId:'actor',memoryId:original.id,propositionIndex:0,value:99}));
 const history=w.verify(),view=actor.claims();const c=claim(view,'TARGET','device','level');
 assert.equal(actor.beliefs().find(b=>b.subjectId==='device').status,'DISPUTED', 'legacy journal-compatible belief remains untouched');
 assert.equal(c.status,'SUPPORTED');assert.equal(c.alternatives.find(a=>a.value===99).status,'REFUTED');
 assert.equal(c.alternatives.find(a=>a.value===11).status,'SUPPORTED');
 assert.deepEqual(w.verify(),history);
 assert.equal(actor.actionState({targetId:'device'}).resource.values.level,11);
}));

test('A2: conflicting second-hand reports remain DISPUTED, never verified truth',()=>withCore('learning_reports',w=>{
 const actor=w.npc('actor'),witness=w.npc('witness');actor.submit(run('first'));
 const original=actor.recall()[0].memory;
 actor.submit(command('wrong',{type:'INTERPRET_MEMORY',actorId:'actor',memoryId:original.id,propositionIndex:0,value:99}));
 const wrong=actor.recall().find(r=>r.memory.kind==='INFERENCE').memory;
 actor.submit(command('report-wrong',{type:'SHARE_MEMORY',actorId:'actor',memoryId:wrong.id,recipientId:'witness'}));
 let c=claim(witness.claims(),'TARGET','device','level');
 assert.equal(c.status,'HYPOTHESIS');assert.equal(c.alternatives[0].value,99);
 actor.submit(command('report-right',{type:'SHARE_MEMORY',actorId:'actor',memoryId:original.id,recipientId:'witness'}));
 c=claim(witness.claims(),'TARGET','device','level');
 assert.equal(c.status,'DISPUTED');assert.ok(c.alternatives.every(a=>a.status==='DISPUTED'));
 assert.ok(c.alternatives.every(a=>a.knowledgeTypes.join(',')==='REPORTED'));
 assert.equal(w.npc('remote').claims().claims.length,0);
 assert.throws(()=>witness.submit(command('steal',{type:'INTERPRET_MEMORY',actorId:'witness',memoryId:original.id,propositionIndex:0,value:101})),e=>e.code==='MEMORY_DENIED');
 assert.throws(()=>witness.submit(command('relay-loop',{type:'SHARE_MEMORY',actorId:'witness',memoryId:witness.recall().find(r=>r.memory.kind==='REPORT').memory.id,recipientId:'actor'})),e=>e.code==='INVALID_MEMORY');
}));

test('A2: two real observations at different minutes are snapshots, not contradictions',()=>withCore('learning_time',w=>{
 const actor=w.npc('actor');actor.submit(run('first'));const old=claim(actor.claims(),'TARGET','device','level');
 actor.submit(run('second'));const next=claim(actor.claims(),'TARGET','device','level');
 assert.equal(next.status,'SUPPORTED');assert.equal(next.alternatives.length,1);assert.equal(next.alternatives[0].value,12);
 assert.equal(next.claimKey,old.claimKey,'stable proposition identity must not contain asOfEventId');
 assert.deepEqual(next.previousAnchors,[{asOfEventId:old.asOfEventId,status:'STALE'}]);
}));

test('A2: a claim from a different context cannot leak into an otherwise same actor attribute',()=>withCore('learning_context',w=>{
 const actor=w.npc('actor');actor.submit(run('first'));
 actor.submit(command('travel',{type:'ENTER_CONTEXT',actorId:'actor',contextId:'away'}));
 actor.submit(run('second','device-away'));
 const views=actor.claims(),home=claim(views,'ACTOR','actor','effort','room'),away=claim(views,'ACTOR','actor','effort','away');
 assert.ok(home&&away);assert.notEqual(home.claimKey,away.claimKey);
 assert.equal(home.alternatives[0].value,1);assert.equal(away.alternatives[0].value,2);
 assert.equal(away.previousAnchors.length,0);
}));

test('A2: forged evidence ids, mismatched owners and fabricated direct values fail closed',()=>withCore('learning_forgery',w=>{
 const actor=w.npc('actor');actor.submit(run('first'));
 const record=actor.recall()[0].memory;
 const original=w.verify();
 const records=[structuredClone(record)];
 const facts=(rs,proofs)=>projectSubjectiveClaims({ownerId:'actor',worldId:'learning_forgery',simMinute:0,records:rs,proofs});
 assert.throws(()=>facts(records,new Map()),e=>e.code==='CLAIM_EVIDENCE_DENIED');
 assert.throws(()=>projectSubjectiveClaims({ownerId:'witness',worldId:'learning_forgery',simMinute:0,records,proofs:new Map()}),e=>e.code==='CLAIM_EVIDENCE_DENIED');
 assert.throws(()=>projectSubjectiveClaims({ownerId:'actor',worldId:'learning_forgery',simMinute:0,records,proofs:new Map(),policyVersion:99}),e=>e.code==='CLAIM_EVIDENCE_DENIED');
 const injected=[structuredClone(record)];injected[0].sourceEventId='learning_forgery:9999';
 assert.throws(()=>facts(injected,new Map()),e=>e.code==='CLAIM_EVIDENCE_DENIED');
 assert.deepEqual(w.verify(),original);
}));


test('A2: repeated reports do not turn a rumor into a direct observation',()=>withCore('learning_repeats',w=>{
 const actor=w.npc('actor'),witness=w.npc('witness');actor.submit(run('first'));
 const original=actor.recall()[0].memory;
 actor.submit(command('first-report',{type:'SHARE_MEMORY',actorId:'actor',memoryId:original.id,recipientId:'witness'}));
 const first=claim(witness.claims(),'TARGET','device','level');
 actor.submit(command('second-report',{type:'SHARE_MEMORY',actorId:'actor',memoryId:original.id,recipientId:'witness'}));
 const second=claim(witness.claims(),'TARGET','device','level');
 assert.equal(first.status,'HYPOTHESIS');assert.equal(second.status,'HYPOTHESIS');
 assert.equal(second.alternatives.length,1);assert.equal(second.alternatives[0].status,'HYPOTHESIS');
 assert.deepEqual(second.alternatives[0].knowledgeTypes,['REPORTED']);
}));

test('A2: complete but forged canonical-looking proof chains and tampered direct effects are denied',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-learning-proof-')),db=join(dir,'world.sqlite'),worldId='learning_proofs';
 const core=createLivingCore({databaseFile:db});let own;
 try{
  const w=core.createWorld(seed(worldId)),actor=w.npc('actor');actor.submit(run('first'));
  own=actor.recall()[0].memory;assert.equal(actor.claims().claims.length,2);
 }finally{core.close();}
 const store=new WorldStore(db);
 try{
  const proofs=new Map(store.events(worldId).map(e=>[e.eventId,e]));
  const runProject=record=>projectSubjectiveClaims({ownerId:'actor',worldId,simMinute:0,records:[record],proofs});
  assert.equal(runProject(own).claims.length,2);
  const badValue=structuredClone(own);badValue.propositions[0].value=987654;
  assert.throws(()=>runProject(badValue),e=>e.code==='CLAIM_EVIDENCE_DENIED');
  const badContext=structuredClone(own);badContext.contextId='away';
  assert.throws(()=>runProject(badContext),e=>e.code==='CLAIM_EVIDENCE_DENIED');
  const badAnchor=structuredClone(own);badAnchor.propositions[0].asOfEventId=`${worldId}:1`;
  assert.throws(()=>runProject(badAnchor),e=>e.code==='CLAIM_EVIDENCE_DENIED');
  const counterfeit=structuredClone(own);const memory=proofs.get(own.memoryEventId);
  proofs.set(own.memoryEventId,{...memory,worldId:'different-world'});
  assert.throws(()=>runProject(counterfeit),e=>e.code==='CLAIM_EVIDENCE_DENIED');
  proofs.set(own.memoryEventId,memory);
  const wrongPerception=structuredClone(own);wrongPerception.perceptionEventId=own.memoryEventId;
  assert.throws(()=>runProject(wrongPerception),e=>e.code==='CLAIM_EVIDENCE_DENIED');
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});

test('A2: SQLite reopen/replay retains historical memory and projects the same corrected claim',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-learning-replay-')),db=join(dir,'world.sqlite'),worldId='learning_replay';
 let core=createLivingCore({databaseFile:db});let old,claims;
 try{
  const w=core.createWorld(seed(worldId)),actor=w.npc('actor');actor.submit(run('first'));
  const original=actor.recall()[0].memory;
  actor.submit(command('wrong',{type:'INTERPRET_MEMORY',actorId:'actor',memoryId:original.id,propositionIndex:0,value:99}));
  old=w.verify();claims=actor.claims();core.close();
  core=createLivingCore({databaseFile:db});const resumed=core.world(worldId,{domainContractVersion:2});
  assert.deepEqual(resumed.verify(),old);assert.deepEqual(resumed.npc('actor').claims(),claims);
  assert.equal(claim(resumed.npc('actor').claims(),'TARGET','device','level').alternatives.find(a=>a.value===99).status,'REFUTED');
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
