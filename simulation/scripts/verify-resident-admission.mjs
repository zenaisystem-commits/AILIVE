import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';

const DAY=1440;
const log=data=>console.log(JSON.stringify(data));
const performanceSample=(app,from,started)=>({
  minutes:app.world.frame().simMinute-from,
  seconds:Number(((performance.now()-started)/1000).toFixed(2)),
  rssMiB:Math.round(process.memoryUsage().rss/1024**2),
  heapMiB:Math.round(process.memoryUsage().heapUsed/1024**2)
});

function publicEvents(world,after,select){
  const matches=[];
  for(let feed;!feed||feed.hasMore;after=feed.nextCursor){
    feed=world.events({after,limit:500});
    matches.push(...feed.items.filter(select));
  }
  return matches;
}

function residentState(world,id){
  const actor=world.npc(id);
  return {
    frame:world.frame(),housing:world.housingOffers(),life:world.lifeState(),
    care:world.careState(),property:world.propertyState(),water:world.waterState(),
    budget:world.householdState(),personality:actor.personality(),
    contacts:actor.contactHistory(),relationships:actor.relationships(),memory:actor.recall({limit:20})
  };
}

export async function verifyResidentAdmission(databaseFile,{admissionCursor=0}={}){
  const options={databaseFile,layoutRevision:'P07',autoDevelopment:true,seed:17,port:0};
  let app=createSandboxServer(options);
  try{
    let port=await app.start();
    const publicState=async()=> (await (await fetch(`http://127.0.0.1:${port}/api/state`)).json()).world;
    const initial=app.world.frame();
    let occupied=app.world.housingOffers().find(o=>o.status==='OCCUPIED');
    assert.equal(initial.residents.length,occupied?7:6);
    let admissionEvent=occupied?publicEvents(app.world,admissionCursor,e=>e.type==='ResidentAdmittedV1')[0]:null;
    const start=performance.now();
    for(let minute=initial.simMinute;minute<initial.initialMinute+7*DAY&&!occupied;){
      const after=app.world.frame().worldVersion;
      const frame=app.advance(120);
      minute=frame.simMinute;
      occupied=app.world.housingOffers().find(o=>o.status==='OCCUPIED');
      if((minute-initial.simMinute)%480===0||occupied){
        const supply=app.world.admissionSupply();
        log({stage:'before-admission',simMinute:minute,version:frame.worldVersion,
          prospects:frame.residencyProspects.map(p=>[p.contactId,p.status]),waterCycles:supply.waterCycles,
          blockers:supply.blockers,...performanceSample(app,initial.simMinute,start)});
      }
      if(occupied)[admissionEvent]=publicEvents(app.world,after,e=>e.type==='ResidentAdmittedV1');
    }
    assert.ok(occupied,'No autonomous admission within seven simulation days');
    assert.equal(admissionEvent?.personId,occupied.contactId);
    assert.equal(admissionEvent?.at,occupied.answer.at);
    const id=occupied.contactId,admittedAt=occupied.answer.at;
    const prospect=app.world.residencyProspects().find(p=>p.id===occupied.prospectId);
    assert.ok(prospect.electorate.every(residentId=>prospect.votes[residentId]==='YES'));
    assert.ok(app.world.externalVisitors().some(v=>v.id===prospect.visitId&&v.metAt!==null));
    assert.equal(app.world.frame().residents.length,7);
    const state=await publicState();
    assert.equal(state.house.vacantRoom,null);
    assert.equal(state.house.privateRooms.find(room=>room.id===occupied.unit.roomId).residentId,id);
    assert.equal(state.localLayout.furniture.find(item=>item.id===occupied.unit.bedId).owner,id);
    assert.equal(state.settlementCapacity.oneMoreResident.admissionPath.status,'OCCUPIED');
    assert.ok(!state.visitorContacts.some(contact=>contact.id===id));
    assert.ok(app.world.npc(id).recall({limit:20}).some(({memory})=>memory.topic==='alltag:einzug'));
    log({stage:'admitted',personId:id,admittedAt,sequence:admissionEvent.sequence,arrival:admissionEvent.tile,bed:occupied.unit.bedId,
      voters:prospect.electorate,water:state.settlementCapacity.utilityWater});

    const from=app.world.frame().simMinute,started=performance.now();
    for(let now=from;now<admittedAt+2*DAY;){
      const frame=app.advance(Math.min(240,admittedAt+2*DAY-now));
      now=frame.simMinute;
      log({stage:'resident-life',simMinute:now,version:frame.worldVersion,...performanceSample(app,from,started)});
    }
    const before=residentState(app.world,id);
    const ownMeals=[...before.life.history.filter(e=>e.kind==='EAT'),...app.world.gardenState().records.filter(e=>e.type==='ATE')]
      .filter(e=>e.actorId===id&&e.minute>admittedAt);
    const ownCare=before.care.history.filter(e=>e.personId===id&&e.result==='COMPLETED'&&e.minute>admittedAt);
    const ownRest=publicEvents(app.world,admissionEvent.sequence,e=>e.type==='LocalGoalChosenV2'&&
      e.personId===id&&e.landmarkId===occupied.unit.bedId&&e.choice==='STAY');
    const days=[0,1].map(day=>{
      const inDay=e=>e.minute>admittedAt+day*DAY&&e.minute<=admittedAt+(day+1)*DAY;
      return {meals:ownMeals.filter(inDay).length,toilet:ownCare.filter(e=>e.kind==='TOILET'&&inDay(e)).length,
        rest:ownRest.filter(e=>inDay({minute:e.at})).length};
    });
    for(const day of days)assert.ok(day.meals&&day.toilet&&day.rest,JSON.stringify(days));
    assert.ok(ownCare.some(e=>e.kind==='SHOWER'));
    assert.ok(before.life.hunger[id]<90);
    assert.equal(before.property.storages[`wardrobe-${id}`].ownerId,id);
    log({stage:'daily-evidence',personId:id,days,showers:ownCare.filter(e=>e.kind==='SHOWER').length,
      completedContacts:before.contacts.filter(e=>e.status==='COMPLETED').length,relationships:before.relationships.length,
      hunger:before.life.hunger[id],worldVersion:before.frame.worldVersion});

    await app.stop();
    const restartStarted=performance.now();
    // The default cold open strictly replays and verifies the full SQLite journal.
    app=createSandboxServer(options);
    port=await app.start();
    assert.deepEqual(residentState(app.world,id),before);
    const coldSeconds=Number(((performance.now()-restartStarted)/1000).toFixed(2));
    app.advance(60);
    assert.equal(app.world.frame().residents.length,7);
    assert.deepEqual(app.world.housingOffers().find(o=>o.status==='OCCUPIED'),occupied);
    log({stage:'verified',personId:id,coldSeconds,strictReplayThroughVersion:before.frame.worldVersion,
      continuedThrough:app.world.frame().simMinute});
  }finally{
    await app.stop();
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const dir=mkdtempSync(join(tmpdir(),'alw-admission-verification-'));
  try{
    await verifyResidentAdmission(join(dir,'world.sqlite'));
  }finally{
    rmSync(dir,{force:true,recursive:true});
  }
}
