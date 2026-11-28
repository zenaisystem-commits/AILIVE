import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWorkshopAction,applyWorkshopEvent,validateWorkshop,workshopOnDuty} from '../dist/core/domain-workshop.js';
import {WORKSHOP_BLUEPRINT_ID,buildingProductionStations} from '../dist/core/construction-catalog.js';
import {projectWorkCapabilities,prepareWorkAction,verifyWorkOutcome,verifyWorkReceipt} from './work-capabilities.mjs';

function fixture({stock=6,built=true,position='workstation'}={}){
 const structure={id:'atelier-1',blueprintId:WORKSHOP_BLUEPRINT_ID,
  footprint:{x:52,y:35,w:6,h:4},storage:{id:'workshop-shelf',title:'Shelf',contextId:'park',x:54,y:36,kind:'SHED',ownerKind:'COMMUNITY',ownerId:null}};
 const station=buildingProductionStations([structure])[0];
 const actor={id:'nora',kind:'NPC',contextId:'park'};
 const s={version:22,simMinute:100,people:{nora:actor,tim:{...actor,id:'tim'}},
  construction:{structures:built?{'atelier-1':structure}:{}},
  localSpace:{positions:{nora:{tile:position==='workstation'?{x:station.x,y:station.y}:{x:42,y:5},goal:null},tim:{tile:{x:10,y:2},goal:null}}},
  scheduler:{agents:{nora:{transit:null},tim:{transit:null}}},
  property:{schemaVersion:1,profileId:'house-at-courtyard-property-v1',
   storages:{'workshop-shelf':structure.storage},items:{candles:{id:'candles',kind:'candle',title:'Kerzen',quantity:stock,unit:'Stück',condition:'GOOD',
    owner:{kind:'COMMUNITY',id:null},location:{kind:'STORAGE',id:'workshop-shelf'},access:'COMMUNITY'}},history:[]}};
 const world={frame:()=>({worldVersion:s.version,simMinute:s.simMinute,residents:[{id:'nora'},{id:'tim'}]}),
  propertyState:()=>structuredClone(s.property),constructionState:()=>s.construction,
  gardenState:()=>null,livelihoodState:()=>null};
 const issue=action=>{const change=prepareWorkshopAction(s,{actorId:'nora',...action});
  applyWorkshopEvent(s,change.type,change.payload);s.version++;return change;};
 return {s,world,station,issue};
}
const recipeId='assembly:candle-set',jobId='craft-test-candle-set-001';

test('workshop action requires a completed registered building, material and actual attendance',()=>{
 for(const [settings,error] of [
  [{built:false},'WORKSHOP_NOT_BUILT'],[{stock:1},'WORKSHOP_MATERIALS_MISSING'],
  [{position:'elsewhere'},'WORKSHOP_NOT_AT_STATION']]){
  const f=fixture(settings);
  assert.throws(()=>f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId}),e=>e.code===error);
  assert.deepEqual(f.s.property.workshop,undefined);
 }
});

test('work order reserves materials and one workshop; no immediate goods appear',()=>{
 const f=fixture();const before=structuredClone(f.s.property.items);
 const action=prepareWorkAction(f.world,{source:'workshop',actorId:'nora',operation:'START',
  siteId:'workshop:atelier-1',recipeId,jobId});
 assert.equal(action.authority,'WORLDSTORE_REVALIDATION_REQUIRED');
 f.issue(action.action);
 assert.equal(workshopOnDuty(f.s,'nora'),true);
 assert.deepEqual(f.s.property.items,before,'starting a job does not mint or consume anything');
 assert.equal(verifyWorkOutcome(f.world,{source:'workshop',receiptId:`workshop:${jobId}`,actorId:'nora',phase:'COMPLETED'}).status,'NOT_IN_ACTIVE_HISTORY');
 assert.throws(()=>f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId:'craft-second-00000001'}),e=>e.code==='WORKSHOP_BUSY');
 assert.throws(()=>f.issue({type:'WORKSHOP_COMPLETE',jobId}),e=>e.code==='WORKSHOP_NOT_FINISHED');
 f.issue({type:'WORKSHOP_CANCEL',jobId});
 assert.equal(workshopOnDuty(f.s,'nora'),false);
 assert.equal(f.s.property.items.candles.quantity,6);
});

