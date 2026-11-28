import {createWorkshopPort,createWorkContinuationPort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePropertyAction,applyPropertyEvent} from '../dist/core/domain-property.js';
import {prepareWorkshopAction,applyWorkshopEvent,validateWorkshop} from '../dist/core/domain-workshop.js';
import {WORKSHOP_BLUEPRINT_ID,buildingProductionStations} from '../dist/core/construction-catalog.js';
import {projectWorkshopInitiatives,dispatchWorkshopInitiatives} from './workshop-initiative-policy.mjs';
import {dispatchWorkContinuations} from './work-continuation-policy.mjs';
import {projectWorkCapabilities} from './work-capabilities.mjs';
import {rankWorkCandidatesByExperience} from './work-experience-policy.mjs';

function fixture({stock=6,existingOutput=0,reopened=null,structureId='atelier-test-02'}={}){
 const building={id:structureId,blueprintId:WORKSHOP_BLUEPRINT_ID,footprint:{x:24,y:34,w:6,h:4},wallTiles:[],
  storage:{id:`storage-${structureId}`,title:'Materialregal',kind:'SHED',contextId:'park',x:26,y:35,ownerKind:'COMMUNITY',ownerId:null}};
 const st=building.storage,station=buildingProductionStations([building])[0];
 const item=(id,kind,quantity,location)=>({id,kind,title:id,quantity,unit:'Stück',condition:'GOOD',
  owner:{kind:'COMMUNITY',id:null},location:{kind:'STORAGE',id:location},access:'COMMUNITY'});
 const state=reopened??{worldId:'house-am-hof-h7_p07',version:3,simMinute:90,
  people:{nora:{id:'nora',kind:'NPC',contextId:'park'}},
  localSpace:{positions:{nora:{tile:{x:4,y:4},goal:null}}},
  scheduler:{agents:{nora:{transit:null}}},construction:{structures:{[building.id]:building}},
  property:{schemaVersion:1,profileId:'house-at-courtyard-property-v1',
   storages:{'source-shelf':{id:'source-shelf',contextId:'park',x:4,y:4,kind:'CABINET',ownerKind:'COMMUNITY',ownerId:null},[st.id]:st},
   items:{candles:item('candles','candle',stock,'source-shelf'),...(existingOutput?{'ready-kit':item('ready-kit','candle-set',existingOutput,st.id)}:{})},history:[]}};
 let hunger=15,bladder=10,hygiene=95,submitted=[];
 const layout={width:70,height:60,obstacles:[],doors:[],privateRooms:[],regions:[{x:0,y:0,w:70,h:60,contextId:'park'}]};
 const world={
  frame:()=>({worldVersion:state.version,simMinute:state.simMinute,localDoors:{},externalVisitors:[],
   residents:[{id:'nora',name:'Nora',contextId:'park',activity:'WAIT',
    localTile:state.localSpace.positions.nora.tile,localGoal:state.localSpace.positions.nora.goal,transit:null}]}),
  localSpaceState:()=>({config:{width:layout.width,height:layout.height,blocked:[],zones:layout.regions,houseProfile:{layoutRevision:"ALW_OPEN_COMMONSPACE_PROPOSAL_P07",furnishingPhysics:1}}}),
  propertyState:()=>state.property,constructionState:()=>state.construction,
  lifeState:()=>({hunger:{nora:hunger}}),careState:()=>({needs:{nora:{bladder,hygiene}},rooms:{}}),
  gardenState:()=>null,livelihoodState:()=>null,waterState:()=>null,cognitionState:()=>null,
  furnishingUserBusy:()=>false,constructionWorkerOnDuty:()=>false,workshopWorkerOnDuty:()=>false,marketWorkerOnDuty:()=>false,civicGreenState:()=>null,furnishingState:()=>null,
  npc:()=>({recall:()=> (state.memory?.byNpc.nora.records??[]).map(memory=>({memory})),submit:({expectedVersion,idempotencyKey,action})=>{
   assert.equal(expectedVersion,state.version);
   assert.ok(typeof idempotencyKey==='string'&&idempotencyKey.length<=80);
   submitted.push(structuredClone(action));
   if(action.type==='MOVE_LOCAL'){state.localSpace.positions.nora.goal={x:action.x,y:action.y};}
   else if(action.type==='USE_LOCAL_DOOR'){}
   else {
    const change=action.type.startsWith('PROPERTY_')?
     preparePropertyAction(state,action):prepareWorkshopAction(state,action);
    if(change.type==='PropertyChangedV1')applyPropertyEvent(state,change.type,change.payload);
    else applyWorkshopEvent(state,change.type,change.payload);
   }
   state.version++;
  }})
 };
 const plans=()=>projectWorkshopInitiatives(world,layout,{personIds:['nora']});
 const dispatch=()=>dispatchWorkshopInitiatives(createWorkshopPort(world),layout,{personIds:['nora']});
 const arrive=()=>{
  const target=state.localSpace.positions.nora.goal;
  assert.ok(target,'a real route command is required first');
  state.localSpace.positions.nora.tile={...target};state.localSpace.positions.nora.goal=null;
  state.simMinute++;
 };
 return {state,st,station,layout,world,plans,dispatch,arrive,
  step:()=>{state.simMinute++;return dispatchWorkContinuations(createWorkContinuationPort(world),layout);},
  setNeeds:x=>{hunger=x.hunger??hunger;bladder=x.bladder??bladder;hygiene=x.hygiene??hygiene;},
  submitted:()=>submitted};
}

