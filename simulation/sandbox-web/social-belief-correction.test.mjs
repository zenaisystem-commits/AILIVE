import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {projectSocialBeliefCorrection as project} from './social-belief-correction.mjs';
function fixture(outcome,run){
 const dir=mkdtempSync(join(tmpdir(),'alw-incident-')),db=join(dir,'w.sqlite');let core;
 try{
 const ids=['ada','bea','cy','dan'];const s=createDomainSeedV3({worldId:'incident_lab',contexts:[{id:'room',kind:'SPATIAL',connections:[]}],memory:true,npcs:ids.map(id=>({id,name:id})),localSpace:{schemaVersion:9,width:5,height:5,blocked:[],zones:[{contextId:'room',x:0,y:0,w:5,h:5}],doors:[],spawns:ids.map((personId,i)=>({personId,contextId:'room',x:1+i%2,y:1+Math.floor(i/2)})),autonomy:{schemaVersion:1,intervalMinutes:60,landmarks:[{id:'rest',contextId:'room',x:0,y:0,purpose:'REST'}]},perception:{schemaVersion:1,intervalMinutes:10,radiusTiles:4}}});
 s.socialCommitments={schemaVersion:1,ruleVersion:1,maxRecords:32};s.actionPack={schemaVersion:1,capabilities:[{id:'work',version:1}],attributes:[{id:'level',min:0,max:100}],resources:[{id:'device',contextId:'room',values:{level:10}}],actorValues:{},grants:[{personId:'bea',capabilityId:'work'}],actions:[{id:'repair',version:1,capabilityId:'work',durationMinutes:0,requiresTarget:true,visibility:'PRIVATE',preconditions:[],effects:[{scope:'TARGET',key:'level',op:'add',value:1}]}]};
 core=createLivingCore({databaseFile:db});let w=core.createWorld(s),n=0;
 const submit=(actorId,action)=>w.npc(actorId).submit({idempotencyKey:`act-${++n}`,action:{actorId,...action}});
 const advance=minutes=>w.advance({idempotencyKey:`tick-${++n}`,minutes,expectedVersion:w.snapshot().worldVersion});
 submit('ada',{type:'PROPOSE_COMMITMENT',commitmentId:'repair1',promisorId:'bea',actionId:'repair',targetId:'device',dueAt:w.snapshot().simMinute+3});
 submit('bea',{type:'RESPOND_COMMITMENT',commitmentId:'repair1',response:'ACCEPTED'});
 if(outcome==='FULFILLED')submit('bea',{type:'EXECUTE_ACTION',actionId:'repair',executionId:'repair1',targetId:'device'});
 advance(4);
 const c=w.npc('ada').commitments()[0];assert.equal(c.status,outcome);
 const input=personId=>{const f=w.snapshot();return {npc:w.npc(personId),personId,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion};};
 const sample=id=>project(input(id));
 const tell=(actorId,recipientId,ref=c.proposedEventId)=>submit(actorId,{type:'TELL_CLAIM',recipientId,subjectId:'bea',topic:'BROKEN_PROMISE',commitmentRef:ref});
 const reopen=()=>{const v=w.verify();const before=ids.map(sample);core.close();core=createLivingCore({databaseFile:db});w=core.world(s.worldId,{domainContractVersion:2});assert.deepEqual(ids.map(sample),before);assert.deepEqual(w.verify(),v);};
 run({w,submit,input,sample,tell,c,reopen,advance});
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
}
test('actual fulfilled agreement refutes explicit false allegation privately; relay preserves anchor and original appraisal',()=>fixture('FULFILLED',({w,submit,sample,tell,c,reopen})=>{
 const e=tell('bea','cy').eventIds[0];assert.equal(sample('cy').claims[0].stance,'UNVERIFIED');
 submit('cy',{type:'RELAY_CLAIM',recipientId:'ada',claimId:e});const r=sample('ada').claims[0];assert.equal(r.commitmentRef,c.proposedEventId);assert.equal(r.stance,'REFUTED_BY_OWN_EXPERIENCE');assert.equal(r.proof.actionProofEventId,c.proofEventId);assert.equal(r.appraisalAtReceipt.status,'UNVERIFIED');assert.deepEqual(sample('dan').claims,[]);assert.equal(sample('cy').claims[0].proof,null);const v=w.verify();sample('ada');assert.deepEqual(w.verify(),v);reopen();
}));
test('actual accepted missed deadline supports only that outcome, not motive; unanchored allegation remains unverified',()=>fixture('MISSED',({submit,sample,tell,c,reopen})=>{
 tell('bea','ada');submit('cy',{type:'TELL_CLAIM',recipientId:'ada',subjectId:'bea',topic:'BROKEN_PROMISE'});const rows=sample('ada').claims;assert.equal(rows[0].stance,'SUPPORTED_BY_OWN_EXPERIENCE');assert.equal(rows[0].reason,'ACCEPTED_DEADLINE_MISSED');assert.equal(rows[0].proof.sourceEventId,c.terminalEventId);assert.equal(rows[1].stance,'UNVERIFIED');assert.equal(rows[1].reason,'NO_EXPLICIT_INCIDENT');reopen();
}));
test('outsider cannot introduce private incident; unknown and unrelated anchors rejected without disclosure',()=>fixture('FULFILLED',({w,submit,tell,c,sample})=>{
 const before=w.verify();for(const act of [()=>tell('cy','ada'),()=>tell('bea','ada','incident_lab:999999'),()=>submit('bea',{type:'TELL_CLAIM',recipientId:'ada',subjectId:'dan',topic:'BROKEN_PROMISE',commitmentRef:c.proposedEventId}),()=>submit('bea',{type:'TELL_CLAIM',recipientId:'ada',subjectId:'bea',topic:'KIND_ACT',commitmentRef:c.proposedEventId})])assert.throws(act,e=>e.code==='NO_PERSONAL_EVIDENCE');assert.deepEqual(w.verify(),before);assert.deepEqual(sample('ada').claims,[]);
}));
test('matching record without private confirmed memory does not resolve allegation',()=>fixture('FULFILLED',({tell,input})=>{tell('bea','ada');const a=input('ada');const npc=a.npc;const view=project({...a,npc:{socialClaims:()=>npc.socialClaims(),commitments:()=>npc.commitments(),contactHistory:()=>npc.contactHistory(),recall:()=>[]}});assert.equal(view.claims[0].stance,'UNVERIFIED');assert.equal(view.claims[0].proof,null);}));

test('two distinct agreements with the same partner, action, target and context remain independently resolvable',()=>fixture('FULFILLED',({w,submit,sample,tell,c,advance,reopen})=>{
 submit('ada',{type:'PROPOSE_COMMITMENT',commitmentId:'repair2',promisorId:'bea',actionId:'repair',targetId:'device',dueAt:w.snapshot().simMinute+3});
 submit('bea',{type:'RESPOND_COMMITMENT',commitmentId:'repair2',response:'ACCEPTED'});advance(4);
 const other=w.npc('ada').commitments().find(x=>x.id==='repair2');assert.equal(other.status,'MISSED');
 tell('bea','ada',c.proposedEventId);const e=tell('bea','cy',other.proposedEventId).eventIds[0];submit('cy',{type:'RELAY_CLAIM',recipientId:'ada',claimId:e});
 assert.deepEqual(sample('ada').claims.map(x=>[x.commitmentRef,x.stance]),[[c.proposedEventId,'REFUTED_BY_OWN_EXPERIENCE'],[other.proposedEventId,'SUPPORTED_BY_OWN_EXPERIENCE']]);reopen();
}));