test('an interrupted worker can release their order away from the station',()=>{
 const f=fixture();
 f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId});
 f.s.localSpace.positions.nora.tile={x:42,y:5};
 assert.throws(()=>prepareWorkshopAction(f.s,{type:'WORKSHOP_CANCEL',actorId:'tim',jobId}),
  e=>e.code==='WORKSHOP_JOB_NOT_FOUND');
 f.issue({type:'WORKSHOP_CANCEL',jobId});
 assert.equal(workshopOnDuty(f.s,'nora'),false);
 assert.deepEqual(f.s.property.workshop.jobs,{});
 assert.equal(f.s.property.items.candles.quantity,6);
});

test('one actual work minute per minute; interruption and restart projection remain consistent',()=>{
 const f=fixture();f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId});
 for(let minute=0;minute<3;minute++){
  f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});
  assert.throws(()=>f.issue({type:'WORKSHOP_WORK_MINUTE',jobId}),e=>e.code==='WORKSHOP_MINUTE_UNAVAILABLE');
 }
 const persisted=structuredClone(f.s);
 f.s.simMinute+=5;
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,3,'waiting does not produce free work');
 f.s.localSpace.positions.nora.tile={x:42,y:5};
 assert.throws(()=>f.issue({type:'WORKSHOP_WORK_MINUTE',jobId}),e=>e.code==='WORKSHOP_NOT_AT_STATION');
 Object.assign(f.s,structuredClone(persisted));
 for(let minute=0;minute<3;minute++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});}
 assert.equal(f.s.property.workshop.jobs[jobId].workedMinutes,6);
 validateWorkshop(f.s);
});

test('real input consumption, created owned product, receipt and shared work projection',()=>{
 const f=fixture();const before=projectWorkCapabilities(f.world);
 f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId});
 for(let i=0;i<6;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});}
 f.issue({type:'WORKSHOP_COMPLETE',jobId});
 const after=projectWorkCapabilities(f.world);
 assert.equal(f.s.property.items.candles.quantity,4);
 const product=f.s.property.items[`made-${jobId}`];
 assert.equal(product.kind,'candle-set');
 assert.equal(product.location.id,'workshop-shelf');
 assert.deepEqual(product.owner,{kind:'COMMUNITY',id:null});
 assert.equal(after.orders.length,0);
 assert.equal(after.receipts.find(r=>r.source==='workshop')?.recipeId,recipeId);
 assert.equal(after.receipts.find(r=>r.source==='workshop')?.outputItemId,product.id);
 assert.equal(verifyWorkOutcome(f.world,{source:'workshop',receiptId:`workshop:${jobId}`,actorId:'nora',phase:'COMPLETED'}).status,'CONFIRMED');
 const receipt=f.s.property.workshop.receipts[0];
 assert.deepEqual(verifyWorkReceipt({recipe:after.recipes.find(r=>r.id===recipeId),
  before:{worldVersion:21,simMinute:100,stocks:{candle:6,'candle-set':0},receipts:[]},
  after:{worldVersion:f.s.version,simMinute:f.s.simMinute,stocks:{candle:4,'candle-set':1},
   receipts:[{id:receipt.id,recipeId,actorId:'nora',worldVersion:f.s.version}]},
  receipt:{id:receipt.id,recipeId,actorId:'nora',worldVersion:f.s.version,
   minute:receipt.minute,startedAt:receipt.startedAt,confirmedWorkMinutes:receipt.workedMinutes}}).verified,true);
 assert.equal(before.offers[0].status,'POTENTIAL');
 validateWorkshop(f.s);
 assert.throws(()=>f.issue({type:'WORKSHOP_COMPLETE',jobId}),e=>e.code==='WORKSHOP_JOB_NOT_FOUND');
});

test('the same recipe contract applies to arbitrary production-site IDs',()=>{
 const f=fixture();f.s.construction.structures['atelier-1'].id='craft-room-203';
 f.s.construction.structures={'craft-room-203':f.s.construction.structures['atelier-1']};
 f.issue({type:'WORKSHOP_START',structureId:'craft-room-203',recipeId,jobId});
 assert.equal(f.s.property.workshop.jobs[jobId].structureId,'craft-room-203');
 assert.equal(projectWorkCapabilities(f.world).orders[0].siteId,'workshop:craft-room-203');
});


