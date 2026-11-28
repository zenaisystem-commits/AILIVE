import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareLifeAction,applyLifeEvent,validateLife,lifeReceiptCount,LIFE_ARCHIVE_AT} from '../dist/core/domain-life.js';
import {prepareCognitionAction} from '../dist/core/domain-cognition.js';
import {foodExperienceModifier} from '../dist/core/social-food-policy.js';

const pos=(x,y)=>({tile:{x,y},goal:null});
function fresh(){
 const people=Object.fromEntries(['mia','sarah'].map(id=>[id,{id,kind:'NPC',contextId:'cafe'}]));
 const s={version:25,simMinute:480,people,scheduler:{enabled:true,agents:{mia:{transit:null},sarah:{transit:null}}},
  localSpace:{config:{schemaVersion:9,autonomy:{landmarks:[{id:'house-pantry',contextId:'cafe',x:44,y:8}]},houseProfile:{pantry:{x:44,y:8},foodDepot:{x:52,y:39,contextId:'park',opening:{bread:48,apple:48}}}},
   positions:{mia:pos(44,8),sarah:pos(45,8)}},life:null};
 perform(s,{type:'LIFE_OPEN',actorId:'world'});
 return s;
}
function perform(s,a){const ev=prepareLifeAction(s,a);applyLifeEvent(s,ev.type,ev.payload);s.version++;return ev;}
function archiveIfNeeded(s){
 if(s.life.history.length>=LIFE_ARCHIVE_AT||s.life.supply.history.length>=LIFE_ARCHIVE_AT||Object.keys(s.life.offers).length>96)
  perform(s,{type:'LIFE_ARCHIVE',actorId:'world'});
}
test('bounded life receipts pass 1024 verified actions, remember old IDs and preserve social consequences',()=>{
 const s=fresh();
 perform(s,{type:'LIFE_TAKE',actorId:'mia',food:'bread',receiptId:'food-test-initial'});
 let archives=0;
 for(let i=0;i<560;i++){
  const id=`offer-test-${String(i).padStart(8,'0')}`;
  perform(s,{type:'LIFE_OFFER',actorId:'mia',recipientId:'sarah',food:'bread',offerId:id});
  s.simMinute++;
  perform(s,{type:'LIFE_RESPOND',actorId:'sarah',offerId:id,response:'DECLINE'});
  if(s.life.history.length>=LIFE_ARCHIVE_AT||Object.keys(s.life.offers).length>96){archiveIfNeeded(s);archives++;}
  if(i%40===0)validateLife(s);
 }
 validateLife(s);
 assert.ok(archives>=2);
 assert.ok(lifeReceiptCount(s.life)>1024);
 assert.ok(s.life.history.length<1024);
 assert.ok(Object.keys(s.life.offers).length<=96);
 assert.equal(s.life.residents.mia.inventory.bread,1);
 assert.equal(s.life.fridge.stock.bread,3);
 assert.equal(s.life.archived.receiptIds.length,s.life.archived.count);
 const first='offer-test-00000000';
 assert.throws(()=>prepareLifeAction(s,{type:'LIFE_OFFER',actorId:'mia',recipientId:'sarah',food:'bread',offerId:first}),/LIFE_OFFER_EXISTS/);
 assert.equal(foodExperienceModifier('mia','sarah',[...s.life.archived.socialEvidence,...s.life.history]),-30);
});

