import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dispatchMaintenance} from './maintenance-policy.mjs';
import {COMMUNITY_REPAIR_SUMMARY} from '../dist/core/domain-maintenance.js';
import {createLivelihoodPort,createLivelihoodOffersPort,createGardenPort,createGardenExportPort,createMaintenancePort,createWorkContinuationPort,createWorkshopPort} from './operational-world-ports.mjs';
const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
const hash=(...args)=>createHash('sha256').update(JSON.stringify(args)).digest('hex').slice(0,24);
function fixture(){
 const actions=[],memory=[{memory:{topic:'praxis'}}],frame={worldVersion:5,simMinute:100,residents:[{id:'mia'},{id:'jonas'}],housePracticeStation:{structureId:'house-workbench',storageId:'house-cabinet',recipeIds:['assembly:candle-set']}};
 const garden={job:{actorId:'mia',phase:'PLANT',plotId:'plot-1'},plots:[{id:'plot-1'}]},livelihood={active:{id:'job-1',actorId:'mia'},authorization:{id:'auth-1',expiresAt:100}};
 const item=(kind)=>({id:kind,kind,quantity:4,location:{kind:'STORAGE',id:'house-cabinet'},owner:{kind:'COMMUNITY',id:null},access:'COMMUNITY'});
 const property={items:{trowel:item('trowel'),hammer:item('hammer'),candle:item('candle'),soap:item('soap')},storages:{'house-cabinet':{kind:'CABINET'}},history:[],maintenance:{roots:{trowel:true,hammer:true},job:{actorId:'mia'},orders:[{delivered:false,due:100}],infrastructure:{equipment:{condition:{computer:30},job:{actorId:'mia'}}}},workshop:{jobs:{'craft-12345678':{actorId:'mia'}}}};
 const world=Object.fromEntries([...new Set(Object.values(policy.ports).flatMap(p=>p.reads))].map(k=>[k,()=>null]));
 const forward=e=>{actions.push(e);return {ok:true}};
 Object.assign(world,{frame:()=>frame,gardenState:()=>garden,livelihoodState:()=>livelihood,propertyState:()=>property,founderAuthorityState:()=>({founderIds:['mia'],mandates:{}}),constructionState:()=>({structures:{}}),livelihoodControl:forward,toolControl:forward,npc:()=>({submit:forward,recall:()=>memory,development:()=>null,personality:()=>({traits:{initiative:4}})})});
 return {world,actions,memory,garden,property,frame};
}
const cmd=(type,extra={},actorId='mia')=>({expectedVersion:5,idempotencyKey:'test-123',action:{type,actorId,...extra}});
const control=(type,key)=>({expectedVersion:5,idempotencyKey:key,action:{type}});
const invalid={code:'OPERATIONAL_COMMAND_INVALID'},denied={code:'OPERATIONAL_SCOPE_DENIED'};
test('paid commission and renewal authority are separate, control receipts tied to current job',()=>{
 const {world}=fixture(),p=createLivelihoodPort(world),o=createLivelihoodOffersPort(world);
 assert.equal(o.npc,undefined);assert.equal(p.livelihoodControl(control('LIVELIHOOD_OBSERVE_V2','livelihood-control-observe-job-1-100')).ok,true);
 assert.throws(()=>p.livelihoodControl(control('LIVELIHOOD_AUTH_EXPIRE','livelihood-control-expire-auth-1')),denied);
 assert.equal(o.livelihoodControl(control('LIVELIHOOD_AUTH_EXPIRE','livelihood-control-expire-auth-1')).ok,true);
 assert.throws(()=>o.livelihoodControl(control('LIVELIHOOD_AUTH_EXPIRE','forged')),invalid);
 assert.throws(()=>p.npc('jonas').submit(cmd('LIVELIHOOD_AUTHORIZE',{},'jonas')),invalid);
 assert.throws(()=>p.npc('mia').submit(cmd('FOUNDER_MANDATE_SET',{scope:'PROCUREMENT',expiresAt:160})),invalid);
});
test('garden workers may only collect a tool for their current garden phase; export is separate',()=>{
 const {world,garden}=fixture(),p=createGardenPort(world),e=createGardenExportPort(world);
 assert.equal(p.npc('mia').submit(cmd('PROPERTY_TAKE',{itemId:'trowel',receiptId:'prop-tool-take-5'})).ok,true);
 assert.throws(()=>p.npc('mia').submit(cmd('PROPERTY_TAKE',{itemId:'hammer',receiptId:'prop-tool-take-5'})),invalid);
 assert.throws(()=>p.npc('jonas').submit(cmd('GARDEN_STEP',{},'jonas')),invalid);
 assert.throws(()=>p.npc('mia').submit(cmd('GARDEN_EXPORT',{cropId:'carrot',quantity:1})),denied);
 assert.equal(e.npc('mia').submit(cmd('GARDEN_EXPORT',{cropId:'carrot',quantity:1})).ok,true);
 assert.throws(()=>e.npc('jonas').submit(cmd('GARDEN_EXPORT',{cropId:'carrot',quantity:1},'jonas')),invalid);
 garden.job.phase='DELIVER';assert.equal(p.npc('mia').submit(cmd('GARDEN_HANDOVER',{recipientId:'jonas'})).ok,true);
});
test('maintenance cannot complete another resident job or trigger general control or proposal',()=>{
 const {world}=fixture(),p=createMaintenancePort(world);
 assert.equal(p.npc('mia').submit(cmd('TOOL_STEP')).ok,true);
 assert.throws(()=>p.npc('jonas').submit(cmd('TOOL_STEP',{},'jonas')),invalid);
 assert.throws(()=>p.npc('mia').submit(cmd('COMMUNITY_PROPOSE',{proposalId:'maintenance-kit-5',areaId:'courtyard-commons',summary:'unrelated'})),invalid);
 assert.equal(p.toolControl(control('TOOL_DELIVER','tool-control-deliver-5')).ok,true);
 assert.throws(()=>p.toolControl(control('TOOL_ENABLE','tool-control-deliver-5')),denied);
});
test('workshop continuation is actor-owned and cannot start or acquire materials',()=>{
 const {world}=fixture(),p=createWorkContinuationPort(world);
 assert.equal(p.npc('mia').submit(cmd('WORKSHOP_WORK_MINUTE',{jobId:'craft-12345678'})).ok,true);
 assert.throws(()=>p.npc('jonas').submit(cmd('WORKSHOP_COMPLETE',{jobId:'craft-12345678'},'jonas')),invalid);
 assert.throws(()=>p.npc('mia').submit(cmd('WORKSHOP_START')),denied);
});
test('workshop input receipts bind actor, actual station, material and version; read snapshots detached',()=>{
 const {world,memory,property}=fixture(),p=createWorkshopPort(world),sid='workshop:house-workbench';
 const take=(itemId,quantity)=>cmd('PROPERTY_TAKE',{itemId,quantity,receiptId:`prop-craft-supply-${hash(sid).slice(0,12)}-${hash(sid,'mia',itemId,5).slice(0,12)}`});
 assert.equal(p.npc('mia').submit(take('candle',2)).ok,true);
 assert.throws(()=>p.npc('mia').submit(take('soap',1)),invalid);
 assert.throws(()=>p.npc('mia').submit(take('candle',3)),invalid);
 const start={structureId:'house-workbench',recipeId:'assembly:candle-set',jobId:'craft-12345678',purpose:'PRACTICE',practiceVersion:2};
 assert.equal(p.npc('mia').submit(cmd('WORKSHOP_START',start)).ok,true);
 assert.throws(()=>p.npc('mia').submit(cmd('WORKSHOP_START',{...start,recipeId:'other'})),invalid);
 property.items.candle.location={kind:'CARRIED',id:'mia'};property.history.push({kind:'TAKE',actorId:'mia',itemId:'candle',id:take('candle',2).action.receiptId});
 const store=cmd('PROPERTY_STORE',{itemId:'candle',storageId:'house-cabinet',receiptId:`prop-craft-home-return-${hash('candle',5)}`});assert.equal(p.npc('mia').submit(store).ok,true);
 assert.throws(()=>p.npc('mia').submit({...store,action:{...store.action,storageId:'other'}}),invalid);
 const query={query:'praxis',knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false};p.npc('mia').recall(query)[0].memory.topic='changed';assert.equal(memory[0].memory.topic,'praxis');
 assert.throws(()=>p.npc('mia').recall({...query,includeUnconfirmed:true}),{code:'OPERATIONAL_READ_DENIED'});
});