test('one resident cannot reserve two built workshops at once',()=>{
 const f=fixture();
 f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId});
 const second={...structuredClone(f.s.construction.structures['atelier-1']),id:'atelier-2',
  footprint:{x:62,y:35,w:6,h:4},
  storage:{...f.s.construction.structures['atelier-1'].storage,id:'workshop-shelf-2',x:64,y:36}};
 f.s.construction.structures['atelier-2']=second;
 f.s.property.storages['workshop-shelf-2']=second.storage;
 const station2=buildingProductionStations([second])[0];
 f.s.localSpace.positions.nora.tile={x:station2.x,y:station2.y};
 assert.throws(()=>f.issue({type:'WORKSHOP_START',structureId:'atelier-2',recipeId,
  jobId:'craft-second-station-002'}),e=>e.code==='WORKSHOP_ACTOR_BUSY');
 assert.equal(Object.keys(f.s.property.workshop.jobs).length,1);
 validateWorkshop(f.s);
});

// AP04: the fixture uses a synthetic memory solely to exercise the actual
// domain rules. It is NOT evidence of a free world or a SQLite replay.
const studyRecord=({ownerId='nora',at=90,...overrides}={})=>({ownerId,kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'fixture:90',perceptionEventId:'fixture:91',contextId:'work',at,topic:'alltag:interesse:werkbank',entities:['landmark-evidence:v1','landmark:house-workbench'],...overrides});
function practice(f,records=[studyRecord()],ruleVersion=4){
 f.s.memory={config:{ruleVersion},byNpc:{nora:{records,beliefs:{}}},pending:[]};
 return {...f,start:()=>f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId,purpose:'PRACTICE'})};
}
test('practice requires own confirmed structured study; no V3, report, foreign or expired evidence',()=>{
 for(const [records,rule] of [[[],4],[[studyRecord({ownerId:'tim'})],4],[[studyRecord({knowledgeType:'REPORTED'})],4],[[studyRecord({entities:[]})],4],[[studyRecord({perceptionEventId:null})],4],[[studyRecord({at:101})],4],[[studyRecord({at:-3000})],4],[[studyRecord({contextId:'cafe'})],4],[[studyRecord()],3]]){
  const f=practice(fixture(),records,rule);
  assert.throws(f.start,e=>e.code==='WORKSHOP_PRACTICE_EVIDENCE_REQUIRED');
  assert.equal(f.s.property.workshop,undefined);
 }
});
test('practice is unpaid, uses the normal recipe and records the exact study cause once',()=>{
 const f=practice(fixture());const change=f.start();
 assert.equal(change.payload.job.studyEventId,'fixture:90');assert.equal(change.payload.job.purpose,'PRACTICE');
 assert.equal(f.s.property.items.candles.quantity,6);
 for(let i=0;i<6;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});}
 const completion=f.issue({type:'WORKSHOP_COMPLETE',jobId});
 assert.equal(f.s.property.items.candles.quantity,4);
 assert.equal(completion.payload.receipt.studyEventId,'fixture:90');assert.equal(completion.payload.receipt.purpose,'PRACTICE');
 assert.equal(completion.payload.receipt.workedMinutes,6);assert.equal('payCents' in completion.payload.receipt,false);
 assert.equal(f.s.property.items[completion.payload.receipt.outputId].owner.kind,'COMMUNITY');
 assert.equal(projectWorkCapabilities(f.world).receipts[0].purpose,'PRACTICE');validateWorkshop(f.s);
 assert.throws(()=>f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId:'craft-second-practice-0001',purpose:'PRACTICE'}),e=>e.code==='WORKSHOP_PRACTICE_ALREADY_COMPLETED');
});
test('practice is not permission to use a non-built station or private material',()=>{
 assert.throws(practice(fixture({built:false})).start,e=>e.code==='WORKSHOP_NOT_BUILT');
 assert.throws(practice(fixture({stock:1})).start,e=>e.code==='WORKSHOP_MATERIALS_MISSING');
 const f=practice(fixture());f.s.property.items.candles.owner={kind:'RESIDENT',id:'tim'};
 assert.throws(f.start,e=>e.code==='WORKSHOP_MATERIALS_MISSING');
});
test('practice cannot continue through urgent hunger; cancelling credits no product or wage',()=>{
 const f=practice(fixture());f.start();f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});
 f.s.life={residents:{nora:{hungerBase:90,atMinute:f.s.simMinute,inventory:{bread:0,apple:0}}}};
 f.s.simMinute++;
 assert.throws(()=>f.issue({type:'WORKSHOP_WORK_MINUTE',jobId}),e=>e.code==='WORKSHOP_PRACTICE_UNAVAILABLE');
 const cancelled=f.issue({type:'WORKSHOP_CANCEL',jobId});
 assert.equal(cancelled.payload.workedMinutes,1);assert.equal(cancelled.payload.studyEventId,'fixture:90');
 assert.equal(f.s.property.items.candles.quantity,6);assert.equal(f.s.property.workshop.receipts.length,0);
 assert.equal(workshopOnDuty(f.s,'nora'),false);validateWorkshop(f.s);
});