test('a material need becomes a physical, journalled supply before starting work',()=>{
 const f=fixture();
 assert.equal(f.plans()[0].status,'READY_TO_COLLECT');
 assert.equal(f.dispatch()[0].executed,true);
 assert.equal(f.state.property.items.candles.quantity,4,'only two needed items leave the source');
 const cargo=Object.values(f.state.property.items).find(i=>i.location.kind==='CARRIED');
 assert.equal(cargo.quantity,2);
 assert.equal(f.state.property.history[0].kind,'TAKE');
 assert.match(f.state.property.history[0].id,/^prop-craft-supply-/);
 assert.equal(f.plans()[0].status,'READY_TO_DELIVER_ROUTE');
 f.dispatch();f.arrive();
 assert.equal(f.plans()[0].status,'READY_TO_DELIVER');
 f.dispatch();
 assert.equal(f.state.property.items[cargo.id].location.id,f.st.id);
 assert.equal(f.state.property.history.at(-1).kind,'STORE');
 assert.equal(f.plans()[0].status,'READY_TO_START_ROUTE');
 f.dispatch();f.arrive();
 assert.equal(f.plans()[0].status,'READY_TO_START');
 f.dispatch();
 assert.equal(Object.keys(f.state.property.workshop.jobs).length,1);
 assert.equal(f.state.property.items.candles.quantity,4);
 for(let i=0;i<6;i++)f.step();
 dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout);
 assert.equal(f.state.property.workshop.receipts.length,1);
 assert.equal(f.state.property.workshop.receipts[0].consumed.reduce((n,x)=>n+x.quantity,0),2);
 // Only an actual completed domain receipt (not a prompt or remembered story)
 // is eligible as evidence for the opt-in worker-selection policy.
 const canonicalReceipts=projectWorkCapabilities(f.world).receipts.filter(r=>r.source==='workshop');
 assert.equal(canonicalReceipts.length,1);
 assert.equal(canonicalReceipts[0].recipeId,'assembly:candle-set');
 const available=[{actor:{id:'nora'},route:{steps:9}},{actor:{id:'mia'},route:{steps:7}}];
 const decision=enabled=>rankWorkCandidatesByExperience({candidates:available,receipts:canonicalReceipts,
  source:'workshop',recipeId:'assembly:candle-set',simMinute:f.state.simMinute,enabled})[0].actor.id;
 assert.equal(decision(false),'mia');
 assert.equal(decision(true),'nora','verified actual completion alters an otherwise eligible worker selection');

 assert.equal(Object.values(f.state.property.items).filter(x=>x.kind==='candle-set').reduce((n,x)=>n+x.quantity,0),1);
 assert.equal(f.plans()[0].status,'OUTPUT_TARGET_MET');
 assert.equal(f.dispatch()[0].executed,false,'no duplicate production');
 validateWorkshop(f.state);
});

test('carried material and unfinished work survive simulated cold reopen',()=>{
 const f=fixture({structureId:'maker-abc'});f.dispatch();
 const closed=structuredClone(f.state);
 const after=fixture({reopened:closed});
 assert.equal(after.plans()[0].status,'READY_TO_DELIVER_ROUTE');
 after.dispatch();after.arrive();after.dispatch();
 after.dispatch();after.arrive();after.dispatch();
 assert.equal(Object.keys(after.state.property.workshop.jobs).length,1);
 const resumed=fixture({reopened:structuredClone(after.state)});
 assert.equal(resumed.plans()[0].status,'ALREADY_ASSIGNED');
 for(let i=0;i<6;i++)resumed.step();
 dispatchWorkContinuations(createWorkContinuationPort(resumed.world),resumed.layout);
 assert.equal(resumed.state.property.workshop.receipts.length,1);
 validateWorkshop(resumed.state);
});

