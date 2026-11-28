import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {WorldStore,digest} from '../adapters/sqlite.mjs';
import {replay} from '../dist/core/runtime.js';
const pack=(duration=0)=>({schemaVersion:1,capabilities:[{id:'work',version:1}],
  attributes:[{id:'level',min:0,max:100},{id:'effort',min:0,max:100}],
  resources:[{id:'device',contextId:'room',values:{level:10}}],actorValues:{actor:{effort:0}},grants:[{personId:'actor',capabilityId:'work'}],
  actions:['public.alter','private.alter'].map((id,i)=>({id,version:1,capabilityId:'work',durationMinutes:duration,requiresTarget:true,visibility:i?'PRIVATE':'PUBLIC',
    preconditions:[],effects:[{scope:'TARGET',key:'level',op:'add',value:1},{scope:'ACTOR',key:'effort',op:'add',value:1}]}))});
function seed(worldId,options={}){return createDomainSeedV3({worldId,contexts:[{id:'room',kind:'LOGICAL'},{id:'away',kind:'LOGICAL'}],
  npcs:[{id:'actor',name:'Actor'},{id:'witness',name:'Witness'},{id:'remote',name:'Remote',contextId:'away'}],
  actionPack:pack(),memory:{observePublicActions:true,...options}});}
const execute=(id,actionId='public.alter')=>({idempotencyKey:id,action:{type:'EXECUTE_ACTION',actorId:'actor',actionId,executionId:id,targetId:'device'}});
const command=(id,action)=>({idempotencyKey:id,action});

test('ALW-008: owner/perception/private-memory event chain is atomic; public observers never read private effects',()=>{
  const core=createLivingCore();try{
    const w=core.createWorld(seed('memory_ownership')),actor=w.npc('actor');
    assert.deepEqual(actor.recall(),[]);
    const receipt=actor.submit(execute('public'));
    const own=actor.recall()[0].memory,seen=w.npc('witness').recall()[0].memory;
    assert.equal(own.knowledgeType,'EXPERIENCED');assert.equal(own.status,'CONFIRMED');assert.equal(own.outcome,'COMPLETED');
    assert.equal(own.sourceEventId,receipt.eventIds[0]);assert.ok(receipt.eventIds.includes(own.perceptionEventId));assert.ok(receipt.eventIds.includes(own.memoryEventId));
    assert.equal(own.propositions.find(p=>p.scope==='TARGET').value,11);assert.equal(own.propositions.find(p=>p.scope==='ACTOR').value,1);
    assert.equal(seen.knowledgeType,'OBSERVED');assert.equal(seen.sourceEventId,own.sourceEventId);assert.deepEqual(seen.propositions,[]);assert.equal(seen.appraisalBasis,null);
    assert.deepEqual(w.npc('remote').recall(),[],'World public feed is not the remote NPC\'s own knowledge');
    assert.ok(w.events().items.length>0);assert.ok(!/memoryEventId|propositions|evidenceIds|beliefs|confidence/.test(JSON.stringify(w.snapshot())));
    actor.submit(execute('private','private.alter'));assert.equal(w.npc('witness').recall().length,1);
    const hash=w.verify().stateHash;own.propositions[0].value=999;
    assert.equal(w.verify().stateHash,hash);assert.throws(()=>actor.recall({ownerId:'witness'}),e=>e.code==='INVALID_MEMORY');
    assert.equal(actor.submit(execute('public')).duplicate,true);assert.equal(w.verify().stateHash,hash);
  }finally{core.close();}
});