test('verified practice success and cancellation produce private actor-bound memories, legacy production does not',async()=>{
 const {queueExperience,nextMemoryChange}=await import('../dist/core/domain-memory.js');
 const f=practice(fixture());f.s.worldId='fixture';f.start();
 for(let i=0;i<6;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});}
 const completed=f.issue({type:'WORKSHOP_COMPLETE',jobId});
 queueExperience(f.s,f.s,{...completed,eventId:'fixture:200'});
 assert.equal(f.s.memory.pending[0].draft.outcome,'COMPLETED');
 assert.equal(f.s.memory.pending[0].draft.topic,`alltag:praxis:${recipeId}`);
 assert.deepEqual(f.s.memory.pending[0].draft.evidenceIds,['fixture:200']);
 assert.deepEqual(nextMemoryChange(f.s).affectedIds,['nora']);assert.equal(nextMemoryChange(f.s).visibility,'PRIVATE');
 const g=practice(fixture());g.s.worldId='fixture';g.start();const cancelled=g.issue({type:'WORKSHOP_CANCEL',jobId});
 queueExperience(g.s,g.s,{...cancelled,eventId:'fixture:201'});
 assert.equal(g.s.memory.pending[0].draft.outcome,'FAILED');assert.match(g.s.memory.pending[0].draft.summary,/abgebrochen/);
 const legacy=practice(fixture());legacy.s.worldId='fixture';legacy.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId});
 const legacyCancel=legacy.issue({type:'WORKSHOP_CANCEL',jobId});queueExperience(legacy.s,legacy.s,{...legacyCancel,eventId:'fixture:202'});
 assert.deepEqual(legacy.s.memory.pending,[]);
});

test('V2 voluntary practice learns from actual completion, freezes duration and caps repetition',()=>{
 const f=practice(fixture({stock:10}));
 const start=id=>f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId:id,purpose:'PRACTICE',practiceVersion:2});
 const finish=(id,n)=>{
  for(let i=0;i<n;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId:id});}
  assert.throws(()=>f.issue({type:'WORKSHOP_WORK_MINUTE',jobId:id}),e=>e.code==='WORKSHOP_MINUTE_UNAVAILABLE');
  f.issue({type:'WORKSHOP_COMPLETE',jobId:id});validateWorkshop(f.s);
 };
 assert.equal(start(jobId).payload.job.requiredMinutes,6);finish(jobId,6);
 const second='craft-test-practice-second';
 assert.throws(()=>start(second),e=>e.code==='WORKSHOP_PRACTICE_LIMIT');
 f.s.simMinute+=179;assert.throws(()=>start(second),e=>e.code==='WORKSHOP_PRACTICE_LIMIT');
 f.s.simMinute++;
 assert.equal(start(second).payload.job.requiredMinutes,5);
 assert.equal(projectWorkCapabilities(f.world).orders[0].requiredMinutes,5);
 for(let i=0;i<4;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId:second});}
 assert.throws(()=>f.issue({type:'WORKSHOP_COMPLETE',jobId:second}),e=>e.code==='WORKSHOP_NOT_FINISHED');
 finish(second,1);
 f.s.simMinute+=180;
 const third='craft-test-practice-third';assert.equal(start(third).payload.job.requiredMinutes,5);finish(third,5);
 f.s.simMinute+=180;assert.throws(()=>start('craft-test-practice-fourth'),e=>e.code==='WORKSHOP_PRACTICE_LIMIT');
 assert.deepEqual(f.s.property.workshop.receipts.map(r=>r.workedMinutes),[6,5,5]);
 assert.equal(f.s.property.items.candles.quantity,4);
 assert.equal(projectWorkCapabilities(f.world).receipts.find(r=>r.id===`workshop:${second}`).requiredMinutes,5);
 const tampered=structuredClone(f.s);tampered.property.workshop.receipts[1].requiredMinutes=4;tampered.property.workshop.receipts[1].workedMinutes=4;
 assert.throws(()=>validateWorkshop(tampered),e=>e.code==='WORKSHOP_RECEIPT_INVALID');
});

