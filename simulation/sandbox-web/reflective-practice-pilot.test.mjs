import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {projectWorkshopInitiatives,dispatchWorkshopInitiatives} from './workshop-initiative-policy.mjs';
import {projectIndividualExperience} from './individual-experience-evidence.mjs';
import {reflectPracticeExperience,practiceReflectionAdjustment,interpretPracticeReflection,ownPracticePersonality} from './practice-reflection.mjs';
import {rankReflectivePractice} from './resident-interests.mjs';
import {prepareBasketResearchSave,isBasketResearchDir,rejectAlphaSaveInLegacyLauncher} from './alpha-home-save.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from './alpha-home-profile.mjs';
import {createSandboxServer} from './server.mjs';
const recipeId='assembly:candle-set', contextId='work', simMinute=500,worldVersion=1000;
const episode=(owner,seq,at,outcome='COMPLETED',topic=`alltag:praxis:${recipeId}`,context='work')=>({id:`memory:${owner}:w:${seq}`,ownerId:owner,subjectId:owner,sourceEventId:`w:${seq}`,perceptionEventId:`w:${seq+1}`,memoryEventId:`w:${seq+2}`,at,contextId:context,topic,kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',originKnowledgeType:'EXPERIENCED',sensitivity:'PRIVATE',outcome,validUntil:null,evidenceIds:[`w:${seq}`],derivedFrom:[],reportChain:[],valence:0,entities:['landmark-evidence:v1','landmark:house-workbench']});
const study=id=>episode(id,1,300,'COMPLETED','alltag:interesse:werkbank');
const success=id=>[episode(id,4,400),episode(id,7,410)];
const reflect=(id,rows)=>reflectPracticeExperience(projectIndividualExperience({npc:{recall:()=>rows.map(memory=>({memory}))},personId:id,worldId:'w',simMinute,worldVersion}));
const adjust=(id,rows,extra={})=>practiceReflectionAdjustment(reflect(id,rows),{personId:id,recipeId,contextId,simMinute,worldVersion,...extra});
const actor=(id,x)=>({id,contextId:'work',activity:'WAIT',localTile:{x,y:5},localGoal:null,transit:null});
// Explicit controlled read model, not a journal or actual historical experience.
function fixture({nora=[],lea=[],hunger=0,pending={},receipts=[],cargo=null,profiles={}}={}){
 const frame={worldId:'w',worldVersion,simMinute,residents:[actor('lea',4),actor('nora',6)],localDoors:{},externalVisitors:[],housePracticeStation:{structureId:'house-workbench',storageId:'cab',recipeIds:[recipeId],contextId:'work',x:8,y:5}};
 const property={storages:{cab:{id:'cab',contextId:'work',x:5,y:5,kind:'CABINET'}},items:{candles:{id:'candles',kind:'candle',quantity:8,owner:{kind:'COMMUNITY'},access:'COMMUNITY',location:{kind:'STORAGE',id:'cab'}}},history:[],workshop:{receipts,jobs:{}}};
 if(cargo){property.items[cargo.id]=cargo;property.history.push({kind:'TAKE',id:'prop-craft-supply-not-a-real-binding',actorId:cargo.location.id,resultItemId:cargo.id});}
 const requests=[],reads=[];
 const memory={lea:[study('lea'),...lea],nora:[study('nora'),...nora]};
 const world={frame:()=>frame,propertyState:()=>property,constructionState:()=>({structures:{}}),lifeState:()=>({hunger:{nora:hunger,lea:0}}),careState:()=>null,waterState:()=>null,gardenState:()=>null,livelihoodState:()=>null,cognitionState:()=>({intentLedger:{pending}}),npc:id=>({development:()=>null,personality:()=>profiles[id]??profile(id),recall:({query})=>{reads.push({id,query});return memory[id].filter(m=>query==='praxis'?m.topic.startsWith('alltag:praxis:'):query===m.topic).map(memory=>({memory}));},submit:r=>requests.push(r)})};
 const layout={width:20,height:20,obstacles:[],doors:[],privateRooms:[],regions:[{x:0,y:0,w:20,h:20,contextId:'work'}]};
 const options={personIds:['lea','nora'],purpose:'PRACTICE',practiceVersion:2,enableHousePractice:true,includeInterests:true};
 return {world,layout,options,requests,reads,plan:reflectionPilot=>projectWorkshopInitiatives(world,layout,{...options,reflectionPilot})[0]};
}
test('bounded own reflection, no conclusion from one episode, new counterevidence neutralizes',()=>{assert.equal(adjust('nora',success('nora')),1);assert.equal(adjust('nora',success('nora').slice(0,1)),0);assert.equal(adjust('nora',[...success('nora'),episode('nora',10,420,'FAILED')]),0);assert.equal(adjust('nora',[episode('nora',4,400,'FAILED'),episode('nora',7,410,'FAILED')]),-1);});
test('foreign, stale, wrong recipe/context and ambiguous recall have no influence',()=>{assert.equal(adjust('lea',success('nora')),0);for(const extra of [{worldVersion:999},{simMinute:501},{contextId:'park'},{recipeId:'other'}])assert.equal(adjust('nora',success('nora'),extra),0);const r=reflect('nora',success('nora'));assert.equal(practiceReflectionAdjustment({...r,saturatedQueries:1},{personId:'nora',recipeId,contextId,simMinute,worldVersion}),0);assert.equal(practiceReflectionAdjustment({...r,conflictingSources:1},{personId:'nora',recipeId,contextId,simMinute,worldVersion}),0);});
test('one-point adjustment preserves baseline ties and does not override larger feasibility gap',()=>{const rows=[{actor:{id:'lea'},route:{steps:0}},{actor:{id:'nora'},route:{steps:3}}];assert.equal(rankReflectivePractice(rows,new Map(),'house-workbench',new Map([['lea',-1],['nora',1]]))[0],rows[0]);assert.equal(rankReflectivePractice(rows,new Map(),'house-workbench',new Map([['nora',100]]))[0],rows[0]);assert.deepEqual(rankReflectivePractice(rows,new Map(),'house-workbench',new Map()),rows);});
test('actual house dispatcher selects different eligible volunteer from controlled private evidence',()=>{const f=fixture({nora:success('nora')});assert.equal(f.plan(false).personId,'lea');assert.equal(f.plan(true).personId,'nora');assert.ok(f.reads.every(r=>['lea','nora'].includes(r.id)));const result=dispatchWorkshopInitiatives(f.world,f.layout,{...f.options,reflectionPilot:true})[0];assert.equal(result.executed,true);assert.equal(f.requests.length,1);assert.equal(f.requests[0].action.actorId,'nora');assert.equal(f.requests[0].action.type,'PROPERTY_TAKE');assert.equal(f.requests[0].action.quantity,2);assert.equal(f.requests[0].expectedVersion,worldVersion);assert.equal(JSON.stringify(result).includes('w:4'),false);});
test('existing need/intent and practice cap still veto a new reflective choice',()=>{for(const opts of [{hunger:95},{pending:{nora:{kind:'REST'}}},{receipts:[{id:'prior',actorId:'nora',recipeId,minute:490,purpose:'PRACTICE',structureId:'house-workbench',outputId:'out'}]}]){const f=fixture({nora:success('nora'),...opts});assert.equal(f.plan(true).personId,'lea');assert.equal(f.reads.some(r=>r.query==='praxis'),false,'no extra reflection when only one volunteer');}});
test('single and counterevidence keep baseline; wrong owner cannot favor a volunteer',()=>{for(const rows of [success('nora').slice(0,1),[...success('nora'),episode('nora',10,420,'FAILED')],success('lea')]){const f=fixture({nora:rows});assert.equal(f.plan(true).personId,f.plan(false).personId);}});
test('REFLECTION profile is offline and distinct; actual ticks and cold reopen',async()=>{const root=mkdtempSync(join(tmpdir(),'alw-reflect-'));let app;try{const db=prepareBasketResearchSave(root,73,'REFLECTION').db;assert.ok(isBasketResearchDir(dirname(db)));assert.notEqual(db,prepareBasketResearchSave(root,73,'INCOME').db);assert.throws(()=>rejectAlphaSaveInLegacyLauncher(db),/ALPHA_SAVE_REQUIRES/);const options={databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:'REFLECTION',...alphaHomeOptions()};assert.throws(()=>createSandboxServer({...options,basketResearchMode:'INCOME'}),/ALPHA_SAVE_REQUIRES/);app=createSandboxServer(options);await assert.rejects(app.start(),/OFFLINE_ONLY/);app.advance(2);const before=app.world.verify();await app.stop();app=createSandboxServer(options);assert.deepEqual(app.world.verify(),before);}finally{await app?.stop();rmSync(root,{recursive:true,force:true});}});

const profile=(personId,traits={})=>({personId,traits:{initiative:5,curiosity:5,persistence:5,uncertaintyTolerance:5,...traits}});
const context={personId:'nora',recipeId,contextId,simMinute,worldVersion};
const failures=id=>[episode(id,4,400,'FAILED'),episode(id,7,410,'FAILED')];
test('identical negative evidence permits different willingness without changing hypothesis or traits',()=>{
 const r=reflect('nora',failures('nora')),p=profile('nora',{persistence:8,uncertaintyTolerance:7}),before=structuredClone({r,p});
 assert.equal(interpretPracticeReflection(r,context,profile('nora')).adjustment,-1);
 assert.deepEqual(interpretPracticeReflection(r,context,p),{base:-1,adjustment:0,response:'RETRY_STILL_POSSIBLE'});
 assert.deepEqual({r,p},before);
});
test('positive experience does not necessarily imply extra motivation; both thresholds required',()=>{
 const r=reflect('nora',success('nora'));
 assert.equal(interpretPracticeReflection(r,context,profile('nora',{initiative:3,curiosity:3})).adjustment,0);
 assert.equal(interpretPracticeReflection(r,context,profile('nora',{initiative:3,curiosity:4})).adjustment,1);
 assert.equal(interpretPracticeReflection(reflect('nora',failures('nora')),context,profile('nora',{persistence:7,uncertaintyTolerance:6})).adjustment,-1);
});
test('invalid or foreign personality and incomplete or stale recall cannot create preference',()=>{
 const r=reflect('nora',success('nora'));
 for(const p of [null,profile('lea'),profile('nora',{curiosity:11}),profile('nora',{persistence:NaN})])assert.equal(interpretPracticeReflection(r,context,p).adjustment,0);
 for(const x of [{...r,saturatedQueries:1},{...r,conflictingSources:1},reflect('nora',success('nora').slice(0,1)),reflect('nora',[...success('nora'),episode('nora',10,420,'FAILED')])])assert.equal(interpretPracticeReflection(x,context,profile('nora')).adjustment,0);
 assert.equal(interpretPracticeReflection(r,{...context,worldVersion:999},profile('nora')).adjustment,0);
});
test('personality pilot changes actual volunteer ranking without increasing influence or bypassing eligibility',()=>{
 const f=fixture({nora:success('nora'),profiles:{nora:profile('nora',{initiative:2,curiosity:3})}});
 assert.equal(f.plan(true).personId,'nora');
 const options={...f.options,reflectionPilot:true,personalityPilot:true};
 assert.equal(projectWorkshopInitiatives(f.world,f.layout,options)[0].personId,'lea');
 assert.throws(()=>projectWorkshopInitiatives(f.world,f.layout,{...options,reflectionPilot:false}),/INVALID_WORKSHOP/);
 const g=fixture({lea:failures('lea'),profiles:{lea:profile('lea',{persistence:8,uncertaintyTolerance:8})}});
 assert.equal(g.plan(true).personId,'nora');
 assert.equal(projectWorkshopInitiatives(g.world,g.layout,options)[0].personId,g.plan(false).personId); // existing interest penalty remains
 const h=fixture({nora:success('nora'),hunger:95});
 assert.equal(projectWorkshopInitiatives(h.world,h.layout,options)[0].personId,'lea');
 assert.equal(h.reads.some(r=>r.query==='praxis'),false);
});
test('PERSONALITY offline profile reads canonical own traits and survives cold reopen',async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-personality-'));let app;
 try{const db=prepareBasketResearchSave(root,73,'PERSONALITY').db;assert.notEqual(db,prepareBasketResearchSave(root,73,'REFLECTION').db);
 const options={databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:'PERSONALITY',...alphaHomeOptions()};
 assert.throws(()=>createSandboxServer({...options,basketResearchMode:'REFLECTION'}),/ALPHA_SAVE_REQUIRES/);
 app=createSandboxServer(options);await assert.rejects(app.start(),/OFFLINE_ONLY/);app.advance(2);
 const read=()=>app.world.frame().residents.map(r=>{const f=app.world.frame(),p=ownPracticePersonality(app.world.npc(r.id),{personId:r.id,simMinute:f.simMinute});assert.equal(p.personId,r.id);assert.notEqual(interpretPracticeReflection(reflect(r.id,success(r.id)),{...context,personId:r.id},p).response,'PERSONALITY_UNAVAILABLE');return p;});
 const before=app.world.verify(),profiles=read();await app.stop();app=createSandboxServer(options);assert.deepEqual(app.world.verify(),before);assert.deepEqual(read(),profiles);
 }finally{await app?.stop();rmSync(root,{recursive:true,force:true});}
});

test('current own effective development is used; stale/foreign views are not substituted',()=>{
 const base=profile('nora'),effective=profile('nora',{persistence:8,uncertaintyTolerance:8});
 const d={schemaVersion:1,ruleVersion:4,personId:'nora',at:simMinute,effectiveTraits:effective.traits};
 const npc={development:()=>d,personality:()=>base};
 assert.deepEqual(ownPracticePersonality(npc,context),effective);
 assert.equal(ownPracticePersonality(npc,{...context,simMinute:501}),null);
 assert.equal(ownPracticePersonality(npc,{...context,personId:'lea'}),null);
 assert.deepEqual(ownPracticePersonality({...npc,development:()=>null},context),base);
});