test('urgent needs block fresh elective supply and never create free stock',()=>{
 const f=fixture({stock:0});
 assert.equal(f.plans()[0].status,'MATERIAL_SOURCE_UNAVAILABLE');
 assert.equal(f.dispatch()[0].executed,false);
 const other=fixture();other.setNeeds({hunger:90});
 assert.equal(other.plans()[0].status,'NO_AVAILABLE_WORKER');
 assert.equal(other.state.property.history.length,0);
});

test('existing output suppresses unnecessary work and no buildings means no work',()=>{
 const f=fixture({existingOutput:1});
 assert.equal(f.plans()[0].status,'OUTPUT_TARGET_MET');
 delete f.state.construction.structures['atelier-test-02'];
 assert.deepEqual(f.plans(),[]);
 assert.deepEqual(projectWorkshopInitiatives(f.world,f.layout,{personIds:[]}),[]);
 assert.throws(()=>projectWorkshopInitiatives(f.world,f.layout,{personIds:['nora','nora']}),/INVALID_WORKSHOP_PILOT_ACTORS/);
});

test('unrelated carried items are never treated as workshop supply',()=>{
 const f=fixture();
 f.state.property.items['unrelated']={...structuredClone(f.state.property.items.candles),
  id:'unrelated',quantity:1,location:{kind:'CARRIED',id:'nora'}};
 assert.equal(f.plans()[0].status,'READY_TO_COLLECT');
});

test('two arbitrary workstations never steal or redirect one another\'s in-flight cargo',()=>{
 const f=fixture({structureId:'maker-zeta'});
 assert.equal(f.dispatch()[0].executed,true,'Zeta has reserved a real cargo pickup');
 const extra={...structuredClone(f.state.construction.structures['maker-zeta']),id:'maker-alpha',
  footprint:{x:38,y:34,w:6,h:4},
  storage:{...structuredClone(f.st),id:'storage-maker-alpha',x:40,y:35}};
 f.state.construction.structures[extra.id]=extra;
 f.state.property.storages[extra.storage.id]=extra.storage;
 const plans=f.plans();
 assert.equal(plans.find(x=>x.siteId==='workshop:maker-alpha').status,'NO_AVAILABLE_WORKER');
 assert.equal(plans.find(x=>x.siteId==='workshop:maker-zeta').status,'READY_TO_DELIVER_ROUTE');
 const dispatched=f.dispatch()[0];
 assert.equal(dispatched.siteId,'workshop:maker-zeta','delivery outranks another site offer');
 assert.equal(dispatched.personId,'nora');
});

test('generic logistics rejects invalid partial quantities before domain execution',async()=>{
 const {prepareLogisticsAction}=await import('./logistics-capabilities.mjs');
 const f=fixture();
 for(const quantity of [0,-1,7,1.5])assert.throws(()=>prepareLogisticsAction(f.world,{
  source:'property',actorId:'nora',operation:'TAKE',itemId:'candles',quantity,
  receiptId:'prop-craft-test-invalid-123456'}),/LOGISTICS_REQUEST/);
 const offer=prepareLogisticsAction(f.world,{source:'property',actorId:'nora',
  operation:'TAKE',itemId:'candles',quantity:2,receiptId:'prop-craft-test-valid-123456'});
 assert.equal(offer.action.quantity,2);
 assert.equal(offer.authority,'WORLDSTORE_REVALIDATION_REQUIRED');
 assert.equal(f.state.property.items.candles.quantity,6,'read-only preparation never removes stock');
});

