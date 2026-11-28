import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {incidentalLandmarkExperience,INCIDENTAL_DISCOVERY_MARKER} from '../dist/core/house-experience.js';
import {queueExperience} from '../dist/core/domain-memory.js';
import {structuredStudyDiscovery} from '../dist/core/study-capabilities.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {createSandboxServer} from './server.mjs';
const mark='house-workbench';
function fixture(version=3){
 const before=initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',version));
 before.localSpace.positions.nora={contextId:'work',tile:{x:69,y:8},goal:{x:68,y:8,blockedSteps:0}};
 before.people.nora.contextId='work';
 const s=structuredClone(before);s.localSpace.positions.nora={contextId:'work',tile:{x:68,y:8},goal:null};s.simMinute++;
 const e={type:'LocalPositionAdvancedV2',eventId:'ai-living-world-main:2',affectedIds:['nora'],payload:{personId:'nora',outcome:'ARRIVED',tile:{x:68,y:8},enteredContextId:null}};
 return {before,s,e};
}
function read({s,before,e}){return incidentalLandmarkExperience(e,s,before);}
function remembered(f,owner='nora',overrides={}){
 return {ownerId:owner,kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'source',perceptionEventId:'perception',contextId:'work',at:f.s.simMinute,topic:'alltag:erkundung:68:8',entities:['landmark-evidence:v1',`landmark:${mark}`],...overrides};
}
test('real step creates owned structured discovery without a ROAM intent; V2 retains historical behavior',()=>{
 const f=fixture();assert.equal(f.s.cognition,undefined);assert.deepEqual(read(f)?.landmarkIds,[mark]);
 queueExperience(f.s,f.before,f.e);
 const [m]=f.s.memory.pending;assert.equal(m.draft.ownerId,'nora');assert.equal(m.draft.sourceEventId,f.e.eventId);assert.ok(m.draft.entities.includes(INCIDENTAL_DISCOVERY_MARKER));assert.equal(m.draft.knowledgeType,'EXPERIENCED');assert.equal(f.before.memory.pending.length,0);
 assert.deepEqual(structuredStudyDiscovery({...m.draft,perceptionEventId:'proof'},'nora',f.s.simMinute,mark),{x:68,y:8});
 assert.equal(read(fixture(2)),null);
});
test('standing still, failed movement, context entry and unrelated events cannot create incidental evidence',()=>{
 for(const modify of [f=>{f.before.localSpace.positions.nora.tile={x:68,y:8};},f=>{f.e.payload.outcome='WAIT_BLOCKED';},f=>{f.e.payload.enteredContextId='work';},f=>{f.e.type='LocalGoalChosenV2';},f=>{f.e.payload.tile.x=67;}]){const f=fixture();modify(f);assert.equal(read(f),null);}
});
test('walls, closed doors, foreign private areas and physical attention radius prevent discovery',()=>{
 for(const modify of [f=>f.s.localSpace.config.blocked.push({x:67,y:8},{x:67,y:7},{x:68,y:7}),f=>{f.s.localSpace.config.doors.push({id:'test-closed',x:67,y:8,initiallyOpen:false});f.s.localSpace.doors['test-closed']=false;},f=>f.s.localSpace.config.privateRooms.push({personId:'tim',x:66,y:7,w:1,h:1,doorId:'test'}),f=>{f.s.personalities.profiles.find(p=>p.personId==='nora').traits.curiosity=0;}]){const f=fixture();modify(f);assert.equal(read(f),null);}
});
test('only own confirmed recent discovery deduplicates; no foreign or reported memory suppresses it',()=>{
 const f=fixture();f.s.memory.byNpc.nora.records=[remembered(f)];assert.equal(read(f),null);
 for(const m of [remembered(f,'tim'),remembered(f,'nora',{knowledgeType:'REPORTED'}),remembered(f,'nora',{perceptionEventId:null})]){f.s.memory.byNpc.nora.records=[m];assert.deepEqual(read(f)?.landmarkIds,[mark]);}
 f.s.simMinute+=2881;f.s.memory.byNpc.nora.records=[remembered(f,'nora',{at:f.s.simMinute-2881})];assert.deepEqual(read(f)?.landmarkIds,[mark]);
});
test('actual ordinary movement without personal goal pilot yields private discovery and cold replays', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-incidental-'));let app;
 const opts={port:0,databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',memoryRuleVersion:4,autonomyVersion:3,seed:17};
 try{
  assert.throws(()=>makeHouseSeed(17,'everyday',4,3,'P07',3),/INCIDENTAL_PERCEPTION_REQUIRES_MEMORY_V4/);
  app=createSandboxServer(opts);
  const recall=()=>app.world.frame().residents.flatMap(({id})=>app.world.npc(id).recall({query:'erkundung',limit:32,includeUnconfirmed:false}).map(r=>r.memory).filter(m=>m.entities.includes(INCIDENTAL_DISCOVERY_MARKER)));
  let memories=[];for(let i=0;i<180&&!memories.length;i++){app.advance(1);memories=recall();}
  assert.ok(memories.length,'No actual incidental discovery');
  const events=app.world.movementAuditEvents();
  for(const m of memories){const source=events.find(e=>e.seq===Number(m.sourceEventId.split(':').at(-1)));assert.equal(source?.type,'LocalPositionAdvancedV2');assert.equal(source.payload.personId,m.ownerId);assert.ok(['MOVED','ARRIVED'].includes(source.payload.outcome));assert.ok(m.perceptionEventId);assert.equal(m.sensitivity,'PRIVATE');assert.equal(m.outcome,'COMPLETED');assert.ok(!app.world.npc('tim'===m.ownerId?'nora':'tim').recall({query:'erkundung',limit:32}).some(r=>r.memory.id===m.id));}
  assert.ok(!(app.world.cognitionState()?.intentLedger?.recent??[]).some(x=>x.kind==='ROAM'));
  const proof=app.world.verify();await app.stop();app=null;
  assert.throws(()=>createSandboxServer({...opts,autonomyVersion:2}),/AUTONOMY_TRANSITION_REQUIRES_APPROVAL/);
  app=createSandboxServer({...opts,autonomyVersion:undefined});assert.deepEqual(app.world.verify(),proof);assert.deepEqual(recall(),memories);
  console.log(JSON.stringify({minute:app.world.frame().simMinute,memories:memories.map(m=>({owner:m.ownerId,topic:m.topic,source:m.sourceEventId,entities:m.entities}))}));
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
