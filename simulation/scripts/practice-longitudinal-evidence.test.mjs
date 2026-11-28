import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizePracticeTimeline,readPracticeLongitudinalSnapshot} from './practice-longitudinal-evidence.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';
const a=(patch={})=>({id:'nora',studyEventId:null,episodes:[],strategy:null,certainty:null,base:0,personalityAdjustment:0,capAndCooldownAllow:true,...patch});
const s=(minute,actor,receipts=[])=>({minute,version:minute*10,actors:[actor],receipts});
const r={id:'job1',actorId:'nora',minute:10};
const e={sourceEventId:'w:1',minute:10,outcome:'COMPLETED'};
test('longitudinal evidence counts distinct receipts and private episodes, not repeated samples',()=>{
 const samples=[s(10,a({episodes:[e]}),[r]),s(20,a({studyEventId:'w:0',episodes:[e],strategy:'KEEP_OPEN',certainty:'SINGLE_OBSERVATION'}),[r]),s(30,a({episodes:[e],strategy:'CONSIDER_REPEAT_WHEN_ELIGIBLE',certainty:'PROVISIONAL',base:1,personalityAdjustment:0,capAndCooldownAllow:false}),[r])];
 const result=summarizePracticeTimeline(samples),n=result.actors.nora;
 assert.equal(n.completedReceipts,1);assert.equal(n.completedEpisodes,1);assert.equal(n.studyObserved,true);assert.equal(n.provisionalSamples,1);assert.equal(n.personalityDifferenceSamples,1);assert.equal(n.preferenceWithCapAndCooldownSamples,0);assert.equal(n.transitions.length,3);assert.match(result.coverage,/NOT_DECISIONS/);
});
test('bounded recall gaps do not erase already observed experiences; contrary episode yields separate count',()=>{
 const out=summarizePracticeTimeline([s(10,a({episodes:[e]}),[r]),s(20,a()),s(30,a({episodes:[{sourceEventId:'w:2',minute:30,outcome:'FAILED'}]}))]);assert.equal(out.distinctEpisodes,2);assert.equal(out.actors.nora.failedEpisodes,1);assert.equal(out.distinctReceipts,1);
});
test('invalid chronology, changed receipt and changed episode are rejected',()=>{
 assert.throws(()=>summarizePracticeTimeline([]),/EMPTY/);assert.throws(()=>summarizePracticeTimeline([s(10,a()),s(10,a())]),/ORDER/);assert.throws(()=>summarizePracticeTimeline([s(10,a(),[r]),s(20,a(),[{...r,minute:11}])]),/CHANGED/);assert.throws(()=>summarizePracticeTimeline([s(10,a({episodes:[e]})),s(20,a({episodes:[{...e,outcome:'FAILED'}]}))]),/EPISODE_CHANGED/);
});
test('canonical read-only snapshot does not change world and empty history is not failure',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,seed:73,layoutRevision:'P07',memoryRuleVersion:4});
 try{const before=app.world.verify(),snapshot=readPracticeLongitudinalSnapshot(app.world);assert.equal(snapshot.actors.length,6);assert.equal(snapshot.receipts.length,0);assert.ok(snapshot.actors.every(x=>x.base===0&&x.personalityAdjustment===0&&x.episodes.length===0));assert.deepEqual(app.world.verify(),before);}finally{await app.stop();}
});