test('practice mode does not collect material without own study; with evidence the existing logistics and completion run',()=>{
 const f=fixture(),options={personIds:['nora'],purpose:'PRACTICE'};
 const plans=()=>projectWorkshopInitiatives(f.world,f.layout,options);
 const dispatch=()=>dispatchWorkshopInitiatives(f.world,f.layout,options);
 assert.equal(plans()[0].status,'NO_INTERESTED_WORKER');assert.equal(dispatch()[0].executed,false);
 f.state.memory={config:{ruleVersion:4},byNpc:{nora:{records:[{ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'fixture:70',perceptionEventId:'fixture:71',contextId:'work',at:80,topic:'alltag:interesse:werkbank',entities:['landmark-evidence:v1','landmark:house-workbench']}]}}};
 assert.equal(plans()[0].status,'READY_TO_COLLECT');dispatch();dispatch();f.arrive();dispatch();dispatch();f.arrive();dispatch();
 assert.equal(Object.values(f.state.property.workshop.jobs)[0].purpose,'PRACTICE');
 for(let i=0;i<6;i++)f.step();dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout);
 assert.equal(f.state.property.workshop.receipts[0].purpose,'PRACTICE');
 assert.equal(f.state.property.workshop.receipts[0].studyEventId,'fixture:70');
 assert.equal(plans()[0].status,'NO_INTERESTED_WORKER');assert.equal(dispatch()[0].executed,false);
 validateWorkshop(f.state);
});

test('optional learning delays a voluntary retry but not the baseline or pending cargo delivery',()=>{
 const f=fixture();
 const study={ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'fixture:70',perceptionEventId:'fixture:71',contextId:'work',at:80,topic:'alltag:interesse:werkbank',entities:['landmark-evidence:v1','landmark:house-workbench']};
 const interrupted={...study,topic:'alltag:praxis:assembly:candle-set',outcome:'FAILED',at:89,sourceEventId:'fixture:72',perceptionEventId:'fixture:73'};
 f.state.memory={config:{ruleVersion:4},byNpc:{nora:{records:[study,interrupted]}}};
 const options={personIds:['nora'],purpose:'PRACTICE'};
 assert.equal(projectWorkshopInitiatives(f.world,f.layout,{...options,experienceLearning:false})[0].status,'READY_TO_COLLECT');
 assert.equal(projectWorkshopInitiatives(f.world,f.layout,{...options,experienceLearning:true})[0].status,'NO_INTERESTED_WORKER');
 dispatchWorkshopInitiatives(f.world,f.layout,options);
 assert.equal(projectWorkshopInitiatives(f.world,f.layout,{...options,experienceLearning:true})[0].status,'READY_TO_DELIVER_ROUTE');
 const next=fixture();next.state.memory=f.state.memory;next.state.simMinute=119;
 assert.equal(projectWorkshopInitiatives(next.world,next.layout,{...options,experienceLearning:true})[0].status,'READY_TO_COLLECT');
});

test('canonical recipe experience can alter material-source worker selection but never urgent needs',()=>{
 const f=fixture(),originalFrame=f.world.frame;
 f.world.frame=()=>{const frame=originalFrame();frame.residents[0].localTile={x:7,y:4};frame.residents.push({...frame.residents[0],id:'mia',localTile:{x:4,y:4}});return frame;};
 // A read-model fixture represents a prior successful batch no longer in stock.
 const structureId=Object.keys(f.state.construction.structures)[0];
 f.state.property.workshop={schemaVersion:1,jobs:{},receipts:[{id:'craft-old-success',actorId:'nora',structureId,recipeId:'assembly:candle-set',minute:80,outputId:'sold-previous-set',purpose:'PRACTICE',studyEventId:'fixture:70'}]};
 const choose=experienceLearning=>projectWorkshopInitiatives(f.world,f.layout,{personIds:['mia','nora'],experienceLearning})[0];
 assert.equal(choose(false).personId,'mia');
 const learned=choose(true);assert.equal(learned.personId,'nora');assert.equal(learned.practiceEvidence.voluntaryCompleted,1);
 f.setNeeds({hunger:95});assert.equal(choose(true).personId,'mia');
});

test('V2 initiative respects cooldown, completion cap and projects reduced duration through continuation',()=>{
 const f=fixture({stock:8});
 f.state.memory={config:{ruleVersion:4},byNpc:{nora:{records:[{ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'fixture:70',perceptionEventId:'fixture:71',contextId:'work',at:80,topic:'alltag:interesse:werkbank',entities:['landmark-evidence:v1','landmark:house-workbench']}]}}};
 const options={personIds:['nora'],purpose:'PRACTICE',practiceVersion:2,experienceLearning:true};
 const plan=()=>projectWorkshopInitiatives(f.world,f.layout,options)[0];
 const dispatch=()=>dispatchWorkshopInitiatives(f.world,f.layout,options);
 for(const duration of [6,5,5]){
  for(let i=0;i<12&&!Object.keys(f.state.property.workshop?.jobs??{}).length;i++){
   const p=plan();assert.ok(p.operation,p.status);dispatch();if(p.operation==='ROUTE')f.arrive();
  }
  assert.equal(Object.values(f.state.property.workshop.jobs)[0].requiredMinutes,duration);
  for(let i=0;i<duration;i++)f.step();dispatchWorkContinuations(createWorkContinuationPort(f.world),f.layout);
  assert.equal(f.state.property.workshop.receipts.at(-1).workedMinutes,duration);
  assert.equal(plan().status,'NO_INTERESTED_WORKER');f.state.simMinute+=180;
 }
 assert.equal(plan().status,'NO_INTERESTED_WORKER');assert.equal(dispatch()[0].executed,false);
 assert.equal(f.state.property.workshop.receipts.length,3);validateWorkshop(f.state);
});