test('ALW-008: a start is not completion; completed memory uses actual scheduled time and no new episodes arise from absence',()=>{
  const core=createLivingCore();try{
    const s=seed('memory_timed');s.actionPack=pack(45);const w=core.createWorld(s),actor=w.npc('actor');
    actor.submit(execute('timed'));assert.ok(actor.recall().every(r=>r.memory.outcome==='RUNNING'));
    w.advance({idempotencyKey:'finish',minutes:45,expectedVersion:w.snapshot().worldVersion});
    const completed=actor.recall().find(r=>r.memory.outcome==='COMPLETED').memory;
    assert.equal(completed.at,45);assert.equal(completed.propositions.find(p=>p.scope==='TARGET').value,11);
    const records=actor.recall({limit:32}).map(r=>r.memory);
    w.advance({idempotencyKey:'absence',minutes:4320,expectedVersion:w.snapshot().worldVersion});
    assert.deepEqual(actor.recall({limit:32}).map(r=>r.memory).sort((a,b)=>a.id.localeCompare(b.id)),records.sort((a,b)=>a.id.localeCompare(b.id)));
    w.verify();
  }finally{core.close();}
});

test('ALW-009: owned inferences, consenting reports and conflicting alternatives never become canonical world facts',()=>{
  const core=createLivingCore();try{
    const s=seed('memory_beliefs',{reportGrants:[{senderId:'actor',recipientId:'witness'},{senderId:'witness',recipientId:'actor'}]});
    const w=core.createWorld(s),actor=w.npc('actor'),witness=w.npc('witness');actor.submit(execute('actual'));
    const original=actor.recall()[0].memory;
    actor.submit(command('infer',{type:'INTERPRET_MEMORY',actorId:'actor',memoryId:original.id,propositionIndex:0,value:99}));
    const inferred=actor.recall().find(r=>r.memory.kind==='INFERENCE').memory;
    assert.equal(inferred.status,'DISPUTED');assert.equal(inferred.confidence,40);assert.equal(actor.beliefs().find(b=>b.subjectId==='device'&&b.attribute==='level').status,'DISPUTED');
    assert.equal(actor.actionState({targetId:'device'}).resource.values.level,11);
    actor.submit(command('report-hypothesis',{type:'SHARE_MEMORY',actorId:'actor',memoryId:inferred.id,recipientId:'witness'}));
    const report=witness.recall().find(r=>r.memory.kind==='REPORT').memory;
    assert.equal(report.knowledgeType,'REPORTED');assert.equal(report.originKnowledgeType,'INFERRED');assert.equal(report.confidence,40);assert.notEqual(report.status,'CONFIRMED');
    actor.submit(command('report-direct',{type:'SHARE_MEMORY',actorId:'actor',memoryId:original.id,recipientId:'witness'}));
    assert.equal(witness.beliefs()[0].status,'DISPUTED');assert.ok(witness.recall().filter(r=>r.memory.kind==='REPORT').every(r=>r.memory.status==='DISPUTED'));
    assert.ok(witness.recall({includeUnconfirmed:false}).every(r=>r.memory.knowledgeType==='OBSERVED'));
    assert.ok(witness.recall().filter(r=>r.memory.kind==='REPORT').every(r=>r.memory.propositions.every(p=>p.scope==='TARGET')),'Private actor ledger is not relayed');
    actor.submit(command('private-inference',{type:'INTERPRET_MEMORY',actorId:'actor',memoryId:original.id,propositionIndex:1,value:87}));
    const privateInference=actor.recall({limit:32}).find(r=>r.memory.kind==='INFERENCE'&&r.memory.propositions[0].scope==='ACTOR').memory;
    actor.submit(command('redacted-report',{type:'SHARE_MEMORY',actorId:'actor',memoryId:privateInference.id,recipientId:'witness'}));
    const redacted=witness.recall({limit:32}).find(r=>r.memory.derivedFrom.includes(privateInference.id)).memory;
    assert.deepEqual(redacted.propositions,[]);assert.ok(!/effort|87/.test(redacted.summary));assert.equal(redacted.appraisalBasis,null);
    assert.throws(()=>witness.submit(command('steal',{type:'INTERPRET_MEMORY',actorId:'witness',memoryId:original.id,propositionIndex:0,value:4})),e=>e.code==='MEMORY_DENIED');
    assert.throws(()=>witness.submit(command('cycle',{type:'SHARE_MEMORY',actorId:'witness',memoryId:report.id,recipientId:'actor'})),e=>e.code==='INVALID_MEMORY');
    w.npc('remote').submit(command('arrive',{type:'ENTER_CONTEXT',actorId:'remote',contextId:'room'}));
    assert.throws(()=>actor.submit(command('no-consent',{type:'SHARE_MEMORY',actorId:'actor',memoryId:original.id,recipientId:'remote'})),e=>e.code==='POLICY_DENIED');
    assert.deepEqual(w.npc('remote').recall({actionId:'public.alter'}),[]);w.verify();
  }finally{core.close();}
});

