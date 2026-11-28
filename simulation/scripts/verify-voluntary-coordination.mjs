/** DEV69a: isolated, goal-driven cooperation experiment. No actor commands,
 * no normal Alpha save access, no new authority or law. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createLivingCore,createDomainSeedV3} from '../index.mjs';
import {projectSocialExperience} from '../sandbox-web/social-experience-evidence.mjs';
import {projectVoluntaryCoordination} from '../sandbox-web/voluntary-coordination.mjs';
export const MODES=Object.freeze(['ACCEPT','DECLINE','UNANSWERED']);
export function runVoluntaryCoordination(mode){
 assert.ok(MODES.includes(mode),'Unknown isolated coordination arm');
 const dir=mkdtempSync(join(tmpdir(),'alw69-cooperation-')),databaseFile=join(dir,'world.sqlite');
 let core;
 try {
  const worldId='coordination_lab';
  const seed=createDomainSeedV3({worldId,contexts:[{id:'room',kind:'LOGICAL'}],npcs:['ada','bea','cy'].map(id=>({id,name:id})),memory:true,decision:true,
   planning:{ruleVersion:5,autoExecute:true,goals:[{id:'repair_need',scope:'TARGET',key:'level',desired:20,weight:20,personIds:['ada']}]},
   socialCommitments:{ruleVersion:3,maxRecords:1,autoRespond:mode!=='UNANSWERED',responsePolicy:{schemaVersion:1,baseScore:50,acceptThreshold:mode==='DECLINE'?51:50,fulfilledBonus:35,missedPenalty:80,cancelledPenalty:45,lookbackMinutes:43200,maxEvidence:16},initiative:{enabled:true,intervalMinutes:30,dueMinutes:240,maxOpenPerRequester:1,minPartnerScore:0}},
   actionPack:{schemaVersion:1,capabilities:[{id:'repair',version:1}],attributes:[{id:'level',min:0,max:100}],resources:[{id:'device',contextId:'room',values:{level:10}}],actorValues:{},grants:[{personId:'bea',capabilityId:'repair'}],actions:[{id:'repair',version:1,capabilityId:'repair',durationMinutes:6,requiresTarget:true,visibility:'PRIVATE',preconditions:[{scope:'TARGET',key:'level',op:'lte',value:10}],effects:[{scope:'TARGET',key:'level',op:'add',value:10}]}]}});
  core=createLivingCore({databaseFile});let world=core.createWorld(seed),tick=0;
  const advance=minutes=>world.advance({idempotencyKey:`tick-${++tick}`,minutes,expectedVersion:world.snapshot().worldVersion});
  const sample=()=>{const f=world.snapshot();return {minute:f.simMinute,version:f.worldVersion,level:world.npc('bea').actionState({targetId:'device'}).resource.values.level,coordination:Object.fromEntries(['ada','bea','cy'].map(personId=>[personId,projectVoluntaryCoordination({npc:world.npc(personId),personId,simMinute:f.simMinute})])),records:world.npc('ada').commitments(),helperRecords:world.npc('bea').commitments(),outsiderRecords:world.npc('cy').commitments()};};
  const initial=sample();advance(1);const proposed=sample();advance(1);const responded=sample();
  advance(248);const final=sample(),proof=world.verify();
  const evidence=()=>Object.fromEntries(['ada','bea','cy'].map(personId=>[personId,projectSocialExperience({npc:world.npc(personId),personId,worldId,simMinute:world.snapshot().simMinute,worldVersion:world.snapshot().worldVersion})]));
  const own=evidence();core.close();core=createLivingCore({databaseFile});world=core.world(worldId,{domainContractVersion:2});
  assert.deepEqual(sample(),final);assert.deepEqual(evidence(),own);assert.deepEqual(world.verify(),proof);
  assert.equal(initial.records.length,0);assert.equal(proposed.records.length,1);assert.equal(proposed.records[0].status,'PROPOSED');assert.equal(proposed.level,10);assert.equal(proposed.coordination.bea.open[0].next,'CONSIDER_RESPONSE');assert.equal(proposed.coordination.ada.open[0].next,'AWAIT_RESPONSE');assert.equal(responded.level,10);if(mode==='ACCEPT')assert.equal(responded.coordination.bea.open[0].next,'PLAN_OWN_ACCEPTED_WORK');
  const expected={ACCEPT:'FULFILLED',DECLINE:'DECLINED',UNANSWERED:'EXPIRED'}[mode];
  assert.equal(final.records.length,1);assert.equal(final.records[0].status,expected);assert.equal(final.level,mode==='ACCEPT'?20:10);
  assert.deepEqual(final.records,final.helperRecords);assert.deepEqual(final.outsiderRecords,[]);assert.deepEqual(final.coordination.cy.open,[]);assert.deepEqual(final.coordination.cy.terminalCounts,{});assert.deepEqual(final.coordination.ada.terminalCounts,{[expected]:1});assert.deepEqual(own.cy.episodes,[]);
  assert.equal(Boolean(final.records[0].proofEventId),mode==='ACCEPT');
  return {mode,initial,proposed,responded,final,own,proof,coldReopen:true};
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){console.log(JSON.stringify({schemaVersion:1,scope:'Synthetic logical room, goal assigned in seed, existing V3 consent and V5 planning, no actor commands after creation; not the Alpha household.',arms:MODES.map(runVoluntaryCoordination)},null,2));}
