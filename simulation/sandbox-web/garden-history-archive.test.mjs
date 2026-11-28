import test from 'node:test';
import assert from 'node:assert/strict';
import {
 prepareGardenAction,applyGardenEvent,validateGarden,GARDEN_WORK_MINUTES,
 gardenRecordCount,GARDEN_ARCHIVE_AT
} from '../dist/core/domain-garden.js';
import {prepareCognitionAction} from '../dist/core/domain-cognition.js';

const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park'},{id:'y-garden-2',x:63,y:39,contextId:'park'}];
const at=(x,y)=>({tile:{x,y},goal:null});
const action=type=>({type,actorId:'lea'});
function fresh(){return {version:15,simMinute:480,people:{lea:{id:'lea',kind:'NPC',contextId:'park'}},
 scheduler:{agents:{lea:{transit:null}}},
 localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:at(16,39)}},
 life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe'},residents:{lea:{hungerBase:50,atMinute:480,inventory:{bread:0,apple:0}}},supply:{task:null}}};}
function perform(s,a){const event=prepareGardenAction(s,a);applyGardenEvent(s,event.type,event.payload);s.version++;validateGarden(s);return event;}
function work(s,kind){perform(s,action('GARDEN_STEP'));for(let n=0;n<GARDEN_WORK_MINUTES[kind];n++){s.simMinute++;perform(s,action('GARDEN_STEP'));}}
function crop(s){
 s.people.lea.contextId='park';s.localSpace.positions.lea=at(16,39);
 s.life.residents.lea.hungerBase=50;s.life.residents.lea.atMinute=s.simMinute;
 perform(s,{...action('GARDEN_ASSIGN'),plotId:plots[0].id});work(s,'PLANT');
 s.simMinute+=30;s.life.residents.lea.atMinute=s.simMinute;
 perform(s,{...action('GARDEN_ASSIGN'),plotId:plots[0].id});work(s,'TEND');
 s.simMinute=Math.max(s.simMinute,s.garden.plots[0].plantedAt+2880);
 s.life.residents.lea.atMinute=s.simMinute;
 perform(s,{...action('GARDEN_ASSIGN'),plotId:plots[0].id});work(s,'HARVEST');
 s.localSpace.positions.lea=at(25,5);s.people.lea.contextId='cafe';
 perform(s,action('GARDEN_STEP'));
}

test('real garden steps pass historical 512 receipts via archived aggregates, without inventing food',()=>{
 const s=fresh();perform(s,{type:'GARDEN_OPEN',actorId:'world',plots});
 let archives=0;
 for(let n=0;n<27;n++){
  if(s.garden.seeds===0){
   s.people.lea.contextId='cafe';s.localSpace.positions.lea=at(25,5);
   perform(s,action('GARDEN_SAVE_SEED'));
  }
  crop(s);
  if(s.garden.records.length>=GARDEN_ARCHIVE_AT){
   assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_ARCHIVE',actorId:'lea'}),/GARDEN_ARCHIVE_NOT_READY/);
   const before=gardenRecordCount(s.garden);
   const e=perform(s,{type:'GARDEN_ARCHIVE',actorId:'world'});
   assert.equal(e.type,'GardenHistoryArchivedV1');
   assert.equal(gardenRecordCount(s.garden),before);
   assert.equal(s.garden.records.length,before-s.garden.archived.count);
   archives++;
  }
 }
 assert.ok(archives>=2,'repeated archival occurred');
 assert.ok(gardenRecordCount(s.garden)>512,'the historical limit was crossed');
 assert.ok(s.garden.records.length<512);
 assert.equal(s.garden.harvested,108);assert.equal(s.garden.consumed,0);
 assert.equal(s.garden.seeds,0);assert.equal(s.garden.stored,87);
 assert.equal(s.garden.archived.planted+s.garden.records.filter(x=>x.type==='PLANTED').length,27);
 validateGarden(s);
});