test('paid work and garden moves are restricted to actual work, kitchen or tool stations',()=>{
 const {world,garden,property,actions}=fixture(),l=createLivelihoodPort(world),g=createGardenPort(world);
 world.localSpaceState=()=>({config:{houseProfile:{layoutRevision:'ALW_OPEN_COMMONSPACE_PROPOSAL_P07'}}});
 world.lifeState=()=>({fridge:{x:12,y:10}});
 const move=(x,y,actor='mia')=>cmd('MOVE_LOCAL',{x,y},actor);
 l.npc('mia').submit(move(71,7));assert.throws(()=>l.npc('mia').submit(move(1,1)),invalid);
 assert.throws(()=>l.npc('jonas').submit(move(71,7,'jonas')),invalid);
 garden.plots[0]={id:'plot-1',x:20,y:25};g.npc('mia').submit(move(20,24));
 assert.throws(()=>g.npc('mia').submit(move(1,1)),invalid);
 property.storages['house-cabinet']={x:30,y:31};property.maintenance.durability={trowel:5};garden.job.observedAt=null;
 g.npc('mia').submit(move(30,32));garden.job.observedAt=99;
 assert.throws(()=>g.npc('mia').submit(move(30,32)),invalid);
 garden.job.phase='DELIVER';g.npc('mia').submit(move(12,11));assert.throws(()=>g.npc('mia').submit(move(20,24)),invalid);
 garden.job.actorId=null;g.npc('mia').submit(move(20,24));assert.throws(()=>g.npc('mia').submit(move(12,11)),invalid);
 garden.job=null;garden.seeds=0;garden.stored=2;garden.plots[0].plantedAt=null;g.npc('mia').submit(move(12,11));
 assert.equal(actions.length,6);
});