test('V2 can reuse a historical V1 voluntary completion without modifying it; ordinary work stays six minutes',()=>{
 const f=practice(fixture({stock:8}));f.start();
 for(let i=0;i<6;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});}f.issue({type:'WORKSHOP_COMPLETE',jobId});
 const historical=structuredClone(f.s.property.workshop.receipts[0]);f.s.simMinute+=180;
 const second='craft-practice-v2-after-v1';
 const start=f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId:second,purpose:'PRACTICE',practiceVersion:2});
 assert.equal(start.payload.job.requiredMinutes,5);f.issue({type:'WORKSHOP_CANCEL',jobId:second});
 const ordinary='craft-ordinary-after-practice';f.issue({type:'WORKSHOP_START',structureId:'atelier-1',recipeId,jobId:ordinary});
 assert.equal(projectWorkCapabilities(f.world).orders[0].requiredMinutes,6);assert.deepEqual(f.s.property.workshop.receipts[0],historical);validateWorkshop(f.s);
});

// AP06b: no construction ledger, no remote input, no wage or private stock.
function houseFixture(){
 const f=practice(fixture({built:false}));
 f.s.construction=undefined;
 f.s.localSpace.config={autonomy:{landmarks:[{id:'house-workbench',contextId:'work',x:10,y:5}]}};
 f.s.people.nora.contextId='work';f.s.localSpace.positions.nora.tile={x:10,y:5};
 f.s.property.storages['house-cabinet']={id:'house-cabinet',kind:'CABINET',ownerKind:'COMMUNITY',ownerId:null,contextId:'cafe',x:4,y:4};
 f.s.property.items.candles.location={kind:'STORAGE',id:'house-cabinet'};
 f.s.property.items.candles.quantity=2;
 return f;
}
const startHouse={type:'WORKSHOP_START',structureId:'house-workbench',recipeId,jobId,purpose:'PRACTICE',practiceVersion:2};
test('home workbench requires V2 practice, actual attendance, and an exact owned community batch in actor hands',()=>{
 const f=houseFixture();
 assert.throws(()=>f.issue({...startHouse,purpose:undefined,practiceVersion:undefined}),e=>e.code==='WORKSHOP_INVALID_ACTION');
 assert.throws(()=>f.issue({type:'WORKSHOP_START',structureId:'house-workbench',recipeId,jobId}),e=>e.code==='WORKSHOP_RECIPE_UNAVAILABLE');
 assert.throws(()=>f.issue(startHouse),e=>e.code==='WORKSHOP_MATERIALS_MISSING');
 const candles=f.s.property.items.candles;candles.location={kind:'CARRIED',id:'tim'};
 assert.throws(()=>f.issue(startHouse),e=>e.code==='WORKSHOP_MATERIALS_MISSING');
 candles.location.id='nora';candles.owner={kind:'RESIDENT',id:'tim'};
 assert.throws(()=>f.issue(startHouse),e=>e.code==='WORKSHOP_MATERIALS_MISSING');
 candles.owner={kind:'COMMUNITY',id:null};candles.quantity=3;
 assert.throws(()=>f.issue(startHouse),e=>e.code==='WORKSHOP_MATERIALS_MISSING');
 candles.quantity=2;f.s.localSpace.positions.nora.tile.x=11;
 assert.throws(()=>f.issue(startHouse),e=>e.code==='WORKSHOP_NOT_AT_STATION');
 f.s.localSpace.positions.nora.tile.x=10;f.issue(startHouse);
 for(let i=0;i<6;i++){f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});}
 const {payload:{receipt,output}}=f.issue({type:'WORKSHOP_COMPLETE',jobId});
 assert.equal(candles.quantity,0);assert.deepEqual(output.location,{kind:'CARRIED',id:'nora'});
 assert.equal(output.owner.kind,'COMMUNITY');assert.equal(receipt.structureId,'house-workbench');
 assert.equal(f.s.property.items[output.id].quantity,1);validateWorkshop(f.s);
 assert.throws(()=>f.issue({type:'WORKSHOP_COMPLETE',jobId}),e=>e.code==='WORKSHOP_JOB_NOT_FOUND');
});
test('home practice cancellation leaves carried inputs untouched and produces no output',()=>{
 const f=houseFixture(),candles=f.s.property.items.candles;candles.location={kind:'CARRIED',id:'nora'};
 f.issue(startHouse);f.s.simMinute++;f.issue({type:'WORKSHOP_WORK_MINUTE',jobId});
 f.issue({type:'WORKSHOP_CANCEL',jobId});assert.equal(candles.quantity,2);assert.equal(candles.location.kind,'CARRIED');
 assert.equal(f.s.property.workshop.receipts.length,0);validateWorkshop(f.s);
});