test('a completed shipment cannot redirect a later unrelated loan of the same physical item',()=>{
 const f=fixture();f.dispatch();
 const p=f.state.property,cargo=Object.values(p.items).find(i=>i.location.kind==='CARRIED');
 const apply=action=>{const e=preparePropertyAction(f.state,{actorId:'nora',...action});applyPropertyEvent(f.state,e.type,e.payload);f.state.version++;};
 apply({type:'PROPERTY_STORE',itemId:cargo.id,storageId:'source-shelf',receiptId:'prop-test-cargo-return'});
 apply({type:'PROPERTY_TAKE',itemId:cargo.id,receiptId:'prop-test-unrelated-loan'});
 assert.equal(f.plans()[0].status,'READY_TO_COLLECT','old shipment is finished; current loan must not become workshop cargo');
 const current=p.items[cargo.id];assert.equal(current.location.id,'nora');
});

test('home practice only returns a newly produced set carried by its actual maker',()=>{
 const f=fixture(),p=f.state.property,frame=f.world.frame;
 f.state.construction.structures={};
 p.storages['house-cabinet']={...p.storages['source-shelf'],id:'house-cabinet'};
 f.world.frame=()=>({...frame(),housePracticeStation:{structureId:'house-workbench',storageId:'house-cabinet',contextId:'park',x:5,y:5,recipeIds:['assembly:candle-set']}});
 const itemId='made-craft-12345678';p.items[itemId]={...p.items.candles,id:itemId,kind:'candle-set',quantity:1,location:{kind:'CARRIED',id:'nora'}};
 const receipt={id:'craft-12345678',actorId:'mia',structureId:'house-workbench',recipeId:'assembly:candle-set',minute:80,outputId:itemId,purpose:'PRACTICE',practiceVersion:2,studyEventId:'fixture:70',requiredMinutes:6,workedMinutes:6};
 p.workshop={schemaVersion:1,jobs:{},receipts:[receipt]};
 assert.deepEqual(f.plans(),[],'do not take over a different maker’s output');
 receipt.actorId='nora';assert.equal(f.plans()[0].status,'READY_TO_DELIVER');
 p.history.push({kind:'STORE',actorId:'nora',itemId,id:'prop-test-output-store'},{kind:'TAKE',actorId:'nora',itemId,id:'prop-test-output-loan'});
 assert.deepEqual(f.plans(),[],'finished delivery must not reopen when the set is borrowed again');
});


test('workshop movement is bounded to current material source, cargo destination and production station',()=>{
 const f=fixture(),p=createWorkshopPort(f.world),invalid={code:'OPERATIONAL_COMMAND_INVALID'};
 const move=t=>p.npc('nora').submit({expectedVersion:f.state.version,idempotencyKey:'purpose-workshop-test-123',action:{type:'MOVE_LOCAL',actorId:'nora',...t}});
 assert.throws(()=>move({x:20,y:9}),invalid);
 assert.throws(()=>move({x:f.station.x,y:f.station.y}),invalid,'missing material must be collected first');
 assert.equal(f.dispatch()[0].executed,true);
 assert.throws(()=>move({x:4,y:4}),invalid,'current cargo cannot be redirected to its old source');
 assert.throws(()=>move({x:20,y:9}),invalid);
 assert.equal(f.plans()[0].status,'READY_TO_DELIVER_ROUTE');
 f.dispatch();f.arrive();f.dispatch();
 assert.equal(f.plans()[0].status,'READY_TO_START_ROUTE');
 f.dispatch();f.arrive();f.dispatch();
 assert.equal(Object.keys(f.state.property.workshop.jobs).length,1);
});