test('house workshop finished output returns only with its canonical actor-owned completion receipt',()=>{
 const {world,property,actions}=fixture(),port=createWorkshopPort(world),itemId='made-craft-12345678';
 property.items[itemId]={id:itemId,kind:'candle-set',quantity:1,location:{kind:'CARRIED',id:'mia'},owner:{kind:'COMMUNITY',id:null},access:'COMMUNITY'};
 const store=cmd('PROPERTY_STORE',{itemId,storageId:'house-cabinet',receiptId:`prop-craft-home-return-${hash(itemId,5)}`});
 const send=()=>port.npc('mia').submit(store);
 assert.throws(send,invalid);
 const receipt={id:'craft-12345678',structureId:'house-workbench',actorId:'mia',recipeId:'assembly:candle-set',outputId:itemId,purpose:'PRACTICE',practiceVersion:2};
 property.workshop.receipts=[receipt];
 for(const [key,value] of [['actorId','jonas'],['structureId','other'],['outputId','other'],['recipeId','other'],['practiceVersion',1],['purpose',null]]){
  const old=receipt[key];receipt[key]=value;assert.throws(send,invalid);receipt[key]=old;
 }
 assert.throws(()=>port.npc('mia').submit({...store,action:{...store.action,storageId:'other'}}),invalid);
 assert.throws(()=>port.npc('mia').submit({...store,action:{...store.action,receiptId:'forged'}}),invalid);
 property.items[itemId].location.id='jonas';assert.throws(send,invalid);property.items[itemId].location.id='mia';
 property.items[itemId].kind='soap';assert.throws(send,invalid);property.items[itemId].kind='candle-set';
 assert.equal(send().ok,true);assert.equal(actions.length,1);
});


