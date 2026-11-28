import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {listActorOpportunities,recallExplorationPlaces,recallWorkshopDiscovery} from './cognition-bridge.mjs';
import {recallResidentInterests} from './resident-interests.mjs';
import {chooseResidentGoalPilot} from './resident-goal-pilot.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
const people=['lea','mia','nora','jonas','sarah','tim'];
const config={port:0,seed:17,layoutRevision:'P07',goalPilotPersonIds:people,goalPilotGoalId:'OPEN',autoDevelopment:false,enableGovernance:false};
const roam=app=>app.world.cognitionState().intentLedger.recent.filter(x=>x.kind==='ROAM'&&x.stage==='CONFIRMED');
const tile=(app,id)=>app.world.frame().residents.find(x=>x.id===id)?.localTile;
test('OPEN: six residents choose among real goals, curiosity walks and journalled arrival survive cold restart', {timeout:90_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-explore-'));const opts={...config,databaseFile:join(dir,'world.sqlite')};let app;
 try{
  app=createSandboxServer(opts);app.advance(1);
  assert.ok(Object.values(app.world.cognitionState().intentLedger.pending).every(x=>x.kind==='PANTRY'),'initial hunger still wins');
  let pending;
  for(let i=0;i<120&&!pending;i++){
   app.advance(1);pending=Object.values(app.world.cognitionState().intentLedger.pending).find(x=>x.kind==='ROAM');
  }
  assert.ok(pending,'no autonomous curiosity intent');assert.match(pending.traceId,/^goalpilot_/);
  assert.equal(roam(app).some(x=>x.traceId===pending.traceId),false);
  const before=app.world.verify(),frame=app.world.frame();
  const {traceId,personId,kind,target,partnerId,food}=pending;
  assert.throws(()=>app.world.cognitionControl({idempotencyKey:'cognition-control-fake-exploration',expectedVersion:frame.worldVersion,
   action:{type:'COGNITION_INTENT',change:{traceId,personId,kind,target,partnerId,food,stage:'CONFIRMED',reason:'EXPLORATION_ARRIVAL_V1',evidenceVersion:frame.worldVersion}}}),/COGNITION_EXPLORATION_EVIDENCE_DENIED/);
  assert.deepEqual(app.world.verify(),before);await app.stop();app=null;
  app=createSandboxServer(opts);assert.deepEqual(app.world.verify(),before);assert.deepEqual(app.world.frame(),frame);
  assert.deepEqual(app.world.cognitionState().intentLedger.pending[pending.personId],pending);
  let arrival;
  for(let i=0;i<35&&!arrival;i++){app.advance(1);arrival=roam(app).find(x=>x.traceId===pending.traceId);}
  assert.ok(arrival,'route not confirmed');assert.equal(arrival.reason,'EXPLORATION_ARRIVAL_V1');assert.deepEqual(tile(app,arrival.personId),arrival.target);
  assert.ok(arrival.evidenceVersion>pending.createdVersion);
  const topic=`alltag:erkundung:${arrival.target.x}:${arrival.target.y}`;
  const recall=(id)=>app.world.npc(id).recall({query:'erkundung',limit:32,includeUnconfirmed:false}).map(r=>r.memory).filter(m=>m.topic===topic);
  const memories=recall(arrival.personId);
  assert.equal(memories.length,1);assert.equal(memories[0].ownerId,arrival.personId);
  assert.equal(memories[0].knowledgeType,'EXPERIENCED');assert.equal(memories[0].sensitivity,'PRIVATE');
  assert.ok(memories[0].sourceEventId);assert.ok(memories[0].perceptionEventId);assert.deepEqual(memories[0].propositions,[]);
  assert.match(memories[0].summary,/Ich war bei/);
  for(const id of people.filter(x=>x!==arrival.personId))assert.deepEqual(recall(id),[]);
  const final=app.world.verify(),ledger=app.world.cognitionState().intentLedger;await app.stop();app=null;
  app=createSandboxServer(opts);assert.deepEqual(app.world.verify(),final);assert.deepEqual(app.world.cognitionState().intentLedger,ledger);assert.deepEqual(recall(arrival.personId),memories);
  const remembered=recallExplorationPlaces(app.world.npc(arrival.personId),arrival.personId,app.world.frame().simMinute);
  assert.ok(remembered.some(t=>t.x===arrival.target.x&&t.y===arrival.target.y),'actual recall reaches the exploration memory projection');
  for(const id of people.filter(x=>x!==arrival.personId))assert.deepEqual(recallExplorationPlaces(app.world.npc(id),id,app.world.frame().simMinute),[]);
  const standard=listActorOpportunities(app.world,HOUSE_LAYOUT,arrival.personId);
  assert.ok(standard.choices.every(c=>!('rememberedPlaces' in c)),'private locations are not added to the standard opportunity projection');
  console.log(JSON.stringify({seed:17,personId:arrival.personId,registeredAt:pending.simMinute,arrivedAt:arrival.updatedAt,target:arrival.target,evidenceVersion:arrival.evidenceVersion,memory:memories[0].summary,source:memories[0].sourceEventId,restarted:true}));
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

for(const memoryRuleVersion of [3,4])test(`controlled workshop sight changes an OPEN goal; automatic real commission completes and cold-replays (memory V${memoryRuleVersion})`, {timeout:90_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-discovery-practice-'));
 const opts={port:0,seed:17,layoutRevision:'P07',databaseFile:join(dir,'world.sqlite'),autoDevelopment:false,enableGovernance:false,waterSupply:false,memoryRuleVersion};
 const id='nora',target={x:69,y:9},traceId='goalpilot_controlled_discovery';let app;
 const w=()=>app.world,frame=()=>w().frame(),actor=()=>frame().residents.find(x=>x.id===id);
 const submit=(person,action)=>w().npc(person).submit({expectedVersion:frame().worldVersion,idempotencyKey:`practice-${person}-${frame().worldVersion}`,action:{actorId:person,...action}});
 const tick=()=>w().advance({expectedVersion:frame().worldVersion,minutes:1,idempotencyKey:`practice-clock-${frame().worldVersion}`},{includeSnapshot:false});
 function move(x,y){for(let i=0;i<130;i++){const p=actor();if(!p.localGoal&&!p.transit&&p.localTile?.x===x&&p.localTile?.y===y)return;
  if(!p.localGoal&&!p.transit)submit(id,{type:'MOVE_LOCAL',x,y});tick();}assert.fail('controlled approach not reached');}
 function plan(discovery){const f=frame(),needs=w().careState().needs[id];const offers=listActorOpportunities(w(),HOUSE_LAYOUT,id,{includeExplorationTargets:true,includeDiscoveryPractice:discovery});
  return chooseResidentGoalPilot({opportunities:offers,actor:{id,hunger:w().lifeState().hunger[id],...needs},simMinute:f.simMinute,recentOutcomes:w().cognitionState().intentLedger?.recent??[]},{includeExploration:true});}
 try{
  app=createSandboxServer(opts);
  // Controlled, canonical setup: real purchase, toilet, meal and path. No injected memories, skill, money or work receipts.
  submit('lea',{type:'HOUSEHOLD_ORDER',food:'bread',quantity:12});
  submit(id,{type:'CARE_RESERVE',kind:'TOILET',roomId:'shared-bath'});move(27,28);submit(id,{type:'CARE_START',kind:'TOILET'});
  for(let j=0;j<3;j++){tick();w().observeCare({idempotencyKey:`house-care-practice-${frame().worldVersion}`,expectedVersion:frame().worldVersion,personId:id});}
  submit(id,{type:'CARE_FINISH'});move(38,5);submit(id,{type:'LIFE_TAKE',food:'bread',receiptId:'food-practice-take'});
  submit(id,{type:'LIFE_EAT',food:'bread',receiptId:'food-practice-eat'});move(69,10);
  assert.equal(recallWorkshopDiscovery(w().npc(id),HOUSE_LAYOUT,id,frame().simMinute),null);
  const reg=app.intents.register(w(),HOUSE_LAYOUT,{kind:'ROAM',personId:id,traceId,target});assert.equal(reg.accepted,true);
  submit(id,{type:'MOVE_LOCAL',...target});app.intents.settle(reg.intent,'ACTIVE','MOVE_REQUESTED');
  tick();app.intents.reconcile(w(),HOUSE_LAYOUT);
  const arrival=w().cognitionState().intentLedger.recent.find(x=>x.traceId===traceId&&x.stage==='CONFIRMED');assert.ok(arrival);
  assert.equal(arrival.reason,'EXPLORATION_ARRIVAL_V1');assert.deepEqual(actor().localTile,target);
  const memory=w().npc(id).recall({query:'erkundung',limit:32,includeUnconfirmed:false}).map(r=>r.memory).find(m=>m.topic==='alltag:erkundung:69:9');
  assert.match(memory.summary,/Sichtbare Orientierungspunkte: house-workbench\./);
  assert.equal(memory.entities.includes('landmark:house-workbench'),memoryRuleVersion===4);
  assert.equal(memory.entities.includes('landmark-evidence:v1'),memoryRuleVersion===4);assert.deepEqual(recallWorkshopDiscovery(w().npc(id),HOUSE_LAYOUT,id,frame().simMinute),{at:arrival.updatedAt});
  for(const other of people.filter(x=>x!==id))assert.equal(recallWorkshopDiscovery(w().npc(other),HOUSE_LAYOUT,other,frame().simMinute),null);
  // Same real state and offers, just the discovery preference removed vs included. This is a choice ablation, not two executed work runs.
  assert.notEqual(plan(false).goalId,'EARN');const learned=plan(true);assert.equal(learned.goalId,'EARN');assert.ok(learned.proposal.reasonCodes.includes('DISCOVERED_WORK_OPPORTUNITY'));
  assert.equal(listActorOpportunities(w(),HOUSE_LAYOUT,id).choices.some(c=>'discoveryPractice' in c),false);
  const proof=w().verify();const earnedBefore=w().livelihoodState().earnedCents;await app.stop();app=null;
  assert.throws(()=>createSandboxServer({...opts,memoryRuleVersion:memoryRuleVersion===4?3:4}),/MEMORY_RULE_TRANSITION_REQUIRES_APPROVAL/);
  const studyOpts={...opts,databaseFile:join(dir,'study.sqlite')};copyFileSync(opts.databaseFile,studyOpts.databaseFile);
  app=createSandboxServer({...opts,goalPilotPersonIds:[id],goalPilotGoalId:'OPEN'});assert.deepEqual(w().verify(),proof);
  let done;for(let i=0;i<90&&!done;i++){app.advance(1);done=w().cognitionState().intentLedger.recent.find(x=>x.kind==='WORK'&&x.personId===id&&x.stage==='CONFIRMED');}
  assert.ok(done,'automatic practice did not finish');assert.equal(done.reason,'COMMISSION_PAID');assert.match(done.traceId,/^goalpilot_/);
  const receipt=w().livelihoodState().completed.find(r=>r.actorId===id&&r.acceptedAt>=arrival.updatedAt);
  assert.ok(receipt);assert.equal(receipt.creditedMinutes,25);assert.equal(receipt.payCents,2400);assert.equal(w().livelihoodState().earnedCents,earnedBefore+2400);
  assert.equal(recallWorkshopDiscovery(w().npc(id),HOUSE_LAYOUT,id,frame().simMinute),null,'completed work closes this discovery motivation');
  const final=w().verify(),ledger=w().cognitionState().intentLedger;await app.stop();app=null;
  app=createSandboxServer({...opts,memoryRuleVersion:undefined});assert.deepEqual(w().verify(),final);assert.deepEqual(w().cognitionState().intentLedger,ledger);
  assert.ok(w().livelihoodState().completed.some(r=>r.id===receipt.id));
  console.log(JSON.stringify({controlledDiscovery:true,actor:id,arrival:arrival.updatedAt,withoutDiscoveryGoal:'not EARN',withDiscoveryGoal:'EARN',workAccepted:receipt.acceptedAt,workCompleted:receipt.completedAt,creditedMinutes:receipt.creditedMinutes,payCents:receipt.payCents,restarted:true}));
  // Isolated second branch from the identical controlled discovery. Reserve
  // the actual commission for another resident by a real domain command;
  // Nora has no available paid WORK offer, but retains the remembered object.
  await app.stop();app=null;app=createSandboxServer(studyOpts);assert.deepEqual(w().verify(),proof);
  submit('mia',{type:'LIVELIHOOD_ACCEPT'});
  assert.equal(w().livelihoodState().active.actorId,'mia');
  const offers=listActorOpportunities(w(),HOUSE_LAYOUT,id,{includeExplorationTargets:true,includeDiscoveryPractice:true,includeStudy:true});
  assert.ok(offers.choices.some(c=>c.kind==='STUDY'));assert.ok(!offers.choices.some(c=>c.kind==='WORK'));
  assert.equal(chooseResidentGoalPilot({opportunities:offers,actor:{id,hunger:w().lifeState().hunger[id],...w().careState().needs[id]},simMinute:frame().simMinute,recentOutcomes:w().cognitionState().intentLedger.recent},{includeExploration:true}).goalId,'STUDY');
  const foreign={traceId:'goalpilot_foreign_study',personId:'mia',kind:'STUDY',target,food:null,partnerId:null,stage:'REGISTERED',reason:null,evidenceVersion:null};
  assert.throws(()=>w().cognitionControl({idempotencyKey:'cognition-control-study-foreign',expectedVersion:frame().worldVersion,action:{type:'COGNITION_INTENT',change:foreign}}),/COGNITION_STUDY_EVIDENCE_DENIED/);
  const beforeStudyReceipts=w().livelihoodState().completed.filter(r=>r.actorId===id).map(r=>r.id);
  await app.stop();app=null;app=createSandboxServer({...studyOpts,goalPilotPersonIds:[id],goalPilotGoalId:'OPEN'});
  let studying;for(let i=0;i<20&&!studying;i++){app.advance(1);const p=w().cognitionState().intentLedger.pending[id];if(p?.kind==='STUDY'&&p.reason==='STUDY_AT_OBJECT_V1')studying=p;}
  assert.ok(studying,'no autonomous study reached the actual object');assert.deepEqual(actor().localTile,target);
  const {traceId:studyTrace,personId,kind,target:studyTarget,partnerId,food}=studying;
  const fake={traceId:studyTrace,personId,kind,target:studyTarget,partnerId,food,...(studying.studyObjectId?{studyObjectId:studying.studyObjectId}:{}),stage:'CONFIRMED',reason:'STUDY_COMPLETED_V1',evidenceVersion:frame().worldVersion};
  const studyStart=w().verify();
  assert.throws(()=>w().cognitionControl({idempotencyKey:'cognition-control-study-premature',expectedVersion:frame().worldVersion,action:{type:'COGNITION_INTENT',change:fake}}),/COGNITION_STUDY_EVIDENCE_DENIED/);
  assert.throws(()=>w().cognitionControl({idempotencyKey:'cognition-control-study-same-minute',expectedVersion:frame().worldVersion,action:{type:'COGNITION_INTENT',change:{...fake,stage:'ACTIVE',reason:'STUDY_MINUTE_1_V1'}}}),/COGNITION_STUDY_EVIDENCE_DENIED/);
  assert.deepEqual(w().verify(),studyStart);
  await app.stop();app=null;app=createSandboxServer({...studyOpts,goalPilotPersonIds:[id],goalPilotGoalId:'OPEN'});
  assert.deepEqual(w().verify(),studyStart);assert.deepEqual(w().cognitionState().intentLedger.pending[id],studying);
  let studyDone;for(let i=0;i<8&&!studyDone;i++){app.advance(1);studyDone=w().cognitionState().intentLedger.recent.find(e=>e.traceId===studyTrace);}
  assert.ok(studyDone,'study did not finish');assert.equal(studyDone.stage,'CONFIRMED',JSON.stringify({studyDone,actor:actor(),needs:w().careState().needs[id],hunger:w().lifeState().hunger[id],supply:w().lifeState().supply.task,garden:w().gardenState().job}));assert.equal(studyDone.reason,'STUDY_COMPLETED_V1');
  assert.equal(studyDone.updatedAt-studying.updatedAt,3);assert.deepEqual(actor().localTile,target);
  assert.deepEqual(w().livelihoodState().completed.filter(r=>r.actorId===id).map(r=>r.id),beforeStudyReceipts,'study never credits paid work');
  const studyRecall=who=>w().npc(who).recall({query:'interesse werkbank',limit:32,includeUnconfirmed:false}).map(r=>r.memory).filter(m=>m.topic==='alltag:interesse:werkbank');
  const own=studyRecall(id);assert.equal(own.length,1);assert.equal(own[0].ownerId,id);assert.equal(own[0].knowledgeType,'EXPERIENCED');assert.equal(own[0].sensitivity,'PRIVATE');assert.ok(own[0].sourceEventId);assert.deepEqual(own[0].propositions,[]);assert.equal(own[0].entities.includes('landmark:house-workbench'),memoryRuleVersion===4);
  for(const other of people.filter(x=>x!==id))assert.deepEqual(studyRecall(other),[]);
  assert.ok(!listActorOpportunities(w(),HOUSE_LAYOUT,id,{includeStudy:true}).choices.some(c=>c.kind==='STUDY'),'do not repeat the same observation indefinitely');
  const studyFinal=w().verify();await app.stop();app=null;app=createSandboxServer(studyOpts);assert.deepEqual(w().verify(),studyFinal);assert.deepEqual(studyRecall(id),own);
  console.log(JSON.stringify({actor:id,controlledDiscovery:true,studyStart:studying.updatedAt,studyCompleted:studyDone.updatedAt,verifiedMinutes:3,paidReceiptsUnchanged:true,source:own[0].sourceEventId,restarted:true}));
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('memory V4: kitchen observation uses explicit identity, rejects object swap and survives SQLite restart',{timeout:90_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-kitchen-study-'));
 const opts={port:0,seed:17,layoutRevision:'P07',databaseFile:join(dir,'world.sqlite'),autoDevelopment:false,enableGovernance:false,waterSupply:false,memoryRuleVersion:4};
 const id='nora',target={x:38,y:5};let app;
 const w=()=>app.world,frame=()=>w().frame(),actor=()=>frame().residents.find(r=>r.id===id);
 const submit=(person,action)=>w().npc(person).submit({expectedVersion:frame().worldVersion,idempotencyKey:`kitchen-${person}-${frame().worldVersion}`,action:{actorId:person,...action}});
 const tick=()=>w().advance({expectedVersion:frame().worldVersion,minutes:1,idempotencyKey:`kitchen-clock-${frame().worldVersion}`},{includeSnapshot:false});
 function move(x,y){for(let i=0;i<130;i++){const p=actor();if(!p.localGoal&&!p.transit&&p.localTile?.x===x&&p.localTile?.y===y)return;
  if(!p.localGoal&&!p.transit)submit(id,{type:'MOVE_LOCAL',x,y});tick();}assert.fail('approach not reached');}
 try{
  app=createSandboxServer(opts);
  submit('lea',{type:'HOUSEHOLD_ORDER',food:'bread',quantity:12});
  submit(id,{type:'CARE_RESERVE',kind:'TOILET',roomId:'shared-bath'});move(27,28);submit(id,{type:'CARE_START',kind:'TOILET'});
  for(let i=0;i<3;i++){tick();w().observeCare({idempotencyKey:`house-care-kitchen-${frame().worldVersion}`,expectedVersion:frame().worldVersion,personId:id});}
  submit(id,{type:'CARE_FINISH'});move(38,5);submit(id,{type:'LIFE_TAKE',food:'bread',receiptId:'food-kitchen-take'});submit(id,{type:'LIFE_EAT',food:'bread',receiptId:'food-kitchen-eat'});move(39,5);
  const reg=app.intents.register(w(),HOUSE_LAYOUT,{kind:'ROAM',personId:id,traceId:'goalpilot_kitchen_discovery',target});assert.equal(reg.accepted,true);
  submit(id,{type:'MOVE_LOCAL',...target});app.intents.settle(reg.intent,'ACTIVE','MOVE_REQUESTED');tick();app.intents.reconcile(w(),HOUSE_LAYOUT);
  const readInterests=person=>recallResidentInterests(w().npc(person),person,frame().simMinute);
  assert.equal(readInterests(id)['house-pantry'].influence,0,'discovery is not a developed interest');
  const offers=listActorOpportunities(w(),HOUSE_LAYOUT,id,{includeStudy:true});
  const study=offers.choices.find(c=>c.kind==='STUDY');assert.equal(study?.studyObjectId,'house-pantry');
  const intent={kind:'STUDY',personId:id,traceId:'goalpilot_kitchen_study',target:study.studyTarget,studyObjectId:study.studyObjectId};
  assert.equal(app.intents.register(w(),HOUSE_LAYOUT,{...intent,studyObjectId:'house-reading'}).accepted,false);
  const accepted=app.intents.register(w(),HOUSE_LAYOUT,intent);assert.equal(accepted.accepted,true);
  app.intents.settle(accepted.intent,'ACTIVE','MOVE_REQUESTED');app.intents.reconcile(w(),HOUSE_LAYOUT);
  const pending=w().cognitionState().intentLedger.pending[id];assert.equal(pending?.reason,'STUDY_AT_OBJECT_V1');
  const change={traceId:pending.traceId,personId:id,kind:'STUDY',target:pending.target,partnerId:null,food:null,studyObjectId:'house-reading',stage:'ACTIVE',reason:'STUDY_MINUTE_1_V1',evidenceVersion:frame().worldVersion};
  const proof=w().verify();assert.throws(()=>w().cognitionControl({idempotencyKey:'cognition-control-kitchen-swap',expectedVersion:frame().worldVersion,action:{type:'COGNITION_INTENT',change}}),/COGNITION_INTENT_TRANSITION_DENIED/);assert.deepEqual(w().verify(),proof);
  await app.stop();app=null;app=createSandboxServer(opts);assert.deepEqual(w().verify(),proof);
  for(let i=0;i<3;i++){tick();app.intents.reconcile(w(),HOUSE_LAYOUT);}
  const done=w().cognitionState().intentLedger.recent.find(r=>r.traceId===intent.traceId);assert.equal(done?.stage,'CONFIRMED');assert.equal(done.studyObjectId,'house-pantry');
  const recall=()=>w().npc(id).recall({query:'interesse',limit:32,includeUnconfirmed:false}).map(r=>r.memory).filter(m=>m.topic==='alltag:interesse:house-pantry');
  const memory=recall();assert.equal(memory.length,1);assert.ok(memory[0].entities.includes('landmark:house-pantry'));assert.ok(!memory[0].entities.includes('landmark:house-workbench'));
  assert.ok(!listActorOpportunities(w(),HOUSE_LAYOUT,id,{includeStudy:true}).choices.some(c=>c.studyObjectId==='house-pantry'));
  const interests=readInterests(id);assert.ok(interests['house-pantry'].influence>0,'confirmed personal study contributes positive evidence');assert.equal(interests['house-pantry'].evidenceCount,1);assert.equal(interests['house-workbench'].influence,0);assert.equal(readInterests('tim')['house-pantry'].influence,0);
  const final=w().verify();await app.stop();app=null;app=createSandboxServer(opts);assert.deepEqual(w().verify(),final);assert.deepEqual(recall(),memory);assert.deepEqual(readInterests(id),interests);console.log(JSON.stringify({interestProjection:interests,restarted:true}));
  console.log(JSON.stringify({actor:id,object:done.studyObjectId,minutes:done.updatedAt-pending.updatedAt,objectSwapDenied:true,restarted:true}));
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