test('food archival protects pending Mind cursor and new intents store global positions',()=>{
 const s=fresh();perform(s,{type:'LIFE_TAKE',actorId:'mia',food:'bread',receiptId:'food-cursor-start'});
 for(let i=0;i<200;i++){
  const offerId=`offer-cursor-${String(i).padStart(8,'0')}`;
  perform(s,{type:'LIFE_OFFER',actorId:'mia',recipientId:'sarah',food:'bread',offerId});
  perform(s,{type:'LIFE_RESPOND',actorId:'sarah',offerId,response:'DECLINE'});
  if(Object.keys(s.life.offers).length>96)perform(s,{type:'LIFE_ARCHIVE',actorId:'world'});
 }
 const count=lifeReceiptCount(s.life);
 s.cognition={intentLedger:{pending:{mia:{kind:'EAT',lifeSeenAt:5}}}};
 const ev=perform(s,{type:'LIFE_ARCHIVE',actorId:'world'});
 assert.equal(ev.payload.foodCount,5);
 assert.equal(lifeReceiptCount(s.life),count);
 assert.equal(s.life.archived.count,5);
 s.cognition.intentLedger.pending={};
 perform(s,{type:'LIFE_ARCHIVE',actorId:'world'});
 const current=lifeReceiptCount(s.life);
 s.cognition={intentLedger:{pending:{},recent:[],counters:{registered:0,confirmed:0,failed:0,expired:0,cancelled:0,invalidated:0}}};
 const change={traceId:'life-archive-mind-12345',personId:'mia',kind:'EAT',stage:'REGISTERED',target:null,partnerId:null,food:'bread',reason:null,evidenceVersion:null};
 assert.equal(prepareCognitionAction(s,{type:'COGNITION_INTENT',actorId:'world',change}).payload.entry.lifeSeenAt,current);
});

test('food supply receipts archive without altering depot sums or active tasks',()=>{
 const s=fresh();perform(s,{type:'LIFE_TAKE',actorId:'mia',food:'bread',receiptId:'food-supply-start'});
 let archives=0;
 for(let i=0;i<550;i++){
  perform(s,{type:'LIFE_SUPPLY_ASSIGN',actorId:'mia',food:'bread'});
  s.simMinute+=120;
  perform(s,{type:'LIFE_SUPPLY_RELEASE',actorId:'mia'});
  if(s.life.supply.history.length>=LIFE_ARCHIVE_AT){perform(s,{type:'LIFE_ARCHIVE',actorId:'world'});archives++;}
  if(i%50===0)validateLife(s);
 }
 validateLife(s);
 assert.ok(archives>=2);
 assert.ok(s.life.supply.archived.count+s.life.supply.history.length>1024);
 assert.equal(s.life.supply.remaining.bread,48);
 assert.equal(s.life.supply.delivered.bread,0);
 assert.equal(s.life.supply.task,null);
});

test('no premature archive, no unverified item transfer, pending offers cannot be removed',()=>{
 const s=fresh();
 assert.throws(()=>prepareLifeAction(s,{type:'LIFE_ARCHIVE',actorId:'world'}),/LIFE_ARCHIVE_NOT_READY/);
 assert.throws(()=>prepareLifeAction(s,{type:'LIFE_ARCHIVE',actorId:'mia'}),/LIFE_ARCHIVE_DENIED/);
 perform(s,{type:'LIFE_TAKE',actorId:'mia',food:'bread',receiptId:'food-offer-start'});
 for(let i=0;i<110;i++){
  const offerId=`offer-pend-${String(i).padStart(8,'0')}`;
  perform(s,{type:'LIFE_OFFER',actorId:'mia',recipientId:'sarah',food:'bread',offerId});
 }
 assert.throws(()=>perform(s,{type:'LIFE_ARCHIVE',actorId:'world'}),/LIFE_ARCHIVE_NOT_READY/);
 // Every pending offer must remain active until a real response.
 assert.equal(Object.keys(s.life.offers).length,110);
 validateLife(s);
});

