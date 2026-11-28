import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {houseLayout} from './layout-registry.mjs';
import {projectWorkCapabilities} from './work-capabilities.mjs';
import {projectIndividualExperience} from './individual-experience-evidence.mjs';
import {reflectPracticeExperience} from './practice-reflection.mjs';
import {listActorOpportunities} from './cognition-bridge.mjs';

const TOKEN='p15-canonical-workshop-integration-123456';
/** Controlled discovery; automatic material transport, practice and return. No construction or direct production commands. */
test('V4 house practice: real study, carried material, physical output delivery and cold restart',
 {timeout:process.env.ALW_LONGITUDINAL_HOUSE_PRACTICE==='1'?480000:240000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'alw-ap05-practice-'));
  const databaseFile=join(root,'world.sqlite');
  let app=null,port;
  try{
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,seed:17,
    layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableHousePractice:true,enableWorkLearning:true});port=await app.start();
   const layout=houseLayout('P07').HOUSE_LAYOUT;
 const id='nora',target={x:69,y:9};
 const w=()=>app.world,frame=()=>w().frame(),actor=()=>frame().residents.find(r=>r.id===id);
 const submit=(person,action)=>w().npc(person).submit({expectedVersion:frame().worldVersion,idempotencyKey:`ap05-${person}-${frame().worldVersion}`,action:{actorId:person,...action}});
 const tick=()=>w().advance({expectedVersion:frame().worldVersion,minutes:1,idempotencyKey:`ap05-clock-${frame().worldVersion}`},{includeSnapshot:false});
 function move(x,y){for(let i=0;i<130;i++){const p=actor();if(!p.localGoal&&!p.transit&&p.localTile?.x===x&&p.localTile?.y===y)return;
  if(!p.localGoal&&!p.transit)submit(id,{type:'MOVE_LOCAL',x,y});tick();}assert.fail('approach not reached');}
  submit('lea',{type:'HOUSEHOLD_ORDER',food:'bread',quantity:12});
  submit(id,{type:'CARE_RESERVE',kind:'TOILET',roomId:'shared-bath'});move(27,28);submit(id,{type:'CARE_START',kind:'TOILET'});
  for(let i=0;i<3;i++){tick();w().observeCare({idempotencyKey:`house-care-ap05-${frame().worldVersion}`,expectedVersion:frame().worldVersion,personId:id});}
  submit(id,{type:'CARE_FINISH'});move(38,5);submit(id,{type:'LIFE_TAKE',food:'bread',receiptId:'food-ap05-take'});submit(id,{type:'LIFE_EAT',food:'bread',receiptId:'food-ap05-eat'});move(69,10);
  const reg=app.intents.register(w(),layout,{kind:'ROAM',personId:id,traceId:'goalpilot_ap05_discovery',target});assert.equal(reg.accepted,true);
  submit(id,{type:'MOVE_LOCAL',...target});app.intents.settle(reg.intent,'ACTIVE','MOVE_REQUESTED');tick();app.intents.reconcile(w(),layout);
  const offers=listActorOpportunities(w(),layout,id,{includeStudy:true});
  const study=offers.choices.find(c=>c.kind==='STUDY');assert.equal(study?.studyObjectId,'house-workbench');
  const intent={kind:'STUDY',personId:id,traceId:'goalpilot_ap05_study',target:study.studyTarget,studyObjectId:study.studyObjectId};
  assert.equal(app.intents.register(w(),layout,{...intent,studyObjectId:'house-reading'}).accepted,false);
  const accepted=app.intents.register(w(),layout,intent);assert.equal(accepted.accepted,true);
  app.intents.settle(accepted.intent,'ACTIVE','MOVE_REQUESTED');app.intents.reconcile(w(),layout);
  for(let i=0;i<3;i++){tick();app.intents.reconcile(w(),layout);}
  assert.equal(w().cognitionState().intentLedger.recent.find(r=>r.traceId===intent.traceId)?.stage,'CONFIRMED');
  const studyMemory=w().npc(id).recall({query:'interesse werkbank',limit:32,includeUnconfirmed:false}).map(r=>r.memory).find(m=>m.topic==='alltag:interesse:werkbank');assert.ok(studyMemory);
  console.log('study confirmed',frame().simMinute,studyMemory.sourceEventId);
  assert.equal(Object.keys(w().constructionState()?.structures??{}).length,0);
  assert.equal(frame().housePracticeStation.structureId,'house-workbench');
  const beforeStock=w().propertyState().items.candles.quantity;
  let receipt;
  for(let i=0;i<900;i++){
   receipt=w().propertyState().workshop?.receipts?.[0];
   if(receipt&&w().propertyState().items[receipt.outputId].location.kind==='STORAGE')break;
   app.advance(1);
  }
  assert.ok(receipt,'house practice must complete without construction');
  assert.equal(receipt.actorId,id);assert.equal(receipt.structureId,'house-workbench');
  assert.equal(receipt.studyEventId,studyMemory.sourceEventId);assert.equal(receipt.workedMinutes,6);
  const property=w().propertyState();
  assert.equal(property.items[receipt.outputId].location.id,'house-cabinet');
  assert.equal(property.items.candles.quantity,beforeStock-2);
  assert.equal(property.items[receipt.consumed[0].itemId].quantity,0);
  assert.equal(Object.keys(w().constructionState()?.structures??{}).length,0);
  assert.equal(projectWorkCapabilities(w()).receipts.find(r=>r.id===`workshop:${receipt.id}`).siteId,'workshop:house-workbench');
  const take=property.history.find(r=>r.kind==='TAKE'&&r.resultItemId===receipt.consumed[0].itemId);
  const stored=property.history.find(r=>r.kind==='STORE'&&r.itemId===receipt.outputId);
  assert.ok(take&&stored);assert.ok(take.minute<=receipt.startedAt&&stored.minute>=receipt.minute);
  console.log('house practice complete',receipt.minute,'stored',stored.minute);
  const reflect=personId=>{const f=frame();return reflectPracticeExperience(projectIndividualExperience({npc:w().npc(personId),personId,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion}));};
  const ownReflection=reflect(id);assert.equal(ownReflection.hypotheses.length,1);assert.equal(ownReflection.hypotheses[0].recipeId,receipt.recipeId);assert.equal(ownReflection.hypotheses[0].strategy,'KEEP_OPEN');assert.equal(ownReflection.hypotheses[0].certainty,'SINGLE_OBSERVATION');assert.deepEqual(reflect('mia').hypotheses,[]);
  console.log('canonical practice reflection',JSON.stringify(ownReflection));
  const before=w().verify(),beforeFrame=frame();
  await app.stop();app=null;
  app=createSandboxServer({port:0,databaseFile,token:TOKEN,layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableHousePractice:true,enableWorkLearning:true});port=await app.start();
  assert.deepEqual(w().verify(),before);assert.deepEqual(w().propertyState(),property);assert.deepEqual(frame(),beforeFrame);assert.deepEqual(reflect(id),ownReflection);
  app.advance(12);assert.equal(w().propertyState().workshop.receipts.length,1);
  // Opt-in longer observation for research; the standard integration contract
  // remains bounded. No manual actions, fabricated memories or relaxed caps.
  if(process.env.ALW_LONGITUDINAL_HOUSE_PRACTICE==='1'){
   let observed=0;
   while(observed<540&&w().propertyState().workshop.receipts.length<2){app.advance(1);observed++;}
   const receipts=w().propertyState().workshop.receipts,after=reflect(id);
   const completed=receipts.filter(r=>r.actorId===id&&r.recipeId===receipt.recipeId);
   assert.ok(completed.length>=1&&completed.length<=3);
   if(completed.length>=2){assert.ok(completed[1].startedAt>=completed[0].minute+180);assert.equal(completed[1].workedMinutes,5);}
   const beforeLong=w().verify(),other=reflect('mia');assert.deepEqual(other.hypotheses,[]);
   console.log('longitudinal house practice',JSON.stringify({observedMinutes:observed,receipts:completed,reflection:after,proof:beforeLong}));
   await app.stop();app=null;
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableHousePractice:true,enableWorkLearning:true});port=await app.start();
   assert.deepEqual(w().verify(),beforeLong);assert.deepEqual(reflect(id),after);assert.deepEqual(reflect('mia'),other);
  }
  }finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}
 });