test('ALW-009: consolidation retains source IDs and searchable entities; limits bound episodes, summaries and belief keys',()=>{
  const core=createLivingCore();try{
    const w=core.createWorld(seed('memory_budget',{observePublicActions:false,episodeLimit:4,summaryLimit:2,beliefLimit:3})),actor=w.npc('actor');
    let sequence=0;
    for(let group=0;group<3;group++){
      const sourceIds=[];for(let i=0;i<3;i++)sourceIds.push(actor.submit(execute(`e${sequence++}`)).eventIds[0]);
      actor.consolidate({idempotencyKey:`consolidate${group}`});
      const summary=actor.recall({query:'device',subjectId:'device',limit:32}).find(r=>r.memory.kind==='SUMMARY'&&r.memory.evidenceIds.includes(sourceIds[0])).memory;
      assert.equal(summary.knowledgeType,'INFERRED');assert.equal(summary.status,'UNCONFIRMED');assert.deepEqual(summary.evidenceIds,sourceIds);
      assert.equal(summary.derivedFrom.length,3);assert.equal(summary.propositions.length,0);
      assert.ok(actor.recall({limit:32}).filter(r=>r.memory.kind==='SUMMARY').length<=2);
    }
    for(let i=0;i<8;i++)actor.submit(execute(`e${sequence++}`));
    const results=actor.recall({limit:32});assert.equal(results.filter(r=>r.memory.kind!=='SUMMARY').length,4);assert.equal(results.filter(r=>r.memory.kind==='SUMMARY').length,2);
    assert.equal(actor.beliefs().length,3);assert.ok(actor.beliefs().every(b=>b.status==='SUPPORTED'),'Changing values at different source events are not contradictions');
    assert.equal(actor.recall({query:'device level'}).length,6);assert.deepEqual(w.npc('witness').recall(),[]);w.verify();
  }finally{core.close();}
});