test('real SQLite host rejects premature archive and remains byte-identical after cold reopening',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs');const {join}=await import('node:path');const {tmpdir}=await import('node:os');
 const {createSandboxServer}=await import('./server.mjs');
 const dir=mkdtempSync(join(tmpdir(),'alw-life-archive-reopen-'));let app;
 try{
  const db=join(dir,'world.sqlite');app=createSandboxServer({databaseFile:db,port:0,layoutRevision:'P07',autoTickMs:0});
  const before=app.world.verify();
  assert.throws(()=>app.world.lifeControl({expectedVersion:app.world.frame().worldVersion,
   idempotencyKey:'life-control-archive-premature-12345',action:{type:'LIFE_ARCHIVE'}}),e=>e.code==='LIFE_ARCHIVE_NOT_READY');
  assert.deepEqual(app.world.verify(),before);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,port:0,autoTickMs:0});
  assert.deepEqual(app.world.verify(),before);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('Mind meal confirmation is not triggered by evidence older than an archived global cursor',async()=>{
 const {IntentQueue}=await import('./cognition-bridge.mjs');
 const intent={traceId:'life-mind-archive-12345',kind:'EAT',stage:'ACTIVE',personId:'mia',food:'bread',
  lifeSeenAt:401,simMinute:8999,partnerId:null,target:null};
 const records=Array.from({length:160},(_,i)=>({id:`food-archive-${i}`,kind:'TAKE',actorId:'mia',food:'bread',minute:9000}));
 records[144]={...records[144],kind:'EAT'};
 const life={archived:{count:256},history:records,hunger:{mia:90}};
 const outcomes=[];
 const world={frame:()=>({residents:[{id:'mia'}],simMinute:9000,worldVersion:1200}),lifeState:()=>life,
  cognitionState:()=>({intentLedger:{pending:{mia:intent}}}),
  cognitionControl:req=>outcomes.push(req.action.change)};
 const q=new IntentQueue();q.bind(world);
 q.reconcile(world,{});
 assert.equal(outcomes.length,0,'a pre-intent archived receipt must not confirm a later meal');
 records[146]={...records[146],kind:'EAT'};
 q.reconcile(world,{});
 assert.equal(outcomes[0]?.stage,'CONFIRMED');
 assert.equal(outcomes[0]?.reason,'FOOD_EATEN');
});


test('expired timed offers archive without a refusal signal or reused ID',()=>{
 const s=fresh();perform(s,{type:'LIFE_TAKE',actorId:'mia',food:'bread',receiptId:'food-expiry-start'});
 for(let i=0;i<220;i++){
  const offerId=`offer-expiry-${String(i).padStart(8,'0')}`;
  perform(s,{type:'LIFE_OFFER_TIMED',actorId:'mia',recipientId:'sarah',food:'bread',offerId});
  s.simMinute+=15;perform(s,{type:'LIFE_EXPIRE_OFFER',actorId:'mia',offerId});archiveIfNeeded(s);
 }
 validateLife(s);assert.ok(s.life.archived.receiptIds.includes('offer-expiry-00000000:EXPIRE'));
 assert.equal(s.life.offers['offer-expiry-00000000'],undefined);
 assert.throws(()=>perform(s,{type:'LIFE_OFFER_TIMED',actorId:'mia',recipientId:'sarah',food:'bread',offerId:'offer-expiry-00000000'}),/LIFE_OFFER_EXISTS/);
 assert.equal(foodExperienceModifier('mia','sarah',[...s.life.archived.socialEvidence,...s.life.history]),0);
 assert.equal(s.life.residents.mia.inventory.bread,1);assert.equal(s.life.residents.sarah.inventory.bread,0);
});


test('withdrawn timed offers preserve receipt identity without refusal or food movement',()=>{
 const s=fresh();perform(s,{type:'LIFE_TAKE',actorId:'mia',food:'bread',receiptId:'food-withdraw-start'});
 for(let i=0;i<220;i++){
  const offerId=`offer-withdraw-${String(i).padStart(8,'0')}`;
  perform(s,{type:'LIFE_OFFER_TIMED',actorId:'mia',recipientId:'sarah',food:'bread',offerId});
  perform(s,{type:'LIFE_WITHDRAW_OFFER',actorId:'mia',offerId});s.simMinute++;archiveIfNeeded(s);
 }
 validateLife(s);assert.ok(s.life.archived.receiptIds.includes('offer-withdraw-00000000:WITHDRAW'));
 assert.equal(s.life.offers['offer-withdraw-00000000'],undefined);
 assert.throws(()=>perform(s,{type:'LIFE_OFFER_TIMED',actorId:'mia',recipientId:'sarah',food:'bread',offerId:'offer-withdraw-00000000'}),/LIFE_OFFER_EXISTS/);
 assert.equal(foodExperienceModifier('mia','sarah',[...s.life.archived.socialEvidence,...s.life.history]),0);
 assert.equal(s.life.residents.mia.inventory.bread,1);assert.equal(s.life.residents.sarah.inventory.bread,0);
});
