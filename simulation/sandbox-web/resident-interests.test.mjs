import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResidentInterests,rankStudyCandidates,rankPracticeInterests} from './resident-interests.mjs';
import {projectResidentGoals} from './resident-goals.mjs';
const now=11000;
const memory=(overrides={})=>({ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'world:10',perceptionEventId:'world:11',at:now,contextId:'work',topic:'alltag:interesse:werkbank',entities:['landmark-evidence:v1','landmark:house-workbench'],valence:12,...overrides});
const project=(memories,personId='nora')=>projectResidentInterests({personId,simMinute:now,memories});
const work=rows=>project(rows)['house-workbench'];
test('own confirmed structured observation and known recipe practice influence preference; discovery alone is neutral',()=>{
 assert.equal(work([memory()]).influence,2);
 for(const m of [memory({ownerId:'tim'}),memory({status:'UNCONFIRMED'}),memory({knowledgeType:'REPORTED'}),memory({perceptionEventId:null}),memory({sourceEventId:''}),memory({entities:[]}),memory({contextId:'park'}),memory({topic:'alltag:erkundung:1:2'}),memory({at:now+1}),memory({at:now-10080}),memory({outcome:'FAILED'}),memory({topic:'alltag:praxis:invented'})])assert.equal(work([m]).influence,0);
 assert.equal(project([memory()],'tim')['house-workbench'].influence,0);
});
test('evidence is deduplicated, bounded, fades and interruption is weak negative evidence',()=>{
 const m=memory();assert.deepEqual(work([m,m,m]),work([m]));
 assert.equal(work([memory({at:now-5040})]).influence,1);
 const practice=memory({topic:'alltag:praxis:assembly:candle-set',sourceEventId:'world:12',valence:18,entities:[]});
 assert.ok(work([m,practice]).influence>work([m]).influence);
 assert.equal(work([memory({...practice,outcome:'FAILED',valence:-6})]).influence,-1);
 const many=Array.from({length:30},(_,i)=>memory({sourceEventId:`world:${i+100}`,valence:100}));
 assert.equal(work(many).influence,12);assert.equal(work(many).evidenceCount,8);
});
test('same feasible actions, different personal experience changes study target and goal priority',()=>{
 const a={objectId:'house-reading',steps:5,at:now,target:{x:1,y:1}},b={objectId:'house-workbench',steps:6,at:now,target:{x:2,y:2}};
 assert.equal(rankStudyCandidates([a,b],project([]))[0],a);
 assert.equal(rankStudyCandidates([a,b],project([memory()]))[0],b);
 const goal=(bonus)=>projectResidentGoals({actor:{id:'nora',hunger:90,traits:{curiosity:6}},opportunities:{personId:'nora',worldVersion:100,choices:[{id:'study',personId:'nora',worldVersion:100,kind:'STUDY',interestInfluence:bonus},{id:'eat',personId:'nora',worldVersion:100,kind:'EAT'}]},simMinute:now}).goals;
 const base=goal(0),learned=goal(2);assert.equal(learned[0].goalId,'NOURISH');assert.equal(learned.find(g=>g.goalId==='STUDY').priority,base.find(g=>g.goalId==='STUDY').priority+2);assert.ok(learned.find(g=>g.goalId==='STUDY').reasonCodes.includes('OWN_INTEREST_EVIDENCE'));assert.deepEqual(goal(999),base);
});
test('preference can rank a practical opportunity but never changes canonical competence',()=>{
 const a={actor:{id:'tim'},route:{steps:5},practiceEvidence:{effectiveSteps:5}},b={actor:{id:'nora'},route:{steps:6},practiceEvidence:{effectiveSteps:6}};
 assert.equal(rankPracticeInterests([a,b],new Map(),'house-workbench')[0],a);
 assert.equal(rankPracticeInterests([a,b],new Map([['nora',project([memory()])]]),'house-workbench')[0],b);
 assert.equal(b.practiceEvidence.effectiveSteps,6);assert.equal(rankPracticeInterests([a],new Map([['nora',project([memory()])]]),'house-workbench')[0],a);
});
test('shared ordering preserves category-local deduplication and does not retain stale profiles',()=>{
 const input=[memory({sourceEventId:'same',topic:'alltag:interesse:house-reading',entities:['landmark-evidence:v1','landmark:house-reading']}),memory({sourceEventId:'same'}),memory({sourceEventId:'older',at:now-5040}),memory({sourceEventId:'newer',at:now,valence:-12})];
 const original=structuredClone(input);
 const p=project(input);
 assert.equal(p['house-reading'].evidenceCount,1);
 assert.equal(p['house-workbench'].evidenceCount,3);
 assert.deepEqual(input,original);
 input.push(memory({sourceEventId:'new',valence:24}));
 assert.notDeepEqual(project(input),p);
 assert.equal(projectResidentInterests({personId:'nora',simMinute:now+10080,memories:input})['house-workbench'].evidenceCount,0);
});