test('ALW-008/009: memory survives SQLite reopen, snapshot/import and deterministic continuation',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alw-domain-memory-')),file=path.join(dir,'memory.sqlite');let core=createLivingCore({databaseFile:file});
  const s=seed('memory_persistence');
  try{
    let w=core.createWorld(s);w.npc('actor').submit(execute('a'));const first=w.verify(),records=w.npc('actor').recall();core.close();
    core=createLivingCore({databaseFile:file});w=core.world(s.worldId,{domainContractVersion:2});assert.deepEqual(w.npc('actor').recall(),records);assert.deepEqual(w.verify(),first);core.close();
    const a=new WorldStore(file),b=new WorldStore();try{
      a.snapshot(s.worldId);b.importWorld(a.exportWorld(s.worldId));assert.equal(digest(a.reconstruct(s.worldId,{useSnapshot:true})),first.stateHash);
      assert.equal(digest(a.reconstructAtVersion(s.worldId,first.version)),first.stateHash);
      for(const x of [a,b])x.submit(s.worldId,'npc',execute('b'));
      assert.deepEqual(a.verify(s.worldId),b.verify(s.worldId));assert.deepEqual(a.recallFor(s.worldId,'actor'),b.recallFor(s.worldId,'actor'));
    }finally{b.close();a.close();}
  }finally{core.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('ALW-008: source, perception and memory roll back together; omitted, reordered or fabricated records fail replay',()=>{
  const s=seed('memory_atomic'),store=new WorldStore();try{
    store.bootstrapWorld(s);const before=store.verify(s.worldId);
    for(const injectFailure of ['after_event_insert','after_memory_insert','before_commit']){
      assert.throws(()=>store.submit(s.worldId,'npc',execute('atomic'),{injectFailure}));assert.deepEqual(store.verify(s.worldId),before);
    }
    const result=store.submit(s.worldId,'npc',execute('atomic')),events=store.events(s.worldId),sourceIndex=events.findIndex(e=>e.type==='ActionCompletedV2');
    assert.throws(()=>replay(events.slice(0,sourceIndex+1)),e=>e.code==='UNPAIRED_MEMORY');
    const forged=structuredClone(events),memory=forged.find(e=>e.type==='PrivateMemoryAddedV2');memory.payload.memory.ownerId='remote';
    assert.throws(()=>replay(forged),e=>e.code==='INVALID_MEMORY');
    assert.throws(()=>store.reconstructAtVersion(s.worldId,Number(result.eventIds[0].split(':').at(-1))),e=>e.code==='INVALID_COMMIT_BOUNDARY');
    const reordered=structuredClone(events);[reordered[sourceIndex+1],reordered[sourceIndex+2]]=[reordered[sourceIndex+2],reordered[sourceIndex+1]];
    assert.throws(()=>replay(reordered));assert.equal(store.submit(s.worldId,'npc',execute('atomic')).duplicate,true);store.verify(s.worldId);
  }finally{store.close();}
});

test('ALW-008/009: memory is explicit, versions/limits are validated, and disabled worlds are not backfilled',()=>{
  for(const option of [{schemaVersion:2},{ruleVersion:5},{episodeLimit:0},{summaryLimit:0},{beliefLimit:999},
    {reportGrants:[{senderId:'actor',recipientId:'ghost'}]},{unexpected:true}])assert.throws(()=>seed('invalid_memory',option),e=>e.code==='INVALID_MEMORY');
  const s=seed('memory_disabled');delete s.memory;
  const core=createLivingCore();try{
    const w=core.createWorld(s);w.npc('actor').submit(execute('no-memory'));assert.deepEqual(w.npc('actor').recall(),[]);
    const changed={...structuredClone(s),memory:seed('template').memory};assert.throws(()=>core.createWorld(changed),e=>e.code==='BOOTSTRAP_CONFLICT');
    assert.deepEqual(w.npc('actor').recall(),[]);w.verify();
  }finally{core.close();}
});

test('Recall ranking keeps score, tie order, filters and detached top-k records',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed('recall_topk',{episodeLimit:32})),actor=w.npc('actor');
  for(let i=0;i<12;i++)actor.submit(execute(`rank-${i}`,i%2?'private.alter':'public.alter'));
  for(const options of [{},{query:''},{query:'!!!'},{query:'device level'},{query:'Öl DEVICE'},{actionId:'public.alter'},{subjectId:'device'},{knowledgeType:'EXPERIENCED',includeUnconfirmed:false}]){
   const all=actor.recall({...options,limit:32});
   const first=actor.recall({...options,limit:3});
   assert.deepEqual(first,all.slice(0,3));
   assert.ok(all.every((r,i)=>i===0||all[i-1].score>=r.score));
   if(first.length){first[0].memory.entities.push('invalid');first[0].memory.propositions[0].value=-100;assert.deepEqual(actor.recall({...options,limit:3}),all.slice(0,3));}
  }
  assert.deepEqual(actor.recall({query:'!!!',limit:32}),actor.recall({limit:32}));
  assert.ok(w.verify().ok!==false);
 }finally{core.close();}
});
