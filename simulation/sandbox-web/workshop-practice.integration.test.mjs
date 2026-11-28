import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {listConstructionChoices} from './construction-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {projectWorkCapabilities} from './work-capabilities.mjs';
import {rankWorkCandidatesByExperience} from './work-experience-policy.mjs';
import {listActorOpportunities} from './cognition-bridge.mjs';
import {WORKSHOP_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';

const TOKEN='p15-canonical-workshop-integration-123456';
/** Actual P07: supplier consent -> paid construction -> physical logistics ->
 * real six-minute fabrication -> strict SQLite replay. Controlled real discovery and construction setup; no injected state, no direct production commands. */
test('V4 personal practice: real study, built workshop, V1 replay and V2 repeated practice',
 {timeout:240000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'alw-ap05-practice-'));
  const databaseFile=join(root,'world.sqlite');
  let app=null,port,sequence=0;
  const send=async(path,fields)=>{
   const prefix=path.includes('/traders/propose')?'trade-propose':
    path.includes('/traders/vote')?'trade-vote':
    path.includes('/construction/propose')?'construction-propose':
    path.includes('/construction/vote')?'construction-vote':'construction-volunteer';
   const body={...fields,expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:`${prefix}-p15-${++sequence}-unique`};
   const response=await fetch(`http://127.0.0.1:${port}${path}`,{
    method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,
     'Content-Type':'application/json',Connection:'close'},body:JSON.stringify(body)});
   const result=await response.json();
   assert.equal(response.status,200,`${path}: ${JSON.stringify(result)}`);
   return result;
  };
  const vote=async(section,proposalId)=>{
   for(const actor of app.world.frame().residents)
    await send(`/api/settlement/${section}/vote`,{actorId:actor.id,proposalId,vote:'YES'});
  };
  try{
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,seed:17,
    layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',enableWorkLearning:true});port=await app.start();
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
   let supplierProposalId=null;
   for(let attempt=1;attempt<=5&&!supplierProposalId;attempt++){
    const proposal=await send('/api/settlement/traders/propose',
     {actorId:'lea',category:'building',attempt});
    await vote('traders',proposal.proposalId);
    const version=app.world.frame().worldVersion;
    app.world.npc('lea').submit({expectedVersion:version,
     idempotencyKey:`p15-workshop-supplier-${attempt}-unique`,
     action:{type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'lea',proposalId:proposal.proposalId}});
    app.advance(45);
    if(app.world.communityConsentState().supplierResponses[proposal.proposalId]?.outcome==='QUOTED')
     supplierProposalId=proposal.proposalId;
   }
   assert.ok(supplierProposalId,'no supplier was fabricated by the workshop pilot');
   const construction=await send('/api/settlement/construction/propose',
    {actorId:'lea',supplierProposalId,blueprintId:WORKSHOP_BLUEPRINT_ID,parcelId:'osthof'});
   await vote('construction',construction.proposalId);
   app.advance(2);
   let project=app.world.constructionState().project;
   app.advance(project.deliverAt-app.world.frame().simMinute);
   for(let i=0;i<1680;i++){
    project=app.world.constructionState().project;
    if(project.status==='COMPLETED')break;
    if(['MATERIALS_READY','PAUSED'].includes(project.status)){
     const option=listConstructionChoices(app.world,layout)
      .filter(c=>c.kind==='CONSTRUCTION_VOLUNTEER')
      .sort((a,b)=>a.steps-b.steps)[0];
     if(option)await send('/api/settlement/construction/volunteer',
      {actorId:option.personId,projectId:project.id});
    }
    app.advance(1);
   }
   assert.equal(app.world.constructionState().project.status,'COMPLETED',
    'real building must exist before a production opportunity');
   console.log('built',app.world.frame().simMinute);
   let receipt=null;
   for(let i=0;i<700;i++){
    receipt=app.world.propertyState().workshop?.receipts?.[0]??null;
    if(receipt)break;
    app.advance(1);
   }
   assert.ok(receipt,'physical supply and full workshop order must finish');
   assert.equal(receipt.actorId,'nora');
   assert.equal(receipt.purpose,'PRACTICE');assert.equal(receipt.studyEventId,studyMemory.sourceEventId);
   assert.equal(receipt.workedMinutes,6);
   assert.equal(receipt.recipeId,'assembly:candle-set');
   const property=app.world.propertyState(),output=property.items[receipt.outputId];
   assert.equal(output.kind,'candle-set');assert.equal(output.quantity,1);
   assert.equal(output.location.id,app.world.constructionState().structures[receipt.structureId].storage.id);
   const taken=property.history.filter(x=>x.kind==='TAKE'&&x.id.startsWith('prop-craft-supply-'));
   const stored=property.history.filter(x=>x.kind==='STORE'&&x.id.startsWith('prop-craft-store-'));
   assert.equal(taken.length,1);assert.equal(taken[0].quantity,2);
   assert.equal(stored.length,1);assert.equal(stored[0].itemId,taken[0].resultItemId);
   assert.ok(taken[0].before.quantity>=taken[0].quantity,
    'canonical pickup must prove enough physical source stock at the time');
   assert.ok(property.items.candles.quantity>=0,
    'normal day-to-day property use may change source stock independently');
   const recall=who=>app.world.npc(who).recall({query:'alltag:praxis:assembly:candle-set',limit:32,includeUnconfirmed:false}).map(r=>r.memory).filter(m=>m.topic==='alltag:praxis:assembly:candle-set');
   const memories=recall(id);assert.equal(memories.length,1);assert.equal(memories[0].sensitivity,'PRIVATE');assert.deepEqual(recall('mia'),[]);
   const ranking=enabled=>rankWorkCandidatesByExperience({candidates:[{actor:{id:'mia'},route:{steps:7}},{actor:{id},route:{steps:9}}],receipts:projectWorkCapabilities(app.world).receipts,source:'workshop',recipeId:receipt.recipeId,simMinute:frame().simMinute,enabled});
   const compare=enabled=>ranking(enabled)[0].actor.id;
   assert.equal(compare(false),'mia');assert.equal(compare(true),id);
   assert.deepEqual(ranking(true)[0].practiceEvidence.evidence,[{receiptId:`workshop:${receipt.id}`,minute:receipt.minute,kind:'VOLUNTARY',studyEventId:studyMemory.sourceEventId}]);
   assert.equal(ranking(true)[0].practiceEvidence.voluntaryCompleted,1);
   console.log('practice complete',frame().simMinute,receipt.id);
   const before=app.world.verify();
   await app.stop();app=null;
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,
    layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',enableWorkLearning:true});port=await app.start();
   assert.deepEqual(app.world.verify(),before,'cold replay must reproduce the identical journal');
   assert.deepEqual(app.world.propertyState(),property);assert.deepEqual(recall(id),memories);assert.equal(compare(true),id);
   app.advance(12);
   assert.equal(app.world.propertyState().workshop.receipts.length,1,'restart cannot duplicate output');
   const legacyJournal=app.world.verify();
   await app.stop();app=null;
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,
    layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableWorkLearning:true});port=await app.start();
   assert.deepEqual(app.world.verify(),legacyJournal);
   for(let i=0;i<800;i++){
    if(app.world.propertyState().workshop.receipts.length>=2)break;
    app.advance(1);
   }
   const second=app.world.propertyState().workshop.receipts[1];
   assert.ok(second,'V2 must complete a second physical practice batch');
   assert.equal(second.actorId,id);assert.equal(second.practiceVersion,2);
   assert.equal(second.requiredMinutes,5);assert.equal(second.workedMinutes,5);
   assert.ok(second.startedAt>=receipt.minute+180);
   assert.equal(second.consumed.reduce((n,c)=>n+c.quantity,0),2);
   assert.notEqual(second.outputId,receipt.outputId);
   assert.deepEqual(app.world.propertyState().workshop.receipts[0],receipt);
   console.log('second practice complete',app.world.frame().simMinute,second.id,second.workedMinutes);
   const learnedJournal=app.world.verify(),learnedProperty=app.world.propertyState();
   await app.stop();app=null;
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,
    layoutRevision:'P07',memoryRuleVersion:4,waterSupply:false,workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableWorkLearning:true});port=await app.start();
   assert.deepEqual(app.world.verify(),learnedJournal);assert.deepEqual(app.world.propertyState(),learnedProperty);
   app.advance(12);assert.equal(app.world.propertyState().workshop.receipts.length,2);

  }finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}
 });
