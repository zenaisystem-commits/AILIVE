#!/usr/bin/env node
/** P07 end-to-end governance audit. Uses a fresh isolated world by default.
 * No simulated votes, seeded projects, or privileged decisions are injected.
 * The named database is never deleted. Use --database for an intentional resume.
 */
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync,lstatSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createSandboxServer} from '../sandbox-web/server.mjs';

function argsOf(argv){
 const a={minutes:5760,chunk:240,seed:17,draw:0,database:null};
 for(let i=0;i<argv.length;i++){
  const key=argv[i];
  if(!['--minutes','--chunk','--seed','--draw','--database'].includes(key))throw Error(`Unknown option: ${key}`);
  if(argv[i+1]===undefined)throw Error(`Missing value for ${key}`);
  a[({ '--minutes':'minutes','--chunk':'chunk','--seed':'seed','--draw':'draw','--database':'database'})[key]]=argv[++i];
 }
 for(const field of ['minutes','chunk','seed','draw']){
  a[field]=Number(a[field]);
  if(!Number.isSafeInteger(a[field])||a[field]<0||(field==='chunk'&&a[field]===0))throw Error(`Invalid ${field}`);
 }
 if(a.minutes<480)throw Error('--minutes is an absolute simulation minute and must be >=480');
 if(a.database)a.database=resolve(a.database);
 return a;
}
function pick(world){
 return {minute:world.frame().simMinute,version:world.frame().worldVersion,
  leadership:world.governanceState(),construction:world.constructionState(),
  mainHousehold:world.householdState(),cottage:world.cottageState(),water:world.waterState()};
}
const emit=(kind,data)=>console.log(JSON.stringify({kind,...data}));

/** governanceState() exposes a voter-ID list, not the private ballot map. */
export function electionCheckpoint(e){
 return e?{openedAt:e.openedAt,closesAt:e.closesAt,turnout:e.voted.length}:null;
}

export async function verifyGovernanceFreerun(config){
 const a={...config},fresh=!a.database;
 if(fresh)a.database=join(mkdtempSync(join(tmpdir(),'alw-governance-freerun-')),'world.sqlite');
 else {
  // Fail closed: --database must RESUME a named test fixture, never silently create or touch a game save.
  if(!existsSync(a.database))throw Error('--database requires an existing isolated SQLite test world');
  const relativePath=relative(realpathSync(tmpdir()),realpathSync(a.database));
  if(!relativePath||relativePath.startsWith('..')||isAbsolute(relativePath)||
     !a.database.endsWith('.sqlite')||!lstatSync(a.database).isFile())
   throw Error('Refusing --database outside the OS temporary directory or without an existing SQLite file');
 }
 const options={databaseFile:a.database,layoutRevision:'P07',seed:a.seed,
  enableGovernance:true,foundingDraw:a.draw,autoDevelopment:true,port:0};
 const openingAt=performance.now();
 let app=createSandboxServer(options);
 const openSeconds=Number(((performance.now()-openingAt)/1000).toFixed(2));
 const first=pick(app.world);
 emit('started',{database:a.database,fresh,seed:a.seed,foundingDraw:a.draw,openSeconds,
  minute:first.minute,leadership:first.leadership});
 let previous=first,firstPostElectionDecision=null;
 try{
  while(app.world.frame().simMinute<a.minutes){
   const step=Math.min(a.chunk,a.minutes-app.world.frame().simMinute);
   const started=performance.now();
   const frame=app.advance(step),after=pick(app.world);
   emit('checkpoint',{minute:frame.simMinute,version:frame.worldVersion,
    leader:after.leadership?.leaderId,mandate:after.leadership?.mandate,
    election:electionCheckpoint(after.leadership?.election),
    lastResult:after.leadership?.lastResult??null,
    project:after.construction?.project?{id:after.construction.project.blueprintId,status:after.construction.project.status}:null,
    cottageResident:after.cottage?.residentId??null,
    seconds:Number(((performance.now()-started)/1000).toFixed(2)),
    rssMiB:Math.round(process.memoryUsage().rss/1024**2)});
   previous=after;
  }
  const before=pick(app.world);
  await app.stop();app=null;
  // Query the canonical event journal, not UI summaries.
  const db=new DatabaseSync(a.database,{readOnly:true});
  let events;
  try{
   events=db.prepare('SELECT seq,event_json FROM events ORDER BY seq').all().map(row=>JSON.parse(row.event_json));
  }finally{db.close();}
  const governanceEvents=events.filter(e=>/^Governance/.test(e.type));
  const leadership=before.leadership;
  const result=leadership?.lastResult??null;
  const electionClosed=governanceEvents.some(e=>e.type==='GovernanceElectionClosedV1');
  const postElectionEvents=result?events.filter(e=>e.simMinute>=result.closedAt &&
   /^(HouseholdOrderedV[12]|CommunityProposalCreatedV1|CommunitySupplierSearchRequestedV1|ConstructionProjectRegisteredV[12]|ConstructionMaterialsOrderedV1|WaterCatchmentChangedV1)$/.test(e.type)):[];
  const decisionsAfterElection=postElectionEvents.map(e=>({seq:e.seq,type:e.type,at:e.simMinute,actorId:e.actorId}));
  const postElectionLeaderActions=postElectionEvents.filter(e=>e.actorId===leadership.leaderId);
  // A result with 0 turnout is still an observed election, not a mandate transfer.
  emit('journal',{totalEvents:events.length,completedBuildings:events.filter(e=>/^ConstructionCompletedV[12]$/.test(e.type)).map(e=>({seq:e.seq,minute:e.simMinute,projectId:e.payload?.projectId})),governance:governanceEvents.map(e=>({seq:e.seq,
    type:e.type,simMinute:e.simMinute,actorId:e.actorId,
    result:e.payload?.result??null})),postElectionCandidateEvents:decisionsAfterElection.slice(0,30)});
  const coldOpeningAt=performance.now();
  app=createSandboxServer(options);
  const coldOpenSeconds=Number(((performance.now()-coldOpeningAt)/1000).toFixed(2));
  const reopened=pick(app.world);
  assert.deepEqual(reopened,before,'Cold open must reproduce all audited projections');
  emit('verified',{coldOpen:true,coldOpenSeconds,throughMinute:reopened.minute,version:reopened.version,
   electionClosed,turnout:result?.turnout??null,electorateSize:result?.electorateSize??null,
   winner:result?.winnerId??null,mandate:leadership?.mandate,
   secondHousehold:!!reopened.cottage?.residentId,
   postElectionCandidateEvents:decisionsAfterElection.length,postElectionLeaderActions:postElectionLeaderActions.length});
  return {databaseFile:a.database,throughMinute:reopened.minute,electionClosed,
   result,secondHousehold:!!reopened.cottage?.residentId};
 }finally{if(app)await app.stop();}
}
if(process.argv[1]&&import.meta.url===new URL(`file://${resolve(process.argv[1])}`).href){
 verifyGovernanceFreerun(argsOf(process.argv.slice(2))).catch(error=>{console.error(error);process.exitCode=1;});
}
