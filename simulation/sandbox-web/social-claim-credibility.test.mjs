import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {projectSocialClaimCredibility as project} from './social-claim-credibility.mjs';
const receipt=(n,{chain=['ada'],origin=n,source=null,topic='BROKEN_PROMISE',subjectId='fay',extra=0}={})=>{
 const evidence=chain.length===1?-10:-18,score=Math.max(0,Math.min(100,50+evidence+extra)),stance=score>=68?'LEAN_BELIEVE':score<=30?'LEAN_DOUBT':'UNDECIDED';
 return {eventId:`w:${n}`,originEventId:`w:${origin}`,sourceEventId:source===null?null:`w:${source}`,at:10,speakerId:chain.at(-1),subjectId,topic,chain,assessment:{score,stance,status:'UNVERIFIED',terms:{sourceRelationship:extra,subjectRelationship:0,sourceExperience:0,evidence,uncertainty:0,mood:0},consideredResponse:stance==='LEAN_BELIEVE'?'VERIFY_LATER':stance==='LEAN_DOUBT'?'KEEP_PRIVATE':'ASK_FOR_EVIDENCE'}};
};
const input=rows=>({npc:{socialClaims:()=>rows===null?null:{received:rows,spoken:[]}},personId:'eve',worldId:'w',simMinute:20,worldVersion:200});
test('disabled, empty and saturated bounded views are distinct',()=>{assert.equal(project(input(null)).enabled,false);assert.equal(project(input([])).enabled,true);assert.deepEqual(project(input([])).topics,[]);assert.equal(project(input(Array.from({length:64},(_,i)=>receipt(i+1)))).possiblyTruncated,true);});
test('new utterances and relays from same original speaker never establish corroboration',()=>{const h=project(input([receipt(3),receipt(9,{chain:['ada','bea'],origin:5,source:5}),receipt(12,{chain:['ada','cy','dan'],origin:6,source:8})])).topics[0];assert.equal(h.originCount,3);assert.deepEqual(h.originalSpeakers,['ada']);assert.deepEqual(h.immediateSpeakers,['ada','bea','dan']);assert.equal(h.independentCorroboration,'NOT_ESTABLISHED');assert.equal(h.truthStatus,'UNVERIFIED');assert.equal(h.incidentIdentity,'UNKNOWN');});
test('different original speakers still do not prove independent evidence or shared incident',()=>{const h=project(input([receipt(3,{extra:35}),receipt(4,{chain:['bea'],extra:-20})])).topics[0];assert.deepEqual(h.originalSpeakers,['ada','bea']);assert.deepEqual(h.receipts.map(r=>r.appraisalAtReceipt.stance),['LEAN_BELIEVE','LEAN_DOUBT']);assert.equal(h.truthStatus,'UNVERIFIED');assert.equal(h.independentCorroboration,'NOT_ESTABLISHED');assert.equal('score' in h,false);});
test('subject and topic remain separate; projection detached and deterministic',()=>{const rows=[receipt(3),receipt(4,{topic:'KIND_ACT'}),receipt(5,{subjectId:'dan'})],before=structuredClone(rows);const p=project(input(rows));assert.equal(p.topics.length,3);assert.deepEqual(p,project(input([...rows].reverse())));p.topics[0].receipts[0].chain.push('other');assert.deepEqual(rows,before);});
test('invalid provenance, duplicate origin, future event and false verification fail closed',()=>{for(const rows of [[receipt(3),receipt(4,{chain:['ada','bea'],origin:3,source:3})],[receipt(3,{chain:['ada','eve']})],[receipt(201)],[receipt(3,{origin:2})],[receipt(5,{chain:['ada','bea'],origin:2,source:3})],[{...receipt(3),assessment:{...receipt(3).assessment,status:'CONFIRMED'}}],[{...receipt(3),assessment:{...receipt(3).assessment,score:99}}]])assert.throws(()=>project(input(rows)),/INVALID/);});
test('real private utterances and relay paths, duplicate origin rejection, cold SQLite reopen',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-claim-origin-')),db=join(dir,'w.sqlite');let core;
 try{
 const ids=['ada','bea','cy','dan','eve','fay'];const s=createDomainSeedV3({worldId:'rumor_lab',contexts:[{id:'room',kind:'SPATIAL',connections:[]}],npcs:ids.map(id=>({id,name:id})),localSpace:{schemaVersion:9,width:5,height:5,blocked:[],zones:[{contextId:'room',x:0,y:0,w:5,h:5}],doors:[],spawns:ids.map((personId,i)=>({personId,contextId:'room',x:1+i%3,y:1+Math.floor(i/3)})),autonomy:{schemaVersion:1,intervalMinutes:60,landmarks:[{id:'rest',contextId:'room',x:0,y:0,purpose:'REST'}]},perception:{schemaVersion:1,intervalMinutes:10,radiusTiles:4}}});
 core=createLivingCore({databaseFile:db});let w=core.createWorld(s);let n=0;
 const submit=(actorId,action)=>w.npc(actorId).submit({idempotencyKey:`speech-${++n}`,action:{actorId,...action}});
 const tell=(a,b)=>submit(a,{type:'TELL_CLAIM',recipientId:b,subjectId:'fay',topic:'BROKEN_PROMISE'});
 const relay=(a,b,claimId)=>submit(a,{type:'RELAY_CLAIM',recipientId:b,claimId});
 const sample=personId=>{const f=w.snapshot();return project({npc:w.npc(personId),personId,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion});};
 const origin=tell('ada','bea').eventIds[0];const viaCy=relay('bea','cy',origin).eventIds[0];const viaDan=relay('bea','dan',origin).eventIds[0];relay('cy','eve',viaCy);assert.throws(()=>relay('dan','eve',viaDan),e=>e.code==='DUPLICATE_CLAIM');
 tell('ada','eve');tell('dan','eve');const before=w.verify();const view=sample('eve'),h=view.topics[0];assert.equal(h.originCount,3);assert.deepEqual(h.originalSpeakers,['ada','dan']);assert.deepEqual(h.immediateSpeakers,['ada','cy','dan']);assert.equal(h.sourceGroups[0].originEventIds.length,2);assert.equal(h.truthStatus,'UNVERIFIED');assert.equal(h.independentCorroboration,'NOT_ESTABLISHED');assert.deepEqual(sample('fay').topics,[]);assert.deepEqual(sample('ada').topics,[]);assert.deepEqual(w.verify(),before);
 core.close();core=createLivingCore({databaseFile:db});w=core.world(s.worldId,{domainContractVersion:2});assert.deepEqual(sample('eve'),view);assert.deepEqual(w.verify(),before);
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
});
