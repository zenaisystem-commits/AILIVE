import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {DELIVERY_MINUTES} from '../dist/core/domain-household.js';

const DAY=1440;
const log=data=>console.log(JSON.stringify(data));

function householdSnapshot(world){
 return {frame:world.frame(),cottage:world.cottageState(),main:world.householdState(),
  food:world.lifeState(),care:world.careState(),work:world.livelihoodState(),construction:world.constructionState(),
  offers:world.housingOffers()};
}

/** Public receipt matching for the single cottage account. No inference from stock alone. */
export function matchCottageService(events,resident,founders){
 const requests=new Map();let pending=null;
 for(const e of events){
  if(e.type==='CottageProcurementRequestedV1'&&e.personId===resident)requests.set(e.requestId,e);
  if(e.type==='CottageProcurementCancelledV1')requests.delete(e.requestId);
  if(e.type==='CottageFoodOrderedV1')pending=null;
  if(e.type==='CottageProcurementApprovedV1'){
   const request=requests.get(e.requestId);requests.delete(e.requestId);pending=null;
   if(request&&e.residentId===resident&&e.personId!==resident&&founders.includes(e.personId)&&
      request.sequence<e.sequence&&e.at<request.expiresAt&&e.food===request.food&&e.costCents===request.costCents)
    pending={request,approval:e};
  }
  if(e.type==='CottageFoodDeliveredV1'){
   if(pending&&e.sequence>pending.approval.sequence&&e.personId===resident&&e.at>=pending.approval.at+DELIVERY_MINUTES&&e.food===pending.approval.food&&e.quantity===4)
    return {...pending,delivery:e};
   pending=null;
  }
 }
 return null;
}

export async function verifyTwoHouseholds(databaseFile,{strictReplay=false,profile='legacy',seed=17}={}){
 assert.ok(['legacy','v2'].includes(profile));
 assert.ok(Number.isSafeInteger(seed)&&seed>=0&&seed<=1000000);
 if(profile==='v2'){
  assert.ok(!existsSync(databaseFile),'V2 acceptance requires a fresh isolated fixture');
  const core=createLivingCore({databaseFile});
  try{const genesis=makeHouseSeed(seed,'everyday',4,3,'P07');core.createWorld(genesis);core.enableFounderAuthority(genesis.worldId);core.upgradeFounderApprovalPolicy(genesis.worldId);}
  finally{core.close();}
 }
 const options={databaseFile,layoutRevision:'P07',seed,port:0,autoDevelopment:true,enableGovernance:true,foundingDraw:profile==='legacy'?0:seed%6,verificationRun:profile==='v2'};
 let app=createSandboxServer(options);
 try{
  const port=await app.start();
  if(profile==='v2')assert.equal(app.world.founderAuthorityState()?.ruleVersion,2);
  const start=performance.now();
  let cottage=app.world.cottageState();
  for(let minute=app.world.frame().simMinute;;){
   const deadline=cottage?.residentId?cottage.foundedAt+DAY:480+7*DAY;
   const remaining=deadline-minute;
   if(remaining<=0)break;
   const frame=app.advance(Math.min(240,remaining));
   minute=frame.simMinute;
   cottage=app.world.cottageState();
   const project=app.world.constructionState()?.project;
   log({minute,version:frame.worldVersion,residents:frame.residents.length,project:project?.blueprintId,
    status:project?.status,workMinutes:project?.workMinutes,
    candidacies:frame.residencyProspects.map(p=>[p.contactId,p.status]),cottage,
    seconds:Number(((performance.now()-start)/1000).toFixed(2)),rssMiB:Math.round(process.memoryUsage().rss/1024**2)});
  }
  assert.ok(cottage?.residentId,'No second household was founded within seven simulation days');
  const before=householdSnapshot(app.world),id=cottage.residentId;
  assert.ok(before.frame.simMinute-cottage.foundedAt>=DAY,'No complete day after founding');
  const {world}=await (await fetch(`http://127.0.0.1:${port}/api/state`)).json();
  assert.equal(world.people.find(p=>p.id===id).householdId,cottage.buildingId);
  assert.ok(world.house.privateRooms.some(r=>r.residentId===id));
  assert.equal(before.offers.filter(o=>o.status==='OCCUPIED').length,2);
  assert.ok(cottage.delivered.bread+cottage.delivered.apple>0&&cottage.collected>0&&cottage.used>0);
  assert.ok(before.food.history.some(r=>r.actorId===id&&r.kind==='EAT'));
  assert.ok(before.care.history.some(r=>r.personId===id&&r.result==='COMPLETED'));
  assert.ok(cottage.earnedCents>0,'Paid work did not sustain the new household');
  if(profile==='v2'){
   const authority=app.world.founderAuthorityState();
   assert.equal(authority.ruleVersion,2);
   assert.ok(!authority.founderIds.includes(id)&&!authority.mandates[id]);
   // Match an actual request to an approval by a different original founder.
   // A generic delivery or opening stock is not procurement-service evidence.
   const service=[];
   for(let after=0;;){
    const page=app.world.events({after,limit:500});
    service.push(...page.items.filter(e=>e.at>=cottage.foundedAt&&e.type.startsWith('Cottage')));
    if(!page.hasMore)break;
    assert.ok(page.nextCursor>after);after=page.nextCursor;
   }
   const pair=matchCottageService(service,id,authority.founderIds);
   assert.ok(pair,'No matched autonomous V2 procurement request, approval and delivery');
   log({stage:'v2-service',resident:id,...pair});
  }
  assert.ok(before.food.history.some(r=>r.actorId!==id&&r.kind==='EAT'&&r.minute>=cottage.foundedAt));
  assert.ok(before.care.history.some(r=>r.personId!==id&&r.result==='COMPLETED'&&r.minute>=cottage.foundedAt));
  const coldStart=performance.now();
  await app.stop();
  // Cold-open projection equality is NOT a strict journal replay.
  app=createSandboxServer(options);
  assert.deepEqual(householdSnapshot(app.world),before);
  let replay=null;
  if(strictReplay||profile==='v2'){
   const replayStart=performance.now();
   const audit=app.world.verify();
   assert.equal(audit.version,before.frame.worldVersion);
   assert.match(audit.stateHash,/^[a-f0-9]{64}$/);
   replay={ok:true,seconds:Number(((performance.now()-replayStart)/1000).toFixed(2))};
  }
  log({verifiedThroughVersion:before.frame.worldVersion,resident:id,
   coldSeconds:Number(((performance.now()-coldStart)/1000).toFixed(2)),strictReplay:replay??'NOT_RUN'});
 }finally{
  await app.stop();
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const directory=mkdtempSync(join(tmpdir(),'alw-households-verification-'));
 const databaseFile=join(directory,'world.sqlite');
 let passed=false;
 try{
  const seedArg=process.argv.find(arg=>arg.startsWith('--seed='));
  await verifyTwoHouseholds(databaseFile,{strictReplay:process.argv.includes('--strict-replay'),profile:process.argv.includes('--v2')?'v2':'legacy',seed:seedArg?Number(seedArg.slice(7)):17});
  passed=true;
 }finally{
  // A failed 7-day simulation is valuable evidence. Do not delete its SQLite
  // journal: investigators can resume it instead of repeating an expensive run.
  if(passed)rmSync(directory,{force:true,recursive:true});
  else log({verification:'INCOMPLETE',diagnosticDatabase:databaseFile,
    note:'Isolated failed test world retained for debugging; remove manually when finished'});
 }
}