test('archival never discards evidence still covered by an open mind garden cursor',()=>{
 const s=fresh();perform(s,{type:'GARDEN_OPEN',actorId:'world',plots});
 for(let n=0;n<14;n++){
  if(s.garden.seeds===0){s.people.lea.contextId='cafe';s.localSpace.positions.lea=at(25,5);perform(s,action('GARDEN_SAVE_SEED'));}
  crop(s);
 }
 assert.ok(s.garden.records.length>=GARDEN_ARCHIVE_AT);
 const all=gardenRecordCount(s.garden);
 s.cognition={intentLedger:{pending:{lea:{kind:'GARDEN',gardenSeenAt:0}}}};
 assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_ARCHIVE',actorId:'world'}),/GARDEN_ARCHIVE_PENDING_INTENT/);
 s.cognition.intentLedger.pending.lea.gardenSeenAt=5;
 const e=perform(s,{type:'GARDEN_ARCHIVE',actorId:'world'});
 assert.equal(e.payload.removeCount,5);
 assert.equal(s.garden.archived.count,5);
 assert.equal(gardenRecordCount(s.garden),all);
 delete s.cognition;
 perform(s,{type:'GARDEN_ARCHIVE',actorId:'world'});
 assert.equal(gardenRecordCount(s.garden),all);
});

test('new mind intents store a global garden cursor after archival, never an array-relative cursor',()=>{
 const s={version:901,simMinute:9000,people:{lea:{id:'lea',kind:'NPC'}},
  localSpace:{config:{schemaVersion:9}},
  garden:{archived:{count:256},records:Array(130).fill(null)},
  cognition:{intentLedger:{pending:{},recent:[],counters:{registered:0,confirmed:0,failed:0,expired:0,cancelled:0,invalidated:0}}}};
 const change={traceId:'garden-archive-12345',personId:'lea',kind:'GARDEN',stage:'REGISTERED',target:null,partnerId:null,food:null,reason:null,evidenceVersion:null};
 const event=prepareCognitionAction(s,{type:'COGNITION_INTENT',actorId:'world',change});
 assert.equal(event.payload.entry.gardenSeenAt,386);
});

test('post-archive mind reconciliation reads only events newer than its stable cursor',async()=>{
 const {IntentQueue}=await import('./cognition-bridge.mjs');
 const intent={traceId:'garden-mind-123456',kind:'GARDEN',stage:'ACTIVE',personId:'lea',gardenSeenAt:384,simMinute:8000,food:null,partnerId:null,target:null};
 const outcomes=[];
 const g={archived:{count:256},job:{actorId:'lea'},records:Array.from({length:130},(_,i)=>({actorId:'lea',type:i===127?'PLANTED':'WORKED',minute:8001}))};
 const w={frame:()=>({residents:[{id:'lea'}],simMinute:8002,worldVersion:990}),gardenState:()=>g,
  cognitionState:()=>({intentLedger:{pending:{lea:intent}}}),
  cognitionControl:request=>outcomes.push(request.action.change)};
 const q=new IntentQueue();q.bind(w);
 q.reconcile(w,{});
 assert.equal(outcomes.length,0,'older evidence must not confirm this intent');
 g.records[128]={actorId:'lea',type:'STORED',minute:8002};
 q.reconcile(w,{});
 assert.equal(outcomes[0]?.stage,'CONFIRMED');
 assert.equal(outcomes[0]?.reason,'GARDEN_STORED');
});

test('real host rejects premature archival without changing SQLite and cold reopen stays identical',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs');
 const {join}=await import('node:path');
 const {tmpdir}=await import('node:os');
 const {createSandboxServer}=await import('./server.mjs');
 const dir=mkdtempSync(join(tmpdir(),'alw-garden-archive-reopen-'));
 let app;
 try{
  const db=join(dir,'world.sqlite');
  app=createSandboxServer({databaseFile:db,port:0,layoutRevision:'P07',autoTickMs:0});
  const before=app.world.verify();
  assert.throws(()=>app.world.gardenControl({
   expectedVersion:app.world.frame().worldVersion,
   idempotencyKey:'garden-control-archive-premature-123456',action:{type:'GARDEN_ARCHIVE'}
  }),e=>e?.code==='GARDEN_ARCHIVE_NOT_READY');
  assert.deepEqual(app.world.verify(),before);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,port:0,autoTickMs:0});
  assert.deepEqual(app.world.verify(),before);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
