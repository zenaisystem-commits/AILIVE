import test from 'node:test';
import assert from 'node:assert/strict';
import {rankWorkCandidatesByExperience,completedPracticeCount,WORK_EXPERIENCE_POLICY_V1} from './work-experience-policy.mjs';
const candidate=(name,steps)=>({actor:{id:name},route:{steps}});
const receipt=(name,recipeId='assembly:candle-set',minute=140,id=`workshop:craft-${name}-1`)=>({
  source:'workshop',actorId:name,recipeId,phase:'COMPLETED',minute,id
});
const choices=[candidate('nora',7),candidate('mia',9)];
const rank=(receipts,options={})=>rankWorkCandidatesByExperience({
  candidates:choices,receipts,source:'workshop',recipeId:'assembly:candle-set',
  simMinute:150,enabled:true,...options
}).map(row=>row.actor.id);

test('A/B: only completed exact-recipe practice can change assignment within the bounded route budget',()=>{
 assert.deepEqual(rank([]),['nora','mia']);
 assert.deepEqual(rank([receipt('mia')]),['mia','nora']);
 assert.deepEqual(rank([receipt('mia')],{enabled:false}),['nora','mia'],'ablation removes the learned preference');
 assert.deepEqual(rank([receipt('nora')]),['nora','mia'],'one person never inherits another person\'s practice');
 assert.deepEqual(rank([receipt('mia','assembly:other')]),['nora','mia']);
 assert.deepEqual(rank([{...receipt('mia'),phase:'ACTIVE'}]),['nora','mia']);
 assert.deepEqual(rank([{...receipt('mia'),source:'garden'}]),['nora','mia']);
 assert.deepEqual(choices,[candidate('nora',7),candidate('mia',9)],'comparison never mutates offered routes');
});

test('replay, duplicate evidence, expired, future and far-away routes remain bounded',()=>{
 const a=receipt('mia'),b={...receipt('mia'),id:'workshop:craft-mia-2'};
 assert.deepEqual(rank([a,b]),rank([b,a]),'receipt order does not affect choices');
 assert.deepEqual(rank([a,a,a]),rank([a]),'same receipt cannot be amplified');
 assert.deepEqual(rank([receipt('mia','assembly:candle-set',0)],{simMinute:WORK_EXPERIENCE_POLICY_V1.maxAgeMinutes+1}),['nora','mia']);
 assert.deepEqual(rank([receipt('mia','assembly:candle-set',151)]),['nora','mia']);
 const distant=[candidate('nora',2),candidate('mia',30)];
 assert.deepEqual(rank([a,b],{candidates:distant}),['nora','mia'],'experience does not override severe travel cost');
});

test('unsupported or cross-actor candidate contexts fail closed',()=>{
 for(const bad of [{candidates:[candidate('nora',1),candidate('nora',2)]},
   {candidates:[{actor:{id:'mia'},route:{steps:-1}}]}, {enabled:'yes'},
   {simMinute:-1}, {source:null}, {receipts:null}]){
  assert.throws(()=>rankWorkCandidatesByExperience({candidates:choices,receipts:[],source:'workshop',
    recipeId:'assembly:candle-set',simMinute:150,...bad}),/INVALID_WORK_EXPERIENCE_CONTEXT/);
 }
});

test('recurring paid commissions use the same bounded completion rule, not accepted jobs or rumors',()=>{
 const receipt={id:'commission-31',source:'livelihood',recipeId:'livelihood:commission',
  phase:'COMPLETED',actorId:'mia',minute:140};
 const count=(receipts,actorId='mia')=>completedPracticeCount({receipts,source:'livelihood',
  recipeId:'livelihood:commission',actorId,simMinute:150});
 assert.equal(count([receipt]),1);
 assert.equal(count([receipt,receipt]),1);
 assert.equal(count([receipt],'nora'),0);
 assert.equal(count([{...receipt,phase:'ACTIVE'}]),0);
 assert.equal(count([{...receipt,source:'workshop'}]),0);
 assert.equal(count([{...receipt,recipeId:'assembly:candle-set'}]),0);
 assert.equal(count([{...receipt,minute:151}]),0);
 assert.equal(count([{...receipt,minute:0}]),1);
});

test('recipe evidence identifies bounded voluntary and regular completions, without counting observation or interruption',async()=>{
 const {projectRecipeExperience}=await import('./work-experience-policy.mjs');
 const voluntary={...receipt('mia','assembly:candle-set',145,'practice-1'),purpose:'PRACTICE',studyEventId:'event-1'};
 const regular=receipt('mia','assembly:candle-set',144,'regular-1');
 const old=receipt('mia','assembly:candle-set',143,'regular-2');
 const project=receipts=>projectRecipeExperience({receipts,source:'workshop',recipeId:'assembly:candle-set',actorId:'mia',simMinute:150});
 const expected={completed:2,voluntaryCompleted:1,evidence:[{receiptId:'practice-1',minute:145,kind:'VOLUNTARY',studyEventId:'event-1'},{receiptId:'regular-1',minute:144,kind:'REGULAR'}]};
 assert.deepEqual(project([old,regular,voluntary,voluntary]),expected);
 assert.deepEqual(project([voluntary,regular,old]),expected);
 assert.equal(project([{...voluntary,phase:'FAILED'},{...voluntary,phase:'OBSERVED'},{...voluntary,studyEventId:undefined}]).completed,0);
});

test('interruption postpones only own exact recipe retry for thirty simulated minutes',async()=>{
 const {practiceRetryEvidence}=await import('./work-experience-policy.mjs');
 const memory={ownerId:'mia',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'FAILED',topic:'alltag:praxis:assembly:candle-set',sourceEventId:'event-1',perceptionEventId:'event-2',at:140};
 const retry=(memories,simMinute=150)=>practiceRetryEvidence({memories,actorId:'mia',recipeId:'assembly:candle-set',simMinute});
 assert.deepEqual(retry([memory]),{sourceEventId:'event-1',retryAt:170});
 assert.equal(retry([memory],170),null);assert.equal(retry([memory],139),null);
 for(const change of [{ownerId:'nora'},{status:'UNCONFIRMED'},{knowledgeType:'REPORTED'},{outcome:'COMPLETED'},{topic:'alltag:praxis:other'},{perceptionEventId:null}])assert.equal(retry([{...memory,...change}]),null);
});