// QA7: use the actual live command entry, not the historical receipt preparer.
// A fixture builds the ordinary workshop state and applies genuine domain changes.
import {prepareDomainAction} from '../dist/core/domain-v2.js';
import {applyLivelihoodEvent} from '../dist/core/domain-livelihood.js';
import {applyOfficeWorkEvent} from '../dist/core/domain-office-work.js';
const officeOrder='job-12345678-1234-1234-1234-123456789012';
function overlappingWorkFixture(){
 const f=fixture();
 f.s.household={balanceCents:60000};
 f.s.localSpace.config={schemaVersion:9,blocked:[],autonomy:{landmarks:[{id:'desk-one',x:10,y:2}]}};
 f.s.scheduler.enabled=true;
 const dispatch=a=>{
  const e=prepareDomainAction(f.s,a);
  if(e.type.startsWith('Livelihood'))applyLivelihoodEvent(f.s,e.type,e.payload);
  else if(e.type.startsWith('OfficeWork'))applyOfficeWorkEvent(f.s,e.type,e.payload);
  else applyWorkshopEvent(f.s,e.type,e.payload);
  f.s.version++;return e;
 };
 dispatch({type:'LIVELIHOOD_OPEN',actorId:'world'});
 return {...f,dispatch};
}
const commission=(actorId='nora')=>({type:'LIVELIHOOD_ACCEPT',actorId});
const office=(personId='nora')=>({type:'OFFICE_WORK_RESERVE',actorId:'world',personId,orderId:officeOrder,stage:'QUEUED',stationId:'desk-one',requiredMinutes:5});
const workshop={type:'WORKSHOP_START',actorId:'nora',structureId:'atelier-1',recipeId,jobId};
const conflict=(f,action)=>{
 const before=structuredClone(f.s);
 assert.throws(()=>f.dispatch(action),e=>e.code==='ACTION_BUSY');
 assert.deepEqual(f.s,before,'rejection must not reserve money, work or stock');
};
test('QA7: an active workshop order excludes a new commission for that actor, not other actors',()=>{
 const f=overlappingWorkFixture();f.dispatch(workshop);conflict(f,commission());
 assert.equal(f.dispatch(commission('tim')).type,'LivelihoodAcceptedV1');
 f.dispatch({type:'LIVELIHOOD_CANCEL',actorId:'world'});
 f.dispatch({type:'WORKSHOP_CANCEL',actorId:'nora',jobId});
 assert.equal(f.dispatch(commission()).type,'LivelihoodAcceptedV1');
});
test('QA7: an office lease and paid commission are mutually exclusive in both acquisition orders',()=>{
 const f=overlappingWorkFixture();f.dispatch(office());conflict(f,commission());
 f.dispatch({type:'OFFICE_WORK_RELEASE',actorId:'world',personId:'nora',orderId:officeOrder,outcome:'ABORT'});
 f.dispatch(commission());conflict(f,office());
 assert.equal(f.dispatch(office('tim')).type,'OfficeWorkReservedV1');
});
test('QA7: an office lease and an ordinary workshop order are mutually exclusive in both acquisition orders',()=>{
 const f=overlappingWorkFixture();f.dispatch(office());conflict(f,workshop);
 f.dispatch({type:'OFFICE_WORK_RELEASE',actorId:'world',personId:'nora',orderId:officeOrder,outcome:'ABORT'});
 f.dispatch(workshop);conflict(f,office());
 assert.equal(f.dispatch(office('tim')).type,'OfficeWorkReservedV1');
});
test('QA7: founder authorization does not override an existing work commitment and is not consumed by a rejection',()=>{
 const f=overlappingWorkFixture();f.dispatch(workshop);
 f.s.founderAuthority={ruleVersion:2,founderIds:['tim'],mandates:{tim:{EXTERNAL_WORK:200}}};
 const authorized=f.dispatch({type:'LIVELIHOOD_AUTHORIZE',actorId:'tim'}).payload.authorization;
 const claim={type:'LIVELIHOOD_CLAIM',actorId:'nora',authorizationId:authorized.id};
 conflict(f,claim);
 assert.deepEqual(f.s.livelihood.authorization,authorized);
 f.dispatch({type:'WORKSHOP_CANCEL',actorId:'nora',jobId});
 assert.equal(f.dispatch(claim).type,'LivelihoodClaimedV1');
});