test('maintenance dispatcher can make a voluntary repair-material vote using the resident personality',()=>{
 const {world,frame,property,actions}=fixture();
 frame.residents=frame.residents.map((r,i)=>({...r,localTile:{x:4+i,y:4},contextId:'work',activity:'WAIT'}));
 property.items={};property.maintenance={roots:{},durability:{},orders:[],job:null,infrastructure:{equipment:{condition:{'door:front-door':60},doorRepairs:[]}}};
 world.gardenState=()=>null;world.livelihoodState=()=>null;
 world.householdState=()=>({balanceCents:10000,pricesCents:{bread:225,apple:120}});
 world.communityConsentState=()=>({proposals:{p:{id:'p',summary:COMMUNITY_REPAIR_SUMMARY,status:'PENDING',electorate:['mia','jonas'],votes:{mia:'YES'}}}});
 const original=world.npc;world.npc=id=>({...original(id),personality:()=>({traits:{uncertaintyTolerance:8}})});
 const port=createMaintenancePort(world);
 assert.deepEqual(dispatchMaintenance(port,{points:[{id:'house-workbench',x:5,y:5,contextId:'work'}]}),['jonas']);
 assert.deepEqual(actions.map(e=>e.action),[{type:'COMMUNITY_VOTE',actorId:'jonas',proposalId:'p',vote:'YES'}]);
 assert.equal(port.npc('jonas').recall,undefined);
});

test('maintenance pickup is bound to the delivered order, not personal ownership of a communal repair kit',()=>{
 const {world,property,actions}=fixture(),p=createMaintenancePort(world);
 const itemId='tool-order-1',item={id:itemId,kind:'repairkit',quantity:1,owner:{kind:'COMMUNITY',id:null},location:{kind:'GATE',id:null}};
 property.items[itemId]=item;property.maintenance.roots[itemId]=true;
 const order={id:itemId,actorId:'mia',kind:'repairkit',fund:'COMMUNITY',delivered:true};property.maintenance.orders=[order];
 const send=(actor='jonas')=>p.npc(actor).submit(cmd('TOOL_COLLECT',{itemId},actor));
 assert.equal(send().ok,true);
 world.cottageState=()=>({residentId:'jonas'});assert.throws(()=>send(),invalid);world.cottageState=()=>null;
 order.delivered=false;assert.throws(()=>send(),invalid);order.delivered=true;
 item.location.kind='STORAGE';assert.throws(()=>send(),invalid);item.location.kind='GATE';
 property.maintenance.orders=[];assert.throws(()=>send(),invalid);property.maintenance.orders=[order];
 order.fund='PERSONAL';item.owner={kind:'RESIDENT',id:'mia'};assert.throws(()=>send(),invalid);assert.equal(send('mia').ok,true);
 order.kind='hammer';assert.throws(()=>send('mia'),invalid);order.kind='repairkit';
 assert.equal(actions.length,2);
});

test('workshop return cannot reclaim a delivered product or input after a new unrelated loan',()=>{
 const {world,property}=fixture(),port=createWorkshopPort(world),sid='workshop:house-workbench';
 const send=id=>port.npc('mia').submit(cmd('PROPERTY_STORE',{itemId:id,storageId:'house-cabinet',receiptId:`prop-craft-home-return-${hash(id,5)}`}));
 property.items.candle.location={kind:'CARRIED',id:'mia'};
 const h=property.history;
 h.push({kind:'TAKE',actorId:'mia',itemId:'candle',id:`prop-craft-supply-${hash(sid).slice(0,12)}-abcdef`});
 assert.equal(send('candle').ok,true);
 h.push({kind:'STORE',actorId:'mia',itemId:'candle',id:'prop-return-1'},{kind:'TAKE',actorId:'mia',itemId:'candle',id:'prop-auto-take-2'});
 assert.throws(()=>send('candle'),invalid);
 const id='made-craft-87654321';property.items[id]={...property.items.candle,id,kind:'candle-set',quantity:1};
 property.workshop.receipts=[{id:'craft-87654321',structureId:'house-workbench',actorId:'mia',recipeId:'assembly:candle-set',outputId:id,purpose:'PRACTICE',practiceVersion:2}];
 assert.equal(send(id).ok,true);
 h.push({kind:'STORE',actorId:'mia',itemId:id,id:'prop-craft-output-store'},{kind:'TAKE',actorId:'mia',itemId:id,id:'prop-unrelated-output-loan'});
 assert.throws(()=>send(id),invalid);
});
