import {prepareFounderAuthorityMigration,prepareFounderApprovalUpgrade} from '../dist/core/domain-founder-authority.js';
import {prepareVenueCapabilitiesEnable} from '../dist/core/venue-capabilities.js';
import {preparePracticalHelpEnable,resolvePracticalHelpChange} from '../dist/core/practical-job-help.js';
import {prepareSupportImpactsEnable,prepareSupportOutcomesEnable,prepareHelpCaseOpen,prepareSupportStart,prepareHelpImpact,prepareSupportOutcome} from '../dist/core/help-impacts.js';
import {prepareContactHelpPolicyEnable} from '../dist/core/contact-help-policy.js';
import {prepareAutonomousHelpRequestsEnable} from '../dist/core/autonomous-help-requests.js';
import {prepareFollowUpsEnable} from '../dist/core/help-follow-ups.js';
import {prepareNegotiationsEnable} from '../dist/core/help-negotiations.js';
import {prepareSocialNeedsRouterEnable} from '../dist/core/social-needs.js';
import {prepareAcasSocialSelectionEnable} from '../dist/core/acas-social-selection.js';
import {prepareHelpConsequencesEnable} from '../dist/core/social-help-consequences.js';
import {prepareHelpAutonomyEnable,prepareHelpSchedule,prepareHelpExperienceEnable} from '../dist/core/social-help-fulfillment.js';
import {prepareSocialActionEnable,prepareSocialExperienceEnable,prepareSocialAct} from '../dist/core/social-action-evidence.js';
import {prepareExperienceBridge} from '../dist/core/social-experience.js';
import {prepareLifecycleEnable,prepareTierChange,contactLifecycleView} from '../dist/core/contact-lifecycle.js';
import {prepareLightPresenceEnable,prepareLightPresenceTick,lightPresenceView} from '../dist/core/light-presence.js';
import {prepareGuestWitness,witnessedPresenceView} from '../dist/core/observed-presence.js';
import {prepareGraphEnable,prepareSharedHistory,prepareGraphEncounter,prepareGraphResolution,graphView} from '../dist/core/social-graph.js';
import {personalityAt} from '../dist/core/personality-v2.js';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { canonical } from '../dist/core/canonical.js';
import { canonicalSchedulerState, freezeSchedulerState } from './scheduler-canonical-cache.mjs';
import { scopeKey } from '../dist/core/commands.js';
import {prepare,authorize,applyEvent,replay,initialState,validateSeed,validateScheduler,prepareScheduler,
  nextSchedulerChanges,timeEffects,isDomainState} from '../dist/core/runtime.js';
import {applyDomainEvent,validateDomainState,TRUSTED_REPLAY_VALIDATION} from '../dist/core/domain-v2.js';
import { WorldError } from '../dist/core/types.js';
import {upgradeActionRuntime,upgradeActionRuntimeV3} from '../dist/core/capabilities.js';
import { prepareVenueScenario } from '../dist/core/scheduler.js';
import {recall,suggestHelpResponse} from '../dist/core/social.js';
import {validateArchive,validateEventBundle} from './integrity.mjs';
import {checkpointKey,checkpointPrefixHash,checkpointSeal,verifyCheckpointSeal} from './checkpoint-proof.mjs';
import {OfflineController} from './offline.mjs';
import {exportWorldSave,importWorldSave} from './save.mjs';
import {withCharacterFoundation,prepareCharacterInitialization,describeCharacterForDebug} from '../dist/core/personality.js';
import {prepareAppraisalEnable,appraisalDebugView} from '../dist/core/appraisal.js';
import {prepareLearningEnable,learningDebugView} from '../dist/core/learning.js';
import {prepareIntelligenceEnable,prepareInteraction} from '../dist/core/intelligence.js';
import {prepareSocialNetwork,socialNetworkView,prepareCharacterSketch,prepareContactDeparture} from '../dist/core/social-network.js';
import {prepareGuestIntroduction,prepareGuestMeeting,prepareGuestRelocation,populationView} from '../dist/core/population.js';
import {prepareOriginsEnable,prepareOpportunity,prepareContactRecognition,originView} from '../dist/core/social-opportunity.js';
import {retrieveMemories} from '../dist/core/memory.js';
import {recallPortableEpisodes} from '../dist/core/portable-memory.js';
import {nextMemoryChange,recallDomainMemory} from '../dist/core/domain-memory.js';
import {nextSocialConsequence} from '../dist/core/domain-commitments.js';
import {prepareSocialReportingEnable,prepareSocialReport,prepareSocialRelayEnable,prepareSocialRelay} from '../dist/core/social-action-report.js';
import {prepareGoalsEnable} from '../dist/core/goals.js';
import {prepareWorkOrdersV2Enable} from '../dist/core/work-orders-v2.js';
import {prepareWorkProfilesV3Enable} from '../dist/core/work-orders-v3.js';
import {prepareWorkHelpRequestsEnable} from '../dist/core/work-help-requests.js';
import {prepareWorkHelpCommitmentsEnable} from '../dist/core/work-help-commitments.js';

const digest = value => createHash('sha256').update(canonical(value)).digest('hex');
// Module-local token: only the internal scheduler may reuse a verified load.
const VERIFIED_SCHEDULER_STATE = Symbol('verified-scheduler-state');
const SCHEDULER_CANONICAL_CACHE = Symbol('scheduler-canonical-cache');
// Equality of gameplay state for chunking tests, NOT an integrity checksum.
const semanticDigest = state => { const {version, ...rest}=state; return digest(rest); };
const must = (yes,code,reason) => { if(!yes) throw new WorldError(code,reason); };
// Some SQLite errors already close the transaction; never shadow the actual fault.
function rollbackIfOpen(db) { try { db.exec('ROLLBACK'); } catch (_) { /* original failure wins */ } }

// Read-model cache is never exposed as a mutable game-state capability.
// Freezing once per observed projection avoids accidental cross-query pollution.
function freezeProjection(value){
  if(value===null||typeof value!=='object'||Object.isFrozen(value))return value;
  for(const key of Object.keys(value))freezeProjection(value[key]);
  return Object.freeze(value);
}


export class WorldStore {
  constructor(filename=':memory:',{checkpointKey:externalCheckpointKey=null,schedulerCanonicalCache=true,exclusiveWorldId=null}={}) {
    this._exclusiveWorldId=exclusiveWorldId;
    // Testable performance switch; changing it does not change any persisted data.
    this._schedulerCanonicalCacheEnabled=schedulerCanonicalCache;
    this._checkpointKey=checkpointKey(externalCheckpointKey);
    this.db = new DatabaseSync(filename);
    const rawPrepare=this.db.prepare.bind(this.db),stmtCache=new Map();
    this.db.prepare=sql=>{
      let stmt=stmtCache.get(sql);
      if(!stmt){stmt=rawPrepare(sql);stmtCache.set(sql,stmt);}
      return {
        run:(...a)=>stmt.run(...a),
        get:(...a)=>stmt.get(...a),
        all:(...a)=>stmt.all(...a),
        ...(typeof stmt.iterate==='function'?{iterate:(...a)=>stmt.iterate(...a)}:{})
      };
    };
    // Internal verified projection stamps. A scheduler can reuse a state it just
    // loaded, but only while the DB row still has the exact verified hash.
    this._loadStamps = new WeakMap();
    this._readCache = new Map(); // bounded, verified, immutable host projections
    this.db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS worlds(world_id TEXT PRIMARY KEY, current_seq INTEGER NOT NULL, state_json TEXT NOT NULL, state_hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events(world_id TEXT NOT NULL, seq INTEGER NOT NULL, event_json TEXT NOT NULL,
        PRIMARY KEY(world_id,seq), FOREIGN KEY(world_id) REFERENCES worlds(world_id));
      CREATE TABLE IF NOT EXISTS commands(world_id TEXT NOT NULL, command_key TEXT NOT NULL, digest TEXT NOT NULL, result_json TEXT NOT NULL,
        PRIMARY KEY(world_id,command_key),FOREIGN KEY(world_id) REFERENCES worlds(world_id));
      CREATE TABLE IF NOT EXISTS snapshots(world_id TEXT NOT NULL, seq INTEGER NOT NULL, state_json TEXT NOT NULL, state_hash TEXT NOT NULL,
        PRIMARY KEY(world_id,seq),FOREIGN KEY(world_id) REFERENCES worlds(world_id));
      CREATE TABLE IF NOT EXISTS verified_checkpoints(world_id TEXT NOT NULL, seq INTEGER NOT NULL, prefix_hash TEXT NOT NULL, seal TEXT NOT NULL,
        PRIMARY KEY(world_id,seq),FOREIGN KEY(world_id,seq) REFERENCES snapshots(world_id,seq));
      CREATE TABLE IF NOT EXISTS initial_packages(world_id TEXT PRIMARY KEY, seed_json TEXT NOT NULL, seed_hash TEXT NOT NULL,
        FOREIGN KEY(world_id) REFERENCES worlds(world_id));
      CREATE TABLE IF NOT EXISTS offline_clocks(world_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, state_hash TEXT NOT NULL,
        FOREIGN KEY(world_id) REFERENCES worlds(world_id));
      CREATE TABLE IF NOT EXISTS world_bootstraps(world_id TEXT PRIMARY KEY, contract_version INTEGER NOT NULL,
        request_hash TEXT NOT NULL, bootstrap_seq INTEGER NOT NULL,
        FOREIGN KEY(world_id) REFERENCES worlds(world_id));`);
    this.db.exec("CREATE INDEX IF NOT EXISTS events_by_causation ON events(world_id,json_extract(event_json,'$.causationId'));");
    this.db.exec("CREATE INDEX IF NOT EXISTS action_events_by_execution ON events(world_id,json_extract(event_json,'$.payload.execution.id'),seq) WHERE json_extract(event_json,'$.type') IN ('ActionStartedV2','ActionCompletedV2');");
    this._migrateP03SocialProjection();
  }
  /** Only project an empty P0.4 social state onto proven P0.3 saves.
      The historical EventLog is unchanged and replays to the same extended projection. */
  _migrateP03SocialProjection(){
    const rows=this.db.prepare('SELECT world_id,state_json,state_hash FROM worlds ORDER BY world_id').all();
    for(const row of rows){
      const old=JSON.parse(row.state_json);
      if(old.social!==undefined||isDomainState(old))continue;
      must(digest(old)===row.state_hash,'CORRUPT_STATE','Pre-migration projection corrupted');
      const socialEvents=this.db.prepare(`SELECT event_json FROM events WHERE world_id=? AND (
        event_json LIKE '%"type":"KnowledgeRecorded"%' OR event_json LIKE '%"type":"HelpRequested"%' OR
        event_json LIKE '%"type":"HelpResponded"%' OR event_json LIKE '%"type":"RelationshipAdjusted"%') LIMIT 1`).get(row.world_id);
      must(!socialEvents,'MIGRATION_UNSAFE','A social event cannot exist without a social projection');
      this.db.exec('BEGIN IMMEDIATE');
      try {
        old.social={claims:{},knowledge:{},helpRequests:{}};
        this.db.prepare('UPDATE worlds SET state_json=?,state_hash=? WHERE world_id=?').run(canonical(old),digest(old),row.world_id);
        const snaps=this.db.prepare('SELECT seq,state_json,state_hash FROM snapshots WHERE world_id=?').all(row.world_id);
        for(const snap of snaps){
          const snapshot=JSON.parse(snap.state_json);
          must(digest(snapshot)===snap.state_hash,'CORRUPT_SNAPSHOT','Invalid old snapshot');
          if(snapshot.social===undefined)snapshot.social={claims:{},knowledge:{},helpRequests:{}};
          this.db.prepare('UPDATE snapshots SET state_json=?,state_hash=? WHERE world_id=? AND seq=?').run(canonical(snapshot),digest(snapshot),row.world_id,snap.seq);
        }
        this.db.exec('COMMIT');
      }catch(e){rollbackIfOpen(this.db);throw e;}
    }
  }
  close(){this._readCache.clear();this.db.close();}
  /** Read-only projection. Compare the stored bytes unless a synchronous
   * host transaction already checked them under the same SQLite writer lock. */
  readProjection(worldId){
    const scoped=this._hostProjections?.get(worldId);
    if(scoped)return scoped;
    const row=this.db.prepare('SELECT state_json,state_hash,current_seq FROM worlds WHERE world_id=?').get(worldId);
    must(row,'WORLD_NOT_FOUND',`World ${worldId} missing`);
    const cached=this._readCache.get(worldId);
    if(cached&&cached.version===row.current_seq&&cached.hash===row.state_hash&&
       cached.json===row.state_json){
      this._hostProjections?.set(worldId,cached.state);
      return cached.state;
    }
    const state=JSON.parse(row.state_json);
    must(digest(state)===row.state_hash&&state.version===row.current_seq,
      'CORRUPT_STATE','Projection corrupted');
    must(state.worldId===worldId,'CORRUPT_STATE','World identity mismatch');
    validateScheduler(state);
    must(!isDomainState(state)||!state.memory?.pending.length,
      'UNPAIRED_MEMORY','Persisted memory consequence bundle is incomplete');
    this._rememberProjection(worldId,state,row.state_json,row.state_hash);
    return state;
  }
  _rememberProjection(worldId,state,json,hash){
    freezeProjection(state);
    this._hostProjections?.set(worldId,state);
    this._readCache.delete(worldId);
    this._readCache.set(worldId,{version:state.version,hash,json,state});
    if(this._readCache.size>4)this._readCache.delete(this._readCache.keys().next().value);
  }
  load(worldId){
    const row = this.db.prepare('SELECT state_json,state_hash,current_seq FROM worlds WHERE world_id=?').get(worldId);
    must(row,'WORLD_NOT_FOUND',`World ${worldId} missing`);
    // A host read may already have fully authenticated and frozen this exact
    // canonical state. Checking the complete persisted JSON, version and hash
    // again BEFORE cloning prevents stale or same-version tampered reads.
    // Never hand the frozen projection to a mutable reducer; every load()
    // caller receives an independent copy with a fresh verified load stamp.
    const observed=this._readCache.get(worldId);
    if(observed&&observed.version===row.current_seq&&observed.hash===row.state_hash&&
       observed.json===row.state_json){
      const state=JSON.parse(observed.json);
      this._loadStamps.set(state,{worldId,version:row.current_seq,hash:row.state_hash});
      return state;
    }
    const state=JSON.parse(row.state_json);
    if(digest(state)!==row.state_hash||state.version!==row.current_seq){
      const encoded=canonical(state),offset=[...encoded].findIndex((c,i)=>c!==row.state_json[i]);
      const storedHash=createHash('sha256').update(row.state_json).digest('hex');
      throw new WorldError('CORRUPT_STATE',`Projection corrupted at ${row.current_seq} (version ${state.version}, stored bytes match hash ${storedHash===row.state_hash}, text difference at ${offset})`);
    }
    must(state.worldId===worldId,'CORRUPT_STATE','World identity mismatch');
    validateScheduler(state);
    must(!isDomainState(state)||!state.memory?.pending.length,'UNPAIRED_MEMORY','Persisted memory consequence bundle is incomplete');
    this._loadStamps.set(state,{worldId,version:row.current_seq,hash:row.state_hash});
    return state;
  }
  events(worldId, after=0){
    return this.db.prepare('SELECT seq,event_json FROM events WHERE world_id=? AND seq>? ORDER BY seq').all(worldId,after).map(r=>{const ev=JSON.parse(r.event_json);must(ev.seq===r.seq,'REPLAY_ERROR','Indexed event sequence mismatch');return ev;});
  }
  /** Host-only access to an execution's latest journal receipt, including
   * those evicted from V2's bounded in-state cache. This is a read-only view;
   * verify(worldId) separately authenticates the entire event chain. */
  actionReceipt(worldId,executionId){
    must(typeof executionId==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(executionId)&&
      !executionId.split('.').some(x=>['constructor','__proto__','prototype'].includes(x)),
      'INVALID_READ','Invalid action receipt ID');
    this.load(worldId); // same world hash and structure checks as all host reads
    const row=this.db.prepare(`SELECT seq,event_json FROM events WHERE world_id=? AND
      json_extract(event_json,'$.payload.execution.id')=? AND
      json_extract(event_json,'$.type') IN ('ActionStartedV2','ActionCompletedV2')
      ORDER BY seq DESC LIMIT 1`).get(worldId,executionId);
    if(!row)return null;
    const event=JSON.parse(row.event_json);
    must(event.seq===row.seq&&event.worldId===worldId&&event.payload?.execution?.id===executionId&&
      ['ActionStartedV2','ActionCompletedV2'].includes(event.type),'CORRUPT_EVENTS','Invalid action receipt row');
    return {eventId:event.eventId,seq:event.seq,execution:event.payload.execution};
  }
  create(seed){
    validateSeed(seed);
    must(!this.db.prepare('SELECT world_id FROM worlds WHERE world_id=?').get(seed.worldId),'WORLD_EXISTS','World already exists');
    const event={worldId:seed.worldId,seq:1,eventId:`${seed.worldId}:1`,type:'WorldInitialized',schemaVersion:seed.schemaVersion===3?2:1,rulesetVersion:seed.rulesetVersion,
      simMinute:seed.simMinute,recordedAt:new Date().toISOString(),actorId:null,affectedIds:seed.people.map(p=>p.id),
      causationId:'seed-confirmation',payload:{seed},visibility:'INTERNAL',authorizationRef:null};
    const state=applyEvent(null,event);
    const nested=this._atomicHost===true;
    this.db.exec(nested?'SAVEPOINT alw_create':'BEGIN IMMEDIATE');
    try {
      this.db.prepare('INSERT INTO worlds VALUES(?,?,?,?)').run(seed.worldId,1,canonical(state),digest(state));
      this.db.prepare('INSERT INTO events VALUES(?,?,?)').run(seed.worldId,1,canonical(event));
      this.db.prepare('INSERT INTO initial_packages VALUES(?,?,?)').run(seed.worldId,canonical(seed),digest(seed));
      this.db.exec(nested?'RELEASE alw_create':'COMMIT');
    } catch(e) {
      if(nested){try{this.db.exec('ROLLBACK TO alw_create; RELEASE alw_create');}catch{}}
      else rollbackIfOpen(this.db);
      throw e;
    }
    return state;
  }
  /** M1c: one durable transaction for the full host bootstrap. A world ID is
   * the retry key; metadata never changes canonical events or old state hashes.
   * Fault hooks are internal test controls, absent from the SDK actor ports. */
  bootstrapWorld(input,{enableScheduler=true,schedulerSeed=173,venueDefinitions=null}={},
      {injectFailure,onBoundary,resumeVerification='strict'}={}){
    must(['strict','checkpoint'].includes(resumeVerification),'INVALID_BOOTSTRAP','Invalid resume verification mode');
    if(resumeVerification==='checkpoint')must(this._checkpointKey,'CHECKPOINT_KEY_REQUIRED','Externally keyed checkpoint verification requires a key');
    validateSeed(input);
    must(typeof enableScheduler==='boolean','INVALID_BOOTSTRAP','enableScheduler must be boolean');
    if(input.schemaVersion===3)must(venueDefinitions===null,'INVALID_BOOTSTRAP','Domain V2 uses contexts, not legacy venues');
    const seed=input.schemaVersion===1&&!input.characters?
      withCharacterFoundation(input,{generationSeed:509,generatorVersion:1}):input;
    const definitions=seed.schemaVersion===2?(venueDefinitions??seed.portableVenues??null):null;
    const initial=initialState(seed);
    if(definitions)prepareVenueCapabilitiesEnable(initial,definitions);
    if(enableScheduler)prepareScheduler(initial,schedulerSeed);
    const config={enableScheduler,schedulerSeed:enableScheduler?schedulerSeed:null,venueDefinitions:definitions};
    const requestHash=digest({contractVersion:1,seed,...config});
    const boundary=name=>{
      if(onBoundary)onBoundary(name);
      if(injectFailure===name)throw new Error(`FAULT:${name}`);
    };
    must(!this._atomicHost,'HOST_BUSY','Nested host bootstrap is not allowed');
    boundary('before_begin');
    this.db.exec('BEGIN IMMEDIATE');this._atomicHost=true;
    let committed=false;
    try{
      boundary('after_begin');
      if(this._exclusiveWorldId!==null){
        must(seed.worldId===this._exclusiveWorldId,'WORLD_IDENTITY_CONFLICT','Unexpected world identity');
        const foreign=this.db.prepare('SELECT 1 FROM worlds WHERE world_id<>? LIMIT 1').get(this._exclusiveWorldId);
        must(!foreign,'WORLD_IDENTITY_CONFLICT','Existing journal belongs to a different world');
      }
      const exists=this.db.prepare('SELECT current_seq FROM worlds WHERE world_id=?').get(seed.worldId);
      if(exists){
        const receipt=this.db.prepare('SELECT * FROM world_bootstraps WHERE world_id=?').get(seed.worldId);
        must(receipt,'WORLD_EXISTS','Existing world has no bootstrap receipt; open it explicitly');
        must(receipt.contract_version===1&&/^[a-f0-9]{64}$/.test(receipt.request_hash)&&
          Number.isSafeInteger(receipt.bootstrap_seq)&&receipt.bootstrap_seq>=1&&receipt.bootstrap_seq<=exists.current_seq,
          'CORRUPT_BOOTSTRAP','Invalid bootstrap receipt');
        must(receipt.request_hash===requestHash,'BOOTSTRAP_CONFLICT','World ID already used with different seed or bootstrap options');
        // A host may explicitly opt into an externally sealed checkpoint.
        // No checkpoint => perform the original strict archive audit. A
        // present but invalid checkpoint is NEVER silently trusted or reset.
        const hasCheckpoint=!!this.db.prepare('SELECT 1 FROM verified_checkpoints WHERE world_id=? LIMIT 1').get(seed.worldId);
        if(resumeVerification==='checkpoint'&&hasCheckpoint)
          this.restoreVerifiedCheckpoint(seed.worldId);
        else this.verify(seed.worldId);
        this._verifyBootstrapPrefix(seed,config,receipt.bootstrap_seq);
        const current=this.load(seed.worldId);
        if(resumeVerification==='checkpoint'&&!hasCheckpoint)
          // One complete strict audit has already succeeded in this transaction.
          // Attest that exact state without running the expensive audit again.
          this._sealVerifiedState(seed.worldId,current);
        this.db.exec('COMMIT');committed=true;
        return current;
      }
      this.create(seed);boundary('after_seed');
      if(definitions)this.enableVenueCapabilitiesV1(seed.worldId,definitions);
      boundary('after_venues');
      if(enableScheduler)this.startScheduler(seed.worldId,schedulerSeed);
      boundary('after_scheduler');
      if(enableScheduler&&seed.portableMemory)this.enableSocialEncounters(seed.worldId);
      boundary('after_social');
      const state=this.load(seed.worldId);
      this.db.prepare('INSERT INTO world_bootstraps VALUES(?,?,?,?)').run(seed.worldId,1,requestHash,state.version);
      boundary('after_receipt');boundary('before_commit');
      this.db.exec('COMMIT');committed=true;
      boundary('after_commit');
      return state;
    }catch(e){if(!committed)rollbackIfOpen(this.db);throw e;}
    finally{this._atomicHost=false;}
  }
  /** A retry receipt must agree with the original event prefix, including the
   * actual scheduler seed. It cannot adopt or reconfigure an archived world. */
  _verifyBootstrapPrefix(seed,config,end){
    const events=this.events(seed.worldId).slice(0,end);
    must(events.length===end&&digest(events[0]?.payload.seed)===digest(seed),
      'CORRUPT_BOOTSTRAP','Bootstrap seed differs from the journal');
    let state=applyEvent(null,events[0]),index=1;
    const consume=change=>{
      const e=events[index++];
      must(e&&e.type===change.type&&e.actorId===change.actorId&&e.visibility===change.visibility&&
        canonical(e.affectedIds)===canonical(change.affectedIds)&&canonical(e.payload)===canonical(change.payload),
        'CORRUPT_BOOTSTRAP','Bootstrap options differ from the journal');
      state=applyEvent(state,e);
    };
    if(config.venueDefinitions)consume(prepareVenueCapabilitiesEnable(state,config.venueDefinitions));
    if(config.enableScheduler)consume(prepareScheduler(state,config.schedulerSeed));
    if(config.enableScheduler&&seed.portableMemory)consume({type:'SocialAutonomyEnabled',actorId:null,
      affectedIds:[],payload:{enabled:true},visibility:'INTERNAL'});
    must(index===end,'CORRUPT_BOOTSTRAP','Unexpected bootstrap event boundary');
  }
  /** Explicit host-only event migration; historical events and old receipts stay intact. */
  upgradeActionLedger(worldId,opts={}){
    const key='action-ledger-upgrade-v2',requestDigest=digest({kind:'upgradeActionLedger',contractVersion:1});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    must(isDomainState(state),'INVALID_ACTION_STATE','Action ledger upgrade is Domain V2 only');
    return this._commit(worldId,key,requestDigest,[upgradeActionRuntime(state)],{preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Explicit migration, never called on startup. Prove the complete old
   * history first and append one event without altering earlier receipts. */
  enableFounderAuthority(worldId,opts={}){
    const key='founder-authority-enable-v1',requestDigest=digest({kind:'enableFounderAuthority',contractVersion:1});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    const verified=this.verify(worldId);
    const state=this.load(worldId);
    must(isDomainState(state)&&state.version===verified.version&&digest(state)===verified.stateHash,'STALE_WORLD','World changed after founder audit');
    const genesis=this._founderGenesis(worldId);
    return this._commit(worldId,key,requestDigest,[prepareFounderAuthorityMigration(state,genesis)],{preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  upgradeFounderApprovalPolicy(worldId,opts={}){
    const key='founder-approval-upgrade-v2',requestDigest=digest({kind:'upgradeFounderApprovalPolicy',contractVersion:2});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    const verified=this.verify(worldId),state=this.load(worldId);
    must(isDomainState(state)&&state.version===verified.version&&digest(state)===verified.stateHash,'STALE_WORLD','World changed after founder policy audit');
    return this._commit(worldId,key,requestDigest,[prepareFounderApprovalUpgrade(state)],{preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  _founderGenesis(worldId){
    const row=this.db.prepare('SELECT seed_json,seed_hash FROM initial_packages WHERE world_id=?').get(worldId);
    const event=this.db.prepare('SELECT event_json FROM events WHERE world_id=? AND seq=1').get(worldId);
    must(row&&event,'CORRUPT_SEED','Missing founder genesis');
    const seed=JSON.parse(row.seed_json),first=JSON.parse(event.event_json);
    must(seed.worldId===worldId&&digest(seed)===row.seed_hash&&first.type==='WorldInitialized'&&first.seq===1&&first.worldId===worldId&&digest(first.payload.seed)===row.seed_hash,'CORRUPT_SEED','Founder genesis mismatch');
    validateSeed(seed);return seed;
  }
  /** Host-only V2 -> V3. A strict full journal check precedes removal of the
   * in-projection ID set. Any pre-existing duplicate blocks the migration. */
  upgradeActionLedgerV3(worldId,opts={}){
    const key='action-ledger-upgrade-v3',requestDigest=digest({kind:'upgradeActionLedgerV3',contractVersion:1});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    this.verify(worldId,{snapshots:false});
    const state=this.load(worldId);
    must(isDomainState(state),'INVALID_ACTION_STATE','V3 action ledger upgrade is Domain V2 only');
    return this._commit(worldId,key,requestDigest,[upgradeActionRuntimeV3(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P0.7 new-world entry point: profile seed is frozen in WorldInitialized atomically. */
  createPersonalityWorld(seed,options={generationSeed:509,generatorVersion:1}){
    return this.create(withCharacterFoundation(seed,options));
  }
  /** Explicit, versioned opt-in for existing worlds; never exposed on actor ports. */
  initializeCharacters(worldId,options,opts={}){
    const key='character-foundation-enable-v1';
    const requestDigest=digest({kind:'initializeCharacters',options});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareCharacterInitialization(state,options)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P0.8a host-only explicit opt-in: no replay/backfill and no NPC/actor port. */
  enableAppraisals(worldId,opts={}){
    const key='appraisal-enable-v1';
    const requestDigest=digest({kind:'enableAppraisals',schemaVersion:1,ruleVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareAppraisalEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P0.8b trusted-host opt-in; no backfill or exposed actor action. */
  enableLearning(worldId,opts={}){
    const key='learning-enable-v1';
    const requestDigest=digest({kind:'enableLearning',schemaVersion:1,ruleVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareLearningEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  inspectLearning(worldId,personId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Private learning inspection requires developer mode');
    return learningDebugView(this.load(worldId),personId);
  }
  /** Optional operational jobs; deliberately absent from every actor port. */
  enableGoalsJobs(worldId,opts={}){
    const key='goals-jobs-enable-v1',requestDigest=digest({kind:'enableGoalsJobs',schemaVersion:1,ruleVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    must(!state.workProfilesV3,'POLICY_DENIED','V3 work profiles cannot coexist with V1 goals');
    return this._commit(worldId,key,requestDigest,[prepareGoalsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** ACAS-4a: opt in to the versioned, generic shift-backed solo-work ledger. */
  enableWorkOrdersV2(worldId,opts={}){
    const key='work-orders-enable-v2',requestDigest=digest({kind:'enableWorkOrdersV2',contractVersion:2});
    const prior=this._existing(worldId,key,requestDigest);if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareWorkOrdersV2Enable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** ACAS-4b: new profile system, intentionally exclusive with V1/V2. */
  enableWorkProfilesV3(worldId,opts={}){
    const key='work-profiles-enable-v3',requestDigest=digest({kind:'enableWorkProfilesV3',contractVersion:3});
    const prior=this._existing(worldId,key,requestDigest);if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareWorkProfilesV3Enable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** ACAS-5b: NPC work-help proposals; consent never credits V3 work minutes. */
  enableWorkHelpRequestsV1(worldId,opts={}){
    const key='work-help-requests-enable-v1',requestDigest=digest({kind:'enableWorkHelpRequestsV1',contractVersion:1});
    const prior=this._existing(worldId,key,requestDigest);if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareWorkHelpRequestsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** ACAS-5c: host-only opt-in to atomic two-party reservations (not performed work). */
  enableWorkHelpCommitmentsV1(worldId,opts={}){
    const key='work-help-commitments-enable-v1',requestDigest=digest({kind:'enableWorkHelpCommitmentsV1',contractVersion:1});
    const prior=this._existing(worldId,key,requestDigest);if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareWorkHelpCommitmentsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P0.9 migration is explicit and atomic; no retroactive experiences or avatar identity. */
  enableSocialIntelligence(worldId,config,opts={}){
    const key='social-intelligence-enable-v1',requestDigest=digest({kind:'enableSocialIntelligence',config});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareIntelligenceEnable(state,config)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P1.0: explicit, non-retroactive social network initialization; no NPC/actor access. */
  configureSocialNetwork(worldId,config,opts={}){
    const key='social-network-configure-v1',requestDigest=digest({kind:'configureSocialNetwork',config});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSocialNetwork(state,config)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  inspectSocialNetwork(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Network inspection requires developer mode');
    return socialNetworkView(this.load(worldId));
  }
  /** Author-defined candidate; NOT a spawned simulation agent until a separate population migration. */
  registerCharacterSketch(worldId,{idempotencyKey,profile},opts={}){
    const requestDigest=digest({kind:'registerCharacterSketch',profile});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareCharacterSketch(state,profile)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** A verified host narrative status, never a deletion of history or simulated movement. */
  recordContactDeparture(worldId,{idempotencyKey,request},opts={}){
    const requestDigest=digest({kind:'recordContactDeparture',request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareContactDeparture(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Introduce a pre-authored 1-4 sentence sketch as a no-LLM, unscheduled acquaintance. */
  introduceGuest(worldId,{idempotencyKey,request},opts={}){
    const requestDigest=digest({kind:'introduceGuest',request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareGuestIntroduction(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  recordGuestMeeting(worldId,{idempotencyKey,request},opts={}){
    const requestDigest=digest({kind:'recordGuestMeeting',request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareGuestMeeting(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  relocateGuest(worldId,{idempotencyKey,request},opts={}){
    const requestDigest=digest({kind:'relocateGuest',request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareGuestRelocation(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }

  /** Opt-in source-backed social population, preserving existing saves and all legacy events. */
  enableSocialOrigins(worldId,opts={}){
    const key='social-origins-enable-v1',requestDigest=digest({kind:'enableSocialOrigins',version:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareOriginsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Host-attested attendees, bounded venue and time. No guest identity spawned yet. */
  openSocialOpportunity(worldId,{idempotencyKey,request},opts={}){
    const requestDigest=digest({kind:'openSocialOpportunity',request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareOpportunity(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Only a recognized encounter creates an inexpensive, stable guest identity. */
  recognizeSocialContact(worldId,{idempotencyKey,request},opts={}){
    const requestDigest=digest({kind:'recognizeSocialContact',request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareContactRecognition(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Trusted-host projection only. Expose to NPCs via createCompanionPort.socialOrigins(). */
  socialOriginsFor(worldId,personId){return originView(this.load(worldId),personId);}

  /** P1.2 explicit migration; never called implicitly while loading old saves. */
  enableSocialExperienceBridge(worldId,opts={}){
    return this._graphCommand(worldId,'social-experience-bridge-enable-v1','enableSocialExperienceBridge',{},prepareExperienceBridge,opts);
  }
  /** P1.3-A trusted-host opt-in: creates a versioned roster only, no additional scheduler NPC. */
  enableContactLifecycle(worldId,opts={}){
    return this._graphCommand(worldId,'contact-lifecycle-enable-v1','enableContactLifecycle',{},prepareLifecycleEnable,opts);
  }
  /** Host-approved bounded tier transition. Never grants a lightweight guest actor authority. */
  changeContactTier(worldId,{idempotencyKey,request},opts={}){
    return this._graphCommand(worldId,idempotencyKey,'changeContactTier',request,prepareTierChange,opts);
  }
  inspectContactLifecycle(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Private focus roster requires developer mode');
    return contactLifecycleView(this.load(worldId));
  }
  /** P1.3-B trusted opt-in: deterministic guest plans, never witnessed attendance. */
  enableLightPresence(worldId,opts={}){
    return this._graphCommand(worldId,'light-presence-enable-v1','enableLightPresence',{},prepareLightPresenceEnable,opts);
  }
  inspectLightPresence(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Light presence plans require developer mode');
    return lightPresenceView(this.load(worldId));
  }
  /** P1.3-C: one trusted observation, one source-linked opportunity, one
   * deterministic AUTO decision. All three events commit atomically.
   * The guest's inferred plan is NOT consulted and cannot trigger this API.
   */
  observeAndEvaluateGuest(worldId,{idempotencyKey,request},opts={}){
    must(typeof idempotencyKey==='string'&&idempotencyKey.length>0&&idempotencyKey.length<=75,
      'BAD_IDEMPOTENCY_KEY','Observation keys must fit all atomic subcommands');
    const hash=digest({kind:'observeAndEvaluateGuest',request});
    const existing=this._existing(worldId,idempotencyKey,hash);
    if(existing){
      const o=this._existing(worldId,`${idempotencyKey}:opportunity`,digest({kind:'observedOpportunity',request}));
      const r=this._existing(worldId,`${idempotencyKey}:auto`,digest({kind:'observedAuto',request}));
      must(o&&r,'CORRUPT_COMMANDS','Atomic observation chain incomplete');
      const event=this.events(worldId).find(e=>e.eventId===r.eventIds[0]);
      return {status:'COMMITTED',duplicate:true,witnessEventId:existing.eventIds[0],opportunityId:o.eventIds[0],
        resultEventId:r.eventIds[0],engaged:event?.payload?.outcomes?.[0]?.engaged??false};
    }
    this._guardCatchup(worldId);
    must(!this._atomicHost,'ATOMIC_HOST_BUSY','Nested host transaction not allowed');
    const before=this.load(worldId);const witness=prepareGuestWitness(before,request);
    this.db.exec('BEGIN IMMEDIATE');this._atomicHost=true;
    try{
      const a=this._commit(worldId,idempotencyKey,hash,[witness],{preparedVersion:before.version});
      if(opts.injectFailure==='after_witness')throw new Error('FAULT:after_witness');
      const w=a.eventIds[0],observed=this.load(worldId);
      const opportunity={kind:'PUBLIC',locationId:request.locationId,participantIds:[request.witnessId],
        guestIds:[request.guestId],sketchIds:[],ambientCount:0,facilitatorId:null,witnessEventId:w};
      const b=this._commit(worldId,`${idempotencyKey}:opportunity`,digest({kind:'observedOpportunity',request}),
        [prepareOpportunity(observed,opportunity)],{preparedVersion:observed.version});
      if(opts.injectFailure==='after_opportunity')throw new Error('FAULT:after_opportunity');
      const opportunityId=b.eventIds[0],ready=this.load(worldId);
      const auto=prepareGraphResolution(ready,{opportunityId});
      const c=this._commit(worldId,`${idempotencyKey}:auto`,digest({kind:'observedAuto',request}),
        [auto],{preparedVersion:ready.version});
      if(opts.injectFailure==='after_auto')throw new Error('FAULT:after_auto');
      this.db.exec('COMMIT');
      return {status:'COMMITTED',duplicate:false,witnessEventId:w,opportunityId,
        resultEventId:c.eventIds[0],engaged:auto.payload.outcomes[0]?.engaged??false};
    }catch(e){rollbackIfOpen(this.db);throw e;}
    finally{this._atomicHost=false;}
  }
  inspectWitnessedPresence(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Witnesses require developer mode');
    return witnessedPresenceView(this.load(worldId));
  }
  enableSocialGraph(worldId,opts={}){
    return this._graphCommand(worldId,'social-graph-enable-v1','enableSocialGraph',{},prepareGraphEnable,opts);
  }
  confirmSharedHistory(worldId,{idempotencyKey,request},opts={}){
    return this._graphCommand(worldId,idempotencyKey,'confirmSharedHistory',request,prepareSharedHistory,opts);
  }
  recordSocialEncounter(worldId,{idempotencyKey,request},opts={}){
    return this._graphCommand(worldId,idempotencyKey,'recordSocialEncounter',request,prepareGraphEncounter,opts);
  }
  resolveSocialOpportunity(worldId,{idempotencyKey,opportunityId},opts={}){
    return this._graphCommand(worldId,idempotencyKey,'resolveSocialOpportunity',{opportunityId},prepareGraphResolution,opts);
  }
  _graphCommand(worldId,key,kind,request,prepareChange,opts){
    const requestDigest=digest({kind,request});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareChange(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  inspectSocialGraph(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Full social graph requires developer mode');
    return graphView(this.load(worldId));
  }
  inspectPersonalityV2(worldId,personId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Innate traits require developer mode');
    return personalityAt(this.load(worldId),personId);
  }

  inspectPopulation(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Population inspection requires developer mode');
    return populationView(this.load(worldId));
  }
  /** A2-02h: explicit host-only opt-in, never exposed through NPC/player ports. */
  enableDirectHelpContactPolicy(worldId,opts={}){
    const key='contact-help-policy-enable-v1';
    const requestDigest=digest({kind:'enableDirectHelpContactPolicy',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareContactHelpPolicyEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** A2-02i – separate host-only switch for need-driven NPC help requests. */
  enableAutonomousHelpRequests(worldId,opts={}){
    const key='autonomous-help-requests-enable-v1';
    const requestDigest=digest({kind:'enableAutonomousHelpRequests',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareAutonomousHelpRequestsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** A2-02j.1a: separate forward-only host opt-in for the modeled need router. */
  enableSocialNeedsRouter(worldId,opts={}){
    const key='social-needs-router-enable-v1';
    const requestDigest=digest({kind:'enableSocialNeedsRouter',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSocialNeedsRouterEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** ACAS-3: explicitly enable only loneliness-initiation selection, never executor rights. */
  enableAcasSocialSelection(worldId,opts={}){
    const key='acas-social-selection-enable-v1';
    const requestDigest=digest({kind:'enableAcasSocialSelection',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareAcasSocialSelectionEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** j.1b host-only explicit opt-in for bounded counter-offer acceptance. */
  enableHelpNegotiations(worldId,opts={}){
    const key='help-negotiations-enable-v1';
    const requestDigest=digest({kind:'enableHelpNegotiations',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareNegotiationsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** A2-02j.1b.2: explicit host-only neutral follow-up, never on NPC/player ports. */
  enableHelpFollowUps(worldId,opts={}){
    const key='help-follow-ups-enable-v1';
    const requestDigest=digest({kind:'enableHelpFollowUps',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareFollowUpsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** A2-02j: separate host-only causal consequences (no trust mutation). */
  enableHelpConsequences(worldId,opts={}){
    const key='social-help-consequences-enable-v1';
    const requestDigest=digest({kind:'enableHelpConsequences',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareHelpConsequencesEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** j.1c: host-only opt-in for evidence-backed, timed emotional support. */
  enableSupportImpacts(worldId,opts={}){
    const key='support-impacts-enable-v1';
    const requestDigest=digest({kind:'enableSupportImpacts',contractVersion:1});
    const old=this._existing(worldId,key,requestDigest);if(old)return {...old,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSupportImpactsEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** j.1c.2: future-session-only modeled quality and helper energy cost. */
  enableSupportOutcomes(worldId,opts={}){
    const key='support-outcomes-enable-v1';
    const requestDigest=digest({kind:'enableSupportOutcomes',contractVersion:1});
    const old=this._existing(worldId,key,requestDigest);if(old)return {...old,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSupportOutcomesEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** j.1c.3: host-only voluntary collaboration on actual operational jobs. */
  enablePracticalJobHelp(worldId,opts={}){
    const key='practical-job-help-enable-v1';
    const requestDigest=digest({kind:'enablePracticalJobHelp',contractVersion:1});
    const old=this._existing(worldId,key,requestDigest);if(old)return {...old,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[preparePracticalHelpEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P1.6 E1: separate forward-only scheduler autonomy opt-in, never on actor ports. */
  enableAutonomousHelp(worldId,opts={}){
    const key='social-help-autonomy-enable-v1';
    const requestDigest=digest({kind:'enableAutonomousHelp',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareHelpAutonomyEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** E2 opt-in for event-backed memories of verified future autonomous NPC help only. */
  enableAutonomousHelpExperiences(worldId,opts={}){
    const key='social-help-experience-enable-v1';
    const requestDigest=digest({kind:'enableAutonomousHelpExperiences',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareHelpExperienceEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P1.6-A2: explicit host-only opt-in; no backfill of earlier social events. */
  enableSocialActionEvidence(worldId,opts={}){
    const key='social-action-evidence-enable-v1';
    const requestDigest=digest({kind:'enableSocialActionEvidence',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSocialActionEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P1.6-A2-02c: explicit, forward-only private participant-memory projection. */
  enableSocialActionExperiences(worldId,opts={}){
    const key='social-action-experience-enable-v1';
    const requestDigest=digest({kind:'enableSocialActionExperiences',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSocialExperienceEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Trusted-host attestation; intentionally unavailable on the public/companion ports. */
  confirmSocialAct(worldId,{idempotencyKey,request},opts={}){
    must(typeof idempotencyKey==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(idempotencyKey),
      'BAD_IDEMPOTENCY_KEY','Invalid social act request ID');
    const requestDigest=digest({kind:'confirmSocialAct',contractVersion:1,request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareSocialAct(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** D1 opt-in for first-hand, explicitly delivered help reports; no historical backfill. */
  enableSocialActionReporting(worldId,opts={}){
    const key='social-action-reporting-enable-v1';
    const requestDigest=digest({kind:'enableSocialActionReporting',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSocialReportingEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Trusted host attests an actual in-person report; never available to NPC/public ports. */
  deliverSocialReport(worldId,{idempotencyKey,request},opts={}){
    must(typeof idempotencyKey==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(idempotencyKey),
      'BAD_IDEMPOTENCY_KEY','Invalid report delivery ID');
    const requestDigest=digest({kind:'deliverSocialReport',contractVersion:1,request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareSocialReport(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** D2 explicit forward-only opt-in, distinct from D1 first-hand narration. */
  enableSocialReportRelay(worldId,opts={}){
    const key='social-report-relay-enable-v1';
    const requestDigest=digest({kind:'enableSocialReportRelay',contractVersion:1});
    const previous=this._existing(worldId,key,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareSocialRelayEnable(state)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** D2 trusted host attests a second-hand oral transmission; no NPC/public write API. */
  relaySocialReport(worldId,{idempotencyKey,request},opts={}){
    must(typeof idempotencyKey==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(idempotencyKey),
      'BAD_IDEMPOTENCY_KEY','Invalid relay delivery ID');
    const requestDigest=digest({kind:'relaySocialReport',contractVersion:1,request});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareSocialRelay(state,request)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** Trusted host submits an actual external interaction, never a provider-proposed world change. */
  recordInteraction(worldId,{idempotencyKey,actorId,partnerId,kind},opts={}){
    const requestDigest=digest({kind:'recordInteraction',actorId,partnerId,interaction:kind});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[prepareInteraction(state,actorId,partnerId,kind)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  recordBiographyClaim(worldId,{idempotencyKey,ownerId,text}){
    const requestDigest=digest({kind:'biographyClaim',ownerId,text});
    const previous=this._existing(worldId,idempotencyKey,requestDigest);
    if(previous)return {...previous,duplicate:true};
    this._guardCatchup(worldId);const state=this.load(worldId);
    return this._commit(worldId,idempotencyKey,requestDigest,[{type:'MemoryClaimRecorded',actorId:null,affectedIds:[ownerId],
      visibility:'PRIVATE',payload:{ownerId,text}}],{preparedVersion:state.version});
  }
  /** Only distribute a bound capability from createCompanionPort, never this caller-selected ID API. */
  memoriesFor(worldId,ownerId,query='',options={}){return retrieveMemories(this.load(worldId),ownerId,query,options);}
  inspectIntelligence(worldId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Intelligence inspection requires developer mode');
    const state=this.load(worldId);
    return {worldId,simMinute:state.simMinute,version:state.version,agents:state.scheduler.agents,intelligence:state.intelligence,
      relationships:state.relationships,events:this.events(worldId).slice(-20)};
  }
  inspectAppraisals(worldId,personId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Private appraisal inspection requires developer mode');
    return appraisalDebugView(this.load(worldId),personId);
  }
  /** Explicit host debug read. Never distribute this full view to NPCs or public clients. */
  inspectCharacter(worldId,personId,{mode}={}){
    must(mode==='developer','POLICY_DENIED','Full character inspection requires explicit developer mode');
    const state=this.load(worldId);
    const view=describeCharacterForDebug(state,personId);
    return {...view,profile:state.characters.profiles.find(p=>p.personId===personId)};
  }
  /** Public card: no innate/private traits are declared publicly by the v1 generator. */
  publicCharacterCard(worldId,personId){
    const state=this.load(worldId);
    must(Object.hasOwn(state.people,personId),'UNKNOWN_PERSON','Unknown card subject');
    return {rendererVersion:1,personId,name:state.people[personId].name,
      text:'Noch keine öffentlich belegte Charakterbeschreibung verfügbar.'};
  }
  /** Host binds viewerId to its authenticated actor; observations never read hidden traits. */
  characterCardFor(worldId,viewerId,personId){
    const card=this.publicCharacterCard(worldId,personId),state=this.load(worldId);
    must(Object.hasOwn(state.people,viewerId),'UNKNOWN_PERSON','Unknown card viewer');
    const observations=this.events(worldId).filter(e=>e.type==='SocialEncountered'&&
      e.affectedIds.includes(viewerId)&&e.affectedIds.includes(personId)&&viewerId!==personId)
      .slice(-8).map(e=>({eventId:e.eventId,at:e.payload.at,locationId:e.payload.locationId}));
    return {...card,observations,text:observations.length?
      'Aus eigener Teilnahme sind kurze Begegnungen mit dieser Person bekannt. Daraus folgt keine sichere Aussage über ihren inneren Charakter.':card.text};
  }
  _commit(worldId,cmdKey,requestDigest,changes,{injectFailure,preparedVersion,schedulerTarget,[VERIFIED_SCHEDULER_STATE]:verifiedSchedulerState,[SCHEDULER_CANONICAL_CACHE]:canonicalCache}={}){
    must(Array.isArray(changes)&&changes.length>0,'INVALID_COMMAND','Empty event bundle');
    // Only runUntil supplies this internally. The load() stamp proves that the
    // projection was fully hashed and validated; the locked DB comparison below
    // rejects even a same-version replacement/corruption before any event write.
    const stamp=verifiedSchedulerState===undefined?null:this._loadStamps.get(verifiedSchedulerState);
    if(verifiedSchedulerState!==undefined)
      must(stamp?.worldId===worldId&&stamp.version===preparedVersion&&
        verifiedSchedulerState.version===stamp.version,'STALE_WORLD','Scheduler state was not verified');
    const previous=verifiedSchedulerState??this.load(worldId);
    if(injectFailure==='before_begin') throw new Error('FAULT:before_begin');
    let committed=false;
    const nested=this._atomicHost===true;
    this.db.exec(nested?'SAVEPOINT alw_step':'BEGIN IMMEDIATE');
    try {
      if(injectFailure==='after_begin') throw new Error('FAULT:after_begin');
      // Another writer might have committed an identical request since the initial lookup.
      const already=this._existing(worldId,cmdKey,requestDigest);
      if(already){this.db.exec(nested?'RELEASE alw_step':'COMMIT');committed=true;return {...already,duplicate:true};}
      const lockedRow=this.db.prepare('SELECT current_seq,state_hash FROM worlds WHERE world_id=?').get(worldId);
      must(lockedRow&&(!stamp||stamp.hash===lockedRow.state_hash),'STALE_WORLD',
        'Verified scheduler projection differs from the stored projection');
      const dbSeq=lockedRow.current_seq;
      // Bind the real transaction to the version used for policy and calendar preparation.
      // A new load inside _commit alone does NOT establish this precondition.
      must(dbSeq===(preparedVersion??previous.version),'STALE_WORLD','World changed after command preparation');
      must(dbSeq===previous.version,'STALE_WORLD','Concurrent world change');
      // Clock metadata has its own transaction history and must be checked under the writer lock.
      const clock=this.offline(worldId).status();
      if(schedulerTarget===undefined)this._guardCatchup(worldId);
      else if(clock?.pendingTarget!==null&&clock?.pendingTarget!==undefined){
        must(!clock.paused,'CATCHUP_PAUSED','Catch-up is paused');
        must(schedulerTarget===clock.pendingTarget,'CATCHUP_PENDING','Use the persisted catch-up target');
      }
      let state=previous;
      const committedEvents=[];
      const helpResponseIds=new Map();
      const work=[...changes];
      const pendingHelpSchedules=[];
      for(let i=0;i<work.length;i++){
        const c=work[i];
        const seq=state.version+1;
        let payload=c.payload;
        if(c.type==='RelationshipAdjusted'&&typeof payload.evidenceId==='string'&&payload.evidenceId.startsWith('help:')){
          const evidenceKey=payload.evidenceId;
          const sourceId=helpResponseIds.get(evidenceKey);
          must(sourceId,'INVALID_EVIDENCE','A relationship adjustment must reference its committed response');
          payload={...payload,evidenceId:sourceId};
        }
        const event={worldId,seq,eventId:`${worldId}:${seq}`,type:c.type,schemaVersion:isDomainState(state)?2:1,rulesetVersion:state.rulesetVersion,
          simMinute:state.simMinute,recordedAt:new Date().toISOString(),actorId:c.actorId,
          affectedIds:c.affectedIds,causationId:cmdKey,payload,visibility:c.visibility,
          authorizationRef:c.authorizationRef??null};
        if(c.type==='HelpResponded')helpResponseIds.set(`help:${payload.requestId}:${payload.response}`,event.eventId);
        // For V3, the indexed immutable event journal is the authoritative
        // uniqueness registry. Check under BEGIN IMMEDIATE / SAVEPOINT; a
        // concurrent writer or another initiation in this bundle cannot race.
        // Finishes (actorId:null) refer to existing IDs and are not initiations.
        if(isDomainState(state)&&state.actions?.schemaVersion===3&&
            (event.type==='ActionStartedV2'||event.type==='ActionCompletedV2')&&event.actorId!==null){
          const executionId=event.payload?.execution?.id;
          must(typeof executionId==='string','INVALID_ACTION','Missing execution ID');
          const used=this.db.prepare(`SELECT 1 FROM events WHERE world_id=? AND
            json_extract(event_json,'$.payload.execution.id')=? AND
            json_extract(event_json,'$.type') IN ('ActionStartedV2','ActionCompletedV2')
            LIMIT 1`).get(worldId,executionId);
          must(!used,'EXECUTION_EXISTS','Execution ID already used in immutable journal');
        }
        const genesis=event.type==='FounderAuthorityEnabledV1'?this._founderGenesis(worldId):undefined;
        state=(verifiedSchedulerState!==undefined&&isDomainState(state)&&event.schemaVersion===2)?applyDomainEvent(state,event,TRUSTED_REPLAY_VALIDATION,genesis):applyEvent(state,event,genesis);
        this.db.prepare('INSERT INTO events VALUES(?,?,?)').run(worldId,seq,canonical(event));
        committedEvents.push(event);
        const memoryConsequence=isDomainState(state)?(nextMemoryChange(state)??nextSocialConsequence(state)):null;
        if(memoryConsequence)work.splice(i+1,0,memoryConsequence);
        // The accepted NPC commitment gets its two preparations and single action
        // check in the same atomic command as the acceptance, never as a post-hoc guess.
        if(c.type==='HelpCounterAcceptedV1'&&state.socialHelpFulfillment?.enabledByEventId)
          pendingHelpSchedules.push(payload.newRequestId);
        if(c.type==='CommitmentMade'&&state.socialHelpFulfillment?.enabledByEventId&&
          typeof payload.id==='string'&&payload.id.startsWith('help:')){
          const req=state.social.helpRequests[payload.id.slice(5)];
          if(req&&state.people[req.senderId]?.kind==='NPC'&&state.people[req.recipientId]?.kind==='NPC')
            pendingHelpSchedules.push(req.id);
        }
        // Each j.1c event is part of the same SQLite transaction as its source.
        // No host/player can inject a case, session or outcome independently.
        if(c.type==='SchedulerStep'&&payload.practicalAssistFinishProof){
          work.splice(i+1,0,resolvePracticalHelpChange(state,payload.practicalAssistFinishProof));
        }
        if(c.type==='AutonomousHelpRequestedV1'&&state.supportImpacts){
          const proposed=prepareHelpCaseOpen(state,payload.request.id);
          if(proposed)work.splice(i+1,0,proposed);
        }
        if(c.type==='SocialHelpFulfilledV1'&&state.supportImpacts){
          const proposed=prepareSupportStart(state,payload.requestId);
          if(proposed)work.splice(i+1,0,proposed);
        }
        if(c.type==='SupportInteractionCompletedV1'&&state.supportImpacts){
          const proposed=prepareSupportOutcome(state,payload.caseId)??prepareHelpImpact(state,payload.caseId);
          if(proposed)work.splice(i+1,0,proposed);
        }
        // Append only after all original response/relationship consequences.
        // This preserves the legacy HelpResponded atomic fragment unchanged.
        if(i===work.length-1&&pendingHelpSchedules.length)
          work.push(prepareHelpSchedule(state,pendingHelpSchedules.shift()));
        if(injectFailure==='after_event_insert') throw new Error('FAULT:after_event_insert');
        if(injectFailure==='after_memory_insert'&&c.type==='PrivateMemoryAddedV2')throw new Error('FAULT:after_memory_insert');
      }
      must(!state.scheduler.pendingHelpFollowUp,'UNPAIRED_HELP_FOLLOW_UP',
        'Follow-up request must commit with its own NPC scheduler step');
      must(!state.scheduler.lastNegotiationStepEventId,'UNPAIRED_NEGOTIATION',
        'Counter acceptance/expiry must commit with its own scheduler step');
      must(!state.scheduler.pendingAutonomousHelpRequest,'UNPAIRED_HELP_INITIATIVE',
        'NPC request and initiating scheduler step must commit atomically');
      must(!state.scheduler.pendingHelpMissedEvidence,'UNPAIRED_HELP_OUTCOME',
        'Help review and terminal outcome must commit atomically');
      must(!state.scheduler.pendingPracticalHelpStart&&!state.scheduler.pendingPracticalHelpFinish,'UNPAIRED_PRACTICAL_HELP',
        'Voluntary cooperation and its completion must commit with the scheduler step');
      must(!state.scheduler.pendingSupportFinish,'UNPAIRED_SUPPORT',
        'Support finish requires same-bundle signed completion');
      must(!state.scheduler.pendingWorkHelpProof&&!state.scheduler.lastWorkHelpStepEventId,'UNPAIRED_WORK_HELP',
        'NPC work-help decision must commit with its scheduler step');
      must(!state.scheduler.pendingWorkV3Proof,'UNPAIRED_WORK_V3',
        'V3 work transition requires all same-bundle scheduler-linked events');
      must(!state.scheduler.pendingWorkV2Proof,'UNPAIRED_WORK_V2',
        'V2 work transition requires all same-bundle scheduler-linked events');
      must(!state.scheduler.pendingHelpEvidence,'UNPAIRED_HELP_EVIDENCE',
        'Scheduler help step and fulfillment event must commit atomically');
      must(!isDomainState(state)||!state.memory?.pending.length,'UNPAIRED_MEMORY','Source and memory consequences must commit atomically');
      must(!isDomainState(state)||!state.socialCommitments?.pending.length,'UNPAIRED_COMMITMENT','Verified commitment consequences must commit atomically');
      // A resident vote must have the same provenance on first write and on cold replay.
      if(committedEvents[0].type==='ResidencyProspectVotedV1')validateEventBundle(previous,committedEvents,state);
      if(verifiedSchedulerState!==undefined&&isDomainState(state)&&state.version%256===0)validateDomainState(state);
      // Only the trusted COW scheduler stream is eligible. Ordinary commits,
      // imports, migrations, legacy states and verification remain uncached.
      const memoized=!!(stamp&&canonicalCache&&this._schedulerCanonicalCacheEnabled&&isDomainState(state));
      const stateJSON=memoized?canonicalSchedulerState(state,canonicalCache):canonical(state);
      const stateHash=createHash('sha256').update(stateJSON).digest('hex');
      if(memoized)freezeSchedulerState(state);
      this.db.prepare('UPDATE worlds SET current_seq=?,state_json=?,state_hash=? WHERE world_id=? AND current_seq=?')
        .run(state.version,stateJSON,stateHash,worldId,previous.version);
      this._loadStamps.set(state,{worldId,version:state.version,hash:stateHash});
      this._lastCommittedState=state;
      if(injectFailure==='after_state_update') throw new Error('FAULT:after_state_update');
      const result={status:'COMMITTED',eventIds:committedEvents.map(e=>e.eventId),version:state.version,stateHash};
      this.db.prepare('INSERT INTO commands VALUES(?,?,?,?)').run(worldId,cmdKey,requestDigest,canonical(result));
      if(injectFailure==='before_commit') throw new Error('FAULT:before_commit');
      this.db.exec(nested?'RELEASE alw_step':'COMMIT'); committed=true;
      this._hostProjections?.delete(worldId);
      // Ordinary domain commits have already passed full validation. Reuse
      // that proof for readers only while the stored version, hash and bytes
      // still match. A failed outer host transaction clears this projection.
      if(!verifiedSchedulerState&&isDomainState(state))
        this._rememberProjection(worldId,JSON.parse(stateJSON),stateJSON,stateHash);
      if(injectFailure==='after_commit') throw new Error('FAULT:after_commit');
      return result;
    } catch(e) {
      if(!committed){
        if(nested){try{this.db.exec('ROLLBACK TO alw_step; RELEASE alw_step');}catch{}}
        else rollbackIfOpen(this.db);
      }
      throw e;
    }
  }
  _existing(worldId,key,requestDigest){
    must(typeof key==='string' && key.length>0 && key.length<=120 && key!=='seed-confirmation','BAD_IDEMPOTENCY_KEY','Missing or long idempotency key');
    const row=this.db.prepare('SELECT digest,result_json FROM commands WHERE world_id=? AND command_key=?').get(worldId,key);
    if(!row){
      must(!this.db.prepare("SELECT 1 FROM events WHERE world_id=? AND json_extract(event_json,'$.causationId')=? LIMIT 1").get(worldId,key),
        'CORRUPT_COMMANDS','Historical command lost its deduplication record');
      return null;
    }
    this.verify(worldId,{snapshots:false});
    must(row.digest===requestDigest,'IDEMPOTENCY_CONFLICT','Same command key with different payload');
    return JSON.parse(row.result_json);
  }
  submit(worldId,origin,command,opts={}) {
    // SECURITY: origin comes from a host-owned call port, never command.origin.
    const requestDigest=digest({origin,action:command.action,mandateId:command.mandateId??null});
    const existing=this._existing(worldId,command.idempotencyKey,requestDigest);
    if(existing) return {...existing,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    if(command.expectedVersion!==undefined) must(command.expectedVersion===state.version,'STALE_WORLD','Version mismatch');
    const prepared=prepare(state,command.action);
    const shouldConsume=authorize(state,command.action,prepared,origin,command.mandateId);
    const changes=prepared.changes.map(c=>({...c, authorizationRef:shouldConsume?command.mandateId:null}));
    if(shouldConsume) changes.push({type:'MandateConsumed',actorId:null,affectedIds:[state.protagonistId],
      payload:{id:command.mandateId},visibility:'INTERNAL',authorizationRef:command.mandateId});
    return this._commit(worldId,command.idempotencyKey,requestDigest,changes,{injectFailure:opts.injectFailure,preparedVersion:state.version});
  }
  issueMandate(worldId,{id,action,expiresAt,idempotencyKey},opts={}) {
    const requestDigest=digest({kind:'issueMandate',id,action,expiresAt});
    const existing=this._existing(worldId,idempotencyKey,requestDigest);
    if(existing) return {...existing,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    must(typeof id==='string' && id.length>0 && !state.mandates[id],'MANDATE_EXISTS','Invalid mandate ID');
    must(Number.isSafeInteger(expiresAt) && expiresAt>state.simMinute,'MANDATE_EXPIRED','Invalid mandate expiry');
    must(action.actorId===state.protagonistId,'POLICY_DENIED','Can only authorize own avatar');
    const prepared=prepare(state,action);
    authorize(state,action,prepared,'player'); // validate exact scope before issuing
    must(prepared.protectedChanges.length>0 && action.type!=='BATCH','MANDATE_SCOPE','Requires specific personal action');
    const change={type:'MandateIssued',actorId:state.protagonistId,affectedIds:[state.protagonistId],
      payload:{id,actorId:state.protagonistId,scopeKey:scopeKey(action),expiresAt,used:0,maxUses:1,revoked:false},
      visibility:'INTERNAL',authorizationRef:null};
    return this._commit(worldId,idempotencyKey,requestDigest,[change],{injectFailure:opts.injectFailure,preparedVersion:state.version});
  }
  revokeMandate(worldId,{id,idempotencyKey},opts={}) {
    const requestDigest=digest({kind:'revokeMandate',id});
    const existing=this._existing(worldId,idempotencyKey,requestDigest);
    if(existing) return {...existing,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    must(state.mandates[id] && !state.mandates[id].revoked,'MANDATE_INVALID','Unknown/revoked mandate');
    return this._commit(worldId,idempotencyKey,requestDigest,[{type:'MandateRevoked',actorId:state.protagonistId,affectedIds:[state.protagonistId],payload:{id},visibility:'INTERNAL',authorizationRef:null}],{injectFailure:opts.injectFailure,preparedVersion:state.version});
  }
  /** Trusted host entrypoint. Deliberately NOT present on NPC/player ports. */
  startScheduler(worldId, seed=173, opts={}) {
    const state=this.load(worldId);
    must(!state.scheduler.enabled,'SCHEDULER_ACTIVE','Already running');
    const key=`scheduler-start-${seed}`;
    const needsVersion=opts.initialNeedsVersion??2;
    must(needsVersion===1||needsVersion===2,'BAD_NEEDS_VERSION','Unsupported scheduler needs version');
    // Version 1 is host-only compatibility mode for exact historic oracle
    // reproduction. The default (and all existing new callers) remains V2.
    const commandDigest=needsVersion===1?digest({kind:'startScheduler',seed,initialNeedsVersion:1}):digest({kind:'startScheduler',seed});
    return this._commit(worldId,key,commandDigest,[prepareScheduler(state,seed,needsVersion)],{injectFailure:opts.injectFailure,preparedVersion:state.version});
  }
  /** P1.7 host-only: bind social affordances to world locations, never to hard-coded names. */
  enableVenueCapabilitiesV1(worldId,definitions,opts={}){
    const key='venue-capabilities-enable-v1';
    const requestDigest=digest({kind:'enableVenueCapabilitiesV1',definitions});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    return this._commit(worldId,key,requestDigest,[prepareVenueCapabilitiesEnable(state,definitions)],
      {preparedVersion:state.version,injectFailure:opts.injectFailure});
  }
  /** P0.6 opt-in. Old worlds remain byte-for-byte behaviorally compatible until enabled. */
  enableSocialEncounters(worldId){
    const key='social-encounters-enable-v1';
    const requestDigest=digest({kind:'enableSocialEncounters',version:1});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    must(state.scheduler.enabled,'SCHEDULER_INACTIVE','Enable scheduler before social encounters');
    must(state.social.initiativeEnabled!==true,'SOCIAL_ENABLED','Already enabled');
    return this._commit(worldId,key,requestDigest,[{type:'SocialAutonomyEnabled',actorId:null,affectedIds:[],
      payload:{enabled:true},visibility:'INTERNAL'}],{preparedVersion:state.version});
  }
  queueVenueScenario(worldId, request) {
    const key=`venue-scenario-${digest(request).slice(0,32)}`;
    const requestDigest=digest({kind:'venueScenario',request});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    this._guardCatchup(worldId);
    const state=this.load(worldId);
    const changes=[prepareVenueScenario(state,request)];
    return this._commit(worldId,key,requestDigest,changes,{preparedVersion:state.version});
  }
  /** Trusted synchronous host operations may compose commands in one transaction. */
  runHostTransaction(step,{reuseReadProjection=false}={}){
    must(!this._atomicHost,'HOST_BUSY','Host transaction already open');
    this.db.exec('BEGIN IMMEDIATE');this._atomicHost=true;
    // The SDK callback has no direct access to the SQLite writer. External
    // writers are excluded by BEGIN IMMEDIATE. Every commit invalidates the
    // projection and the map is discarded before giving up the writer lock.
    this._hostProjections=reuseReadProjection?new Map():null;
    try{
      const result=step();
      must(typeof result?.then!=='function','INVALID_COMMAND','Host transaction must be synchronous');
      this.db.exec('COMMIT');
      return result;
    }catch(error){
      rollbackIfOpen(this.db);
      this._readCache.clear();
      this._lastCommittedState=null;
      throw error;
    }finally{this._hostProjections=null;this._atomicHost=false;}
  }
  /** Bounded, crash-safe headless forward simulation. Not real-time background execution. */
  advanceBy(worldId,{idempotencyKey,minutes,expectedVersion},opts={}){
    must(typeof idempotencyKey==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(idempotencyKey),'BAD_IDEMPOTENCY_KEY','Invalid host request ID');
    must(Number.isSafeInteger(minutes)&&minutes>0&&minutes<=4320,'INVALID_TIME','Advance must be 1..4320 minutes');
    must(Number.isSafeInteger(expectedVersion)&&expectedVersion>0,'STALE_WORLD','Expected version required');
    const key=`host-advance:${idempotencyKey}`,requestDigest=digest({kind:'hostAdvance',minutes,expectedVersion});
    const prior=this._existing(worldId,key,requestDigest);
    if(prior)return {...prior,duplicate:true};
    const advance=()=>{
      const raced=this._existing(worldId,key,requestDigest);
      if(raced)return {...raced,duplicate:true};
      this._guardCatchup(worldId);
      const state=this.load(worldId);
      must(state.version===expectedVersion,'STALE_WORLD','World changed since client read');
      const target=state.simMinute+minutes;
      must(Number.isSafeInteger(target),'INVALID_TIME','Unsafe advance target');
      if(opts.maxMinute!==undefined)must(Number.isSafeInteger(opts.maxMinute)&&target<=opts.maxMinute,
        'PREVIEW_LIMIT','72-hour local preview limit reached');
      this.runUntil(worldId,target);
      if(opts.injectFailure==='after_tasks')throw new Error('FAULT:after_tasks');
      const current=this.load(worldId);
      return this._commit(worldId,key,requestDigest,[{type:'HostTimeAdvanced',actorId:null,affectedIds:[],
        visibility:'INTERNAL',payload:{schemaVersion:1,fromMinute:state.simMinute,toMinute:target}}],
        {preparedVersion:current.version,injectFailure:opts.injectFailure});
    };
    if(this._atomicHost)return advance();
    const result=this.runHostTransaction(advance);
    if(opts.injectFailure==='after_host_commit')throw new Error('FAULT:after_host_commit');
    return result;
  }
  runUntil(worldId, toMinute, {maxSteps=100000}={}) {
    must(Number.isSafeInteger(toMinute)&&toMinute>=0,'INVALID_TIME','Invalid target minute');
    must(Number.isSafeInteger(maxSteps)&&maxSteps>0,'INVALID_STEPS','Invalid step budget');
    let count=0, presenceTicks=0, cachedState=null;
    // This cache never escapes runUntil. Any failure discards it entirely.
    const canonicalCache=this._schedulerCanonicalCacheEnabled?new WeakMap():null;
    while(true) {
      let state=cachedState;
      if(state){
        const stamp=this._loadStamps.get(state);
        const row=this.db.prepare('SELECT current_seq,state_hash FROM worlds WHERE world_id=?').get(worldId);
        if(!stamp||!row||row.current_seq!==stamp.version||row.state_hash!==stamp.hash)state=null;
      }
      if(!state)state=this.load(worldId);
      cachedState=null;
      must(state.scheduler.enabled,'SCHEDULER_INACTIVE','Enable scheduler first');
      must(toMinute>=state.simMinute,'INVALID_TIME','Cannot rewind the world');
      const clock=this.offline(worldId).status();
      if(clock?.pendingTarget!==null&&clock?.pendingTarget!==undefined){
        must(toMinute===clock.pendingTarget,'CATCHUP_PENDING','Use the persisted catch-up target');
        must(!clock.paused,'CATCHUP_PAUSED','Catch-up is paused');
      }
      const next=state.queue[0];
      const due=state.intelligence?.socialNetwork?.lightPresence?.nextTickAt;
      // The light simulation runs on fixed *simulated* time boundaries and must
      // never skip a preceding core task. At equal time, core tasks run first.
      if(due!==undefined&&due<=toMinute&&(!next||due<next.at)){
        must(count+presenceTicks<maxSteps,'STEP_BUDGET','Run capped before light presence tick');
        if(due>state.simMinute){
          const changes=[{type:'WorldTimeAdvanced',actorId:null,affectedIds:[],
            payload:{toMinute:due},visibility:'INTERNAL'},...timeEffects(state,due)];
          this._commit(worldId,`light-presence-clock-${due}`,digest({kind:'presenceClock',due}),changes,
            {preparedVersion:state.version,schedulerTarget:toMinute,[VERIFIED_SCHEDULER_STATE]:state,[SCHEDULER_CANONICAL_CACHE]:canonicalCache});
        }
        const tickState=this.load(worldId);
        this._commit(worldId,`light-presence-tick-${due}`,digest({kind:'presenceTick',due}),
          [prepareLightPresenceTick(tickState)],{preparedVersion:tickState.version,schedulerTarget:toMinute,[VERIFIED_SCHEDULER_STATE]:tickState,[SCHEDULER_CANONICAL_CACHE]:canonicalCache});
        presenceTicks++;continue;
      }
      if(next && next.at<=toMinute) {
        must(count+presenceTicks<maxSteps,'STEP_BUDGET','Run capped; rerun from persisted state');
        const changes=nextSchedulerChanges(state);
        // Task ID is stable and persistently consumed by the same atomic transaction.
        const receipt=this._commit(worldId,`scheduler-task-${next.id}`,digest({kind:'schedulerTask',id:next.id}),changes,{preparedVersion:state.version,schedulerTarget:toMinute,[VERIFIED_SCHEDULER_STATE]:state,[SCHEDULER_CANONICAL_CACHE]:canonicalCache});
        must(receipt.version>state.version,'CORRUPT_SCHEDULER','Queued task is already consumed and made no progress');
        if(!receipt.duplicate&&this._lastCommittedState?.version===receipt.version)cachedState=this._lastCommittedState;
        count++;
        continue;
      }
      // Even if a scheduled task advanced exactly onto the target minute, deadlines are due.
      const changes=toMinute>state.simMinute
        ?[{type:'WorldTimeAdvanced',actorId:null,affectedIds:[],payload:{toMinute},visibility:'INTERNAL'}]:[];
      changes.push(...timeEffects(state,toMinute));
      if(changes.length){
        this._commit(worldId,`scheduler-clock-${toMinute}-${state.version}`,digest({kind:'clock',toMinute,fromVersion:state.version}),changes,{preparedVersion:state.version,schedulerTarget:toMinute,[VERIFIED_SCHEDULER_STATE]:state,[SCHEDULER_CANONICAL_CACHE]:canonicalCache});
      }
      const finished=this.load(worldId);
      return {processedTasks:count,presenceTicks,toMinute:finished.simMinute,version:finished.version,hash:digest(finished)};
    }
  }
  /** Host may choose to expose only the caller's own read model to an NPC. */
  recallFor(worldId,personId,filter={}){
    const state=this.load(worldId);
    if(isDomainState(state)){
      return recallDomainMemory(state,personId,filter);
    }
    const recalled=recall(state,personId,filter);
    const limit=filter.limit??8; // recall above validates limit and holder.
    if(state.portableMemory?.byNpc[personId]){
      const episodes=recallPortableEpisodes(state,personId,filter.subjectId);
      // Preserve the claim/experience distinction. Only the owner's bounded
      // episode ledger supplies experiences; no global journal retrieval.
      return [...episodes.map(item=>({item,score:item.relevance})),
        ...recalled.map(item=>({item,score:20+Math.floor(40/(1+(state.simMinute-item.knowledge.receivedAt)/1440))}))]
        .sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>x.item);
    }
    const kinds=new Set(['HelpRequested','HelpResponded','CommitmentMade','RelationshipAdjusted','SocialEncountered']);
    const episodes=this.events(worldId).filter(ev=>kinds.has(ev.type)&&ev.affectedIds.includes(personId))
      .map(ev=>{
        const subjectId=ev.affectedIds.find(id=>id!==personId)??null;
        const requestId=typeof ev.payload.requestId==='string'?ev.payload.requestId:
          (ev.type==='HelpRequested'?ev.payload.request?.id:null);
        return {episode:{eventId:ev.eventId,kind:ev.type,simMinute:ev.simMinute,
          actorId:ev.actorId,subjectId,requestId:requestId??null}};
      }).filter(item=>!filter.subjectId||item.episode.subjectId===filter.subjectId);
    // Claims and episodes are explicitly different: a recorded rumor remains a claim.
    return [...recalled.map(item=>({item,time:item.knowledge.receivedAt,key:item.knowledge.id})),
      ...episodes.map(item=>({item,time:item.episode.simMinute,key:item.episode.eventId}))]
      .sort((a,b)=>b.time-a.time||(a.key<b.key?-1:a.key>b.key?1:0))
      .slice(0,limit).map(x=>x.item);
  }
  /** Trusted local NPC planner: suggests but never commits without policy checks. */
  resolveHelpLocally(worldId,requestId,idempotencyKey){
    const requestDigest=digest({kind:'resolveHelpLocally',requestId});
    const row=this.db.prepare('SELECT digest,result_json FROM commands WHERE world_id=? AND command_key=?').get(worldId,idempotencyKey);
    if(row){
      this.verify(worldId,{snapshots:false});
      if(row.digest===requestDigest)return {...JSON.parse(row.result_json),duplicate:true};
      // P0.4 used the generic submit digest for this host helper. Keep retries on old saves valid.
      const saved=this.load(worldId).social.helpRequests[requestId];
      const legacyDigest=saved&&['ACCEPTED','DECLINED','COUNTER'].includes(saved.status)
        ?digest({origin:'npc',action:{type:'RESPOND_HELP',actorId:saved.recipientId,requestId,response:saved.status},mandateId:null}):null;
      must(row.digest===legacyDigest,'IDEMPOTENCY_CONFLICT','Same command key with different payload');
      return {...JSON.parse(row.result_json),duplicate:true};
    }
    // Validate this key even if no command has been recorded yet.
    this._guardCatchup(worldId);
    must(typeof idempotencyKey==='string'&&idempotencyKey.length>0&&idempotencyKey.length<=120,'BAD_IDEMPOTENCY_KEY','Invalid key');
    const state=this.load(worldId),req=state.social.helpRequests[requestId];
    must(req && state.people[req.recipientId]?.kind==='NPC','INVALID_HELP','NPC request required');
    const action={type:'RESPOND_HELP',actorId:req.recipientId,requestId,response:suggestHelpResponse(state,req.recipientId,requestId)};
    const prepared=prepare(state,action);
    authorize(state,action,prepared,'npc');
    return this._commit(worldId,idempotencyKey,requestDigest,prepared.changes,{preparedVersion:state.version});
  }
  /** Only call after strict audit or verified-prefix + suffix reconstruction.
   * The existing writer transaction owns this proof; it must not be exposed
   * through NPC/player ports. No gameplay event is created or edited. */
  _sealVerifiedState(worldId,state){
    const seq=state.version,stateJSON=canonical(state),stateHash=createHash('sha256').update(stateJSON).digest('hex');
    const seed=this.db.prepare('SELECT seed_hash FROM initial_packages WHERE world_id=?').get(worldId);
    must(seed,'CORRUPT_SEED','Checkpoint seed is missing');
    const prefixHash=checkpointPrefixHash(this.db,worldId,seq);
    const seal=checkpointSeal(this._checkpointKey,{worldId,seq,stateHash,prefixHash,seedHash:seed.seed_hash});
    this.db.prepare(`INSERT INTO snapshots(world_id,seq,state_json,state_hash) VALUES(?,?,?,?)
      ON CONFLICT(world_id,seq) DO UPDATE SET state_json=excluded.state_json,state_hash=excluded.state_hash`)
      .run(worldId,seq,stateJSON,stateHash);
    this.db.prepare(`INSERT INTO verified_checkpoints(world_id,seq,prefix_hash,seal) VALUES(?,?,?,?)
      ON CONFLICT(world_id,seq) DO UPDATE SET prefix_hash=excluded.prefix_hash,seal=excluded.seal`)
      .run(worldId,seq,prefixHash,seal);
    return {seq,hash:stateHash,attestation:'HMAC-SHA256',prefixHash};
  }
  /** Host-only attestation: verify the entire archive before signing a checkpoint.
   * The external key MUST NOT be stored inside the SQLite file or an export. */
  createVerifiedCheckpoint(worldId){
    must(this._checkpointKey,'CHECKPOINT_KEY_REQUIRED','External checkpoint key is not configured');
    this.db.exec('BEGIN IMMEDIATE');
    try{
      this.verify(worldId);
      const proof=this._sealVerifiedState(worldId,this.load(worldId));
      this.db.exec('COMMIT');
      return proof;
    }catch(error){rollbackIfOpen(this.db);throw error;}
  }
  /** Rotate an attestation only after independently validating the old
   * signed prefix and every new event bundle. This does not downgrade to an
   * unchecked SQLite snapshot or modify the canonical world journal. */
  refreshVerifiedCheckpoint(worldId){
    must(this._checkpointKey,'CHECKPOINT_KEY_REQUIRED','External checkpoint key is not configured');
    this.db.exec('BEGIN IMMEDIATE');
    try{
      const previous=this.db.prepare('SELECT 1 FROM verified_checkpoints WHERE world_id=? LIMIT 1').get(worldId);
      if(previous)this.restoreVerifiedCheckpoint(worldId,{allowStrictFallback:false});
      else this.verify(worldId); // first attestation: one full historic audit
      const receipt=this._sealVerifiedState(worldId,this.load(worldId));
      this.db.exec('COMMIT');
      return {...receipt,validation:previous?'VERIFIED_PREFIX_AND_SUFFIX':'FULL_ARCHIVE'};
    }catch(error){rollbackIfOpen(this.db);throw error;}
  }
  /** Fast, read-only reconstruction from a trusted, externally keyed checkpoint.
   * Checks the full event/receipt prefix digest, then fully validates each suffix
   * bundle against deterministic domain rules and its SQLite command receipt.
   * This does NOT replace verify() for independent, unkeyed full-history audit. */
  restoreVerifiedCheckpoint(worldId,{allowStrictFallback=false}={}){
    must(this._checkpointKey,'CHECKPOINT_KEY_REQUIRED','External checkpoint key is not configured');
    must(typeof allowStrictFallback==='boolean','INVALID_CHECKPOINT_OPTION','Fallback must be boolean');
    return this._readConsistent(()=>{
      const db=this.db,current=this.load(worldId);
      const proof=db.prepare(`SELECT p.seq,p.prefix_hash,p.seal,s.state_json,s.state_hash
        FROM verified_checkpoints p LEFT JOIN snapshots s ON p.world_id=s.world_id AND p.seq=s.seq
        WHERE p.world_id=? AND p.seq<=? ORDER BY p.seq DESC LIMIT 1`).get(worldId,current.version);
      const fallback=()=>{
        // Explicit fallback must independently validate the entire journal;
        // exclude snapshots to allow recovery from a damaged checkpoint row.
        this.verify(worldId,{snapshots:false});
        return {state:replay(this.events(worldId)),mode:'STRICT_FALLBACK',eventsReplayed:current.version};
      };
      if(!proof){
        if(allowStrictFallback)return fallback();
        throw new WorldError('CHECKPOINT_NOT_FOUND','No externally signed checkpoint exists');
      }
      try{
        let state;
        try{state=JSON.parse(proof.state_json);}catch{throw new WorldError('CORRUPT_CHECKPOINT','Invalid checkpoint JSON');}
        const seed=db.prepare('SELECT seed_hash FROM initial_packages WHERE world_id=?').get(worldId);
        must(seed&&typeof seed.seed_hash==='string','CORRUPT_CHECKPOINT','Missing checkpoint seed');
        must(state?.worldId===worldId&&state.version===proof.seq&&digest(state)===proof.state_hash,
          'CORRUPT_CHECKPOINT','Checkpoint state or identity is corrupt');
        const record={worldId,seq:proof.seq,stateHash:proof.state_hash,
          prefixHash:proof.prefix_hash,seedHash:seed.seed_hash};
        must(verifyCheckpointSeal(this._checkpointKey,record,proof.seal),
          'CORRUPT_CHECKPOINT','Checkpoint signature is invalid');
        must(checkpointPrefixHash(db,worldId,proof.seq)===proof.prefix_hash,
          'CORRUPT_CHECKPOINT','Checkpoint journal prefix no longer matches');
        validateScheduler(state);
        const events=this.events(worldId,proof.seq);
        must(events.length===current.version-proof.seq,'CORRUPT_EVENTS','Checkpoint suffix is incomplete');
        let before=state,bundle=[],bundleBefore=state;
        const seenActionIds=new Set();
        const finish=()=>{
          if(!bundle.length)return;
          const key=bundle[0].causationId;
          const receipt=db.prepare('SELECT digest,result_json FROM commands WHERE world_id=? AND command_key=?').get(worldId,key);
          must(receipt&&/^[a-f0-9]{64}$/.test(receipt.digest),
            'CORRUPT_COMMANDS','Checkpoint suffix command receipt is missing');
          let result;
          try{result=JSON.parse(receipt.result_json);}catch{throw new WorldError('CORRUPT_COMMANDS','Invalid suffix receipt');}
          const first=bundle[0].seq,last=bundle.at(-1).seq;
          must(result?.status==='COMMITTED'&&result.version===last&&
            Array.isArray(result.eventIds)&&canonical(result.eventIds)===canonical(bundle.map(e=>e.eventId))&&
            bundle.every((e,i)=>e.seq===first+i&&e.causationId===key),
            'CORRUPT_COMMANDS','Suffix does not match its atomic command receipt');
          // Each event has already passed applyEvent below. Reuse the resulting
          // state for the domain bundle checks, just as in strict archive replay.
          validateEventBundle(bundleBefore,bundle,before);
          // Suffix commits postdate this newly attested checkpoint and use the
          // current full-state receipt format. Legacy hashes are accepted only
          // by the independent full archive validator for historical prefixes.
          must(result.stateHash===digest(before),
            'CORRUPT_COMMANDS','Suffix receipt does not match replay state');
          bundle=[];bundleBefore=before;
        };
        for(let index=0;index<events.length;index++){
          const event=events[index];
          must(event.seq===proof.seq+index+1&&event.worldId===worldId&&
            event.eventId===`${worldId}:${event.seq}`,'CORRUPT_EVENTS','Checkpoint suffix event sequence invalid');
          if(bundle.length&&bundle[0].causationId!==event.causationId)finish();
          if(!bundle.length)bundleBefore=before;
          if(['ActionStartedV2','ActionCompletedV2'].includes(event.type)&&event.actorId!==null){
            const id=event.payload?.execution?.id;
            must(typeof id==='string'&&!seenActionIds.has(id),
              'CORRUPT_ACTION_HISTORY','Duplicate action execution ID in checkpoint suffix');
            seenActionIds.add(id);
            const prior=db.prepare(`SELECT 1 FROM events WHERE world_id=? AND seq<=? AND
              json_extract(event_json,'$.payload.execution.id')=? AND
              json_extract(event_json,'$.type') IN ('ActionStartedV2','ActionCompletedV2') LIMIT 1`)
              .get(worldId,proof.seq,id);
            must(!prior,'CORRUPT_ACTION_HISTORY','Suffix reuses an archived action execution ID');
          }
          if(bundle.length&&isDomainState(before))must(!!nextMemoryChange(before)||!!nextSocialConsequence(before),
            'CORRUPT_COMMANDS','Unrelated derived event in social/memory bundle');
          before=applyEvent(before,event,event.type==='FounderAuthorityEnabledV1'?this._founderGenesis(worldId):undefined);
          bundle.push(event);
        }
        finish();
        must(before.version===current.version&&digest(before)===digest(current),
          'REPLAY_DIVERGENCE','Checkpoint reconstruction disagrees with stored projection');
        validateScheduler(before);
        return {state:before,mode:'VERIFIED_CHECKPOINT',checkpointVersion:proof.seq,
          eventsReplayed:events.length};
      }catch(error){
        if(!allowStrictFallback)throw error;
        // Strict recovery, never an unchecked snapshot, and never a silent repair.
        return fallback();
      }
    });
  }
  snapshot(worldId){
    this.verify(worldId,{snapshots:false});
    const state=this.load(worldId);
    const stateJSON=canonical(state),stateHash=createHash('sha256').update(stateJSON).digest('hex');
    this.db.prepare('INSERT OR REPLACE INTO snapshots VALUES(?,?,?,?)').run(worldId,state.version,stateJSON,stateHash);
    return {seq:state.version,hash:stateHash};
  }
  reconstruct(worldId,{useSnapshot=false,recoverCorruptSnapshot=false}={}) {
    const snapshots=useSnapshot?this.db.prepare('SELECT * FROM snapshots WHERE world_id=? ORDER BY seq DESC').all(worldId):[];
    for(const snap of snapshots){
      try {
        const state=JSON.parse(snap.state_json);
        must(state.version===snap.seq && digest(state)===snap.state_hash,'CORRUPT_SNAPSHOT','Bad snapshot');
        const prefix=replay(this.events(worldId).slice(0,snap.seq));
        must(digest(prefix)===snap.state_hash,'CORRUPT_SNAPSHOT','Snapshot differs from event prefix');
        const suffix=this.events(worldId,snap.seq);
        return replay(suffix,state,suffix.some(e=>e.type==='FounderAuthorityEnabledV1')?this._founderGenesis(worldId):undefined);
      } catch(e) {
        if(!recoverCorruptSnapshot)throw e;
      }
    }
    // Read-only fallback from the complete event history (no automatic overwrite).
    return replay(this.events(worldId));
  }
  /**
   * P1.5.1-A: strictly read-only reconstruction at a COMMITTED command boundary.
   *
   * No inferred mid-bundle states: command receipts, event ids and their contiguous
   * ranges establish the only valid versions (plus the seed at version 1).
   * All reads, including the replay and snapshot provenance check, share one
   * consistent SQLite view. This deliberately verifies the complete target prefix
   * before trusting a snapshot; a faster indexed path can follow after profiling.
   * No historical data is ever persisted or silently repaired.
   */
  reconstructAtVersion(worldId,targetVersion,{strict=true}={}) {
    must(strict===true,'INVALID_HISTORY_OPTION','Historical reconstruction must remain strict');
    must(Number.isSafeInteger(targetVersion)&&targetVersion>=1,
      'INVALID_HISTORY_VERSION','Historical version must be a positive safe integer');
    return this._readConsistent(()=>{
      const current=this.load(worldId),db=this.db;
      must(targetVersion<=current.version,'INVALID_HISTORY_VERSION','Version lies beyond current world');
      const seedRow=db.prepare('SELECT seed_json,seed_hash FROM initial_packages WHERE world_id=?').get(worldId);
      must(seedRow,'CORRUPT_SEED','Initial seed archive missing');
      let seed;
      try{seed=JSON.parse(seedRow.seed_json);}catch{throw new WorldError('CORRUPT_SEED','Initial seed is not JSON');}
      must(seed.worldId===worldId&&digest(seed)===seedRow.seed_hash,
        'CORRUPT_SEED','Initial seed checksum or identity mismatch');
      validateSeed(seed);

      // Command receipts, not simMinute or causationId alone, prove atomic ranges.
      const rows=db.prepare('SELECT command_key,digest,result_json FROM commands WHERE world_id=?').all(worldId);
      const bundles=[];
      for(const row of rows){
        let result;
        try{result=JSON.parse(row.result_json);}catch{throw new WorldError('CORRUPT_COMMANDS','Invalid command receipt JSON');}
        const end=result?.version,ids=result?.eventIds;
        must(typeof row.command_key==='string'&&row.command_key.length>0&&
          typeof row.digest==='string'&&/^[a-f0-9]{64}$/.test(row.digest)&&
          result?.status==='COMMITTED'&&Number.isSafeInteger(end)&&end>=2&&end<=current.version&&
          typeof result.stateHash==='string'&&/^[a-f0-9]{64}$/.test(result.stateHash)&&
          Array.isArray(ids)&&ids.length>0&&ids.length<=end-1,
          'CORRUPT_COMMANDS','Invalid committed command receipt');
        const start=end-ids.length+1;
        must(ids.every((id,i)=>id===`${worldId}:${start+i}`),
          'CORRUPT_COMMANDS','Command receipt references non-contiguous event ids');
        bundles.push({key:row.command_key,start,end,ids,hash:result.stateHash});
      }
      bundles.sort((a,b)=>a.start-b.start);
      const boundaries=new Set([1]);
      let next=2;
      for(const bundle of bundles){
        must(bundle.start===next,'CORRUPT_COMMANDS','Command receipts overlap or leave an event gap');
        boundaries.add(bundle.end);next=bundle.end+1;
      }
      must(next===current.version+1,'CORRUPT_COMMANDS','Command receipts do not cover the complete log');
      must(boundaries.has(targetVersion),'INVALID_COMMIT_BOUNDARY',
        'Requested version is inside an atomic command bundle');

      const snap=db.prepare('SELECT seq,state_json,state_hash FROM snapshots WHERE world_id=? AND seq<=? ORDER BY seq DESC LIMIT 1')
        .get(worldId,targetVersion);
      let snapState=null;
      if(snap){
        must(boundaries.has(snap.seq),'CORRUPT_SNAPSHOT','Snapshot is not on a committed boundary');
        try{snapState=JSON.parse(snap.state_json);}catch{throw new WorldError('CORRUPT_SNAPSHOT','Invalid snapshot JSON');}
        must(snapState?.worldId===worldId&&snapState.version===snap.seq&&
          typeof snap.state_hash==='string'&&/^[a-f0-9]{64}$/.test(snap.state_hash)&&
          digest(snapState)===snap.state_hash,
          'CORRUPT_SNAPSHOT','Snapshot checksum, identity or version mismatch');
      }

      const eventRows=db.prepare('SELECT seq,event_json FROM events WHERE world_id=? AND seq<=? ORDER BY seq')
        .all(worldId,targetVersion);
      must(eventRows.length===targetVersion,'CORRUPT_EVENTS','Historical event prefix is incomplete');
      let rebuilt=null,atSnapshot=null,activeBundle=0,socialSeen=false;
      const actionIds=new Set();
      const afterSnapshot=[];
      for(let i=0;i<eventRows.length;i++){
        const {seq,event_json}=eventRows[i];
        must(seq===i+1,'CORRUPT_EVENTS','Historical sequence has a gap');
        let event;
        try{event=JSON.parse(event_json);}catch{throw new WorldError('CORRUPT_EVENTS','Invalid historical event JSON');}
        must(event.worldId===worldId&&event.seq===seq,
          'CORRUPT_EVENTS','Historical event identity mismatch');
        if(seq===1){
          must(event.type==='WorldInitialized'&&event.causationId==='seed-confirmation'&&
            digest(event.payload?.seed)===seedRow.seed_hash,
            'CORRUPT_SEED','First event does not match the original seed');
        }else{
          while(bundles[activeBundle]&&seq>bundles[activeBundle].end)activeBundle++;
          const bundle=bundles[activeBundle];
          must(bundle&&seq>=bundle.start&&seq<=bundle.end&&
            event.eventId===bundle.ids[seq-bundle.start]&&event.causationId===bundle.key,
            'CORRUPT_COMMANDS','Event does not match its atomic command receipt');
        }
        if(['ActionStartedV2','ActionCompletedV2'].includes(event.type)&&event.actorId!==null){
          const executionId=event.payload?.execution?.id;
          must(typeof executionId==='string'&&!actionIds.has(executionId),
            'CORRUPT_ACTION_HISTORY','Duplicate action execution ID in historical prefix');
          actionIds.add(executionId);
        }
        rebuilt=applyEvent(rebuilt,event,seed);
        if(['KnowledgeRecorded','HelpRequested','AutonomousHelpRequestedV1','HelpResponded','RelationshipAdjusted',
             'SocialAutonomyEnabled','SocialEncountered'].includes(event.type))socialSeen=true;
        if(seq>=(snap?.seq??targetVersion+1)){
          if(seq>snap.seq)afterSnapshot.push(event);
          else atSnapshot=rebuilt;
        }
        if(seq>1&&seq===bundles[activeBundle].end){
          const bundle=bundles[activeBundle];
          const fullHash=digest(rebuilt),{social,...preSocial}=rebuilt;
          // Existing pre-P0.4 receipts can retain the original pre-social hash.
          const legacyHash=!socialSeen&&social&&Object.values(social).every(x=>Object.keys(x).length===0)
            ?digest(preSocial):null;
          must(bundle.hash===fullHash||bundle.hash===legacyHash,
            'CORRUPT_COMMANDS','Commit receipt hash disagrees with replayed state');
        }
      }
      if(snap){
        must(atSnapshot&&digest(atSnapshot)===snap.state_hash,
          'CORRUPT_SNAPSHOT','Snapshot disagrees with the replayed event prefix');
        // Consume the verified snapshot as the reconstruction base; no writes.
        const fromSnapshot=replay(afterSnapshot,snapState,seed);
        must(digest(fromSnapshot)===digest(rebuilt),'CORRUPT_SNAPSHOT',
          'Snapshot replay disagrees with independently reconstructed state');
        rebuilt=fromSnapshot;
      }
      must(rebuilt?.version===targetVersion&&rebuilt.worldId===worldId,
        'REPLAY_DIVERGENCE','Historical replay ended at the wrong version');
      if(targetVersion===current.version)
        must(digest(rebuilt)===digest(current),'REPLAY_DIVERGENCE','Current projection disagrees with history');
      validateScheduler(rebuilt);
      return rebuilt;
    });
  }
  /**
   * P1.5.1-B/C: valid commit boundaries in ascending, stable, bounded pages.
   * A strict replay of the pinned prefix proves the receipts before any
   * page metadata is presented as a historical commit. No writes.
   */
  listHistoryCommitVersions(worldId,{after=0,limit=25,through=null}={}) {
    must(Number.isSafeInteger(after)&&after>=0,'INVALID_READ','Invalid history cursor');
    must(Number.isSafeInteger(limit)&&limit>=1&&limit<=50,'INVALID_READ','Invalid history page limit');
    if(through!==null)must(Number.isSafeInteger(through)&&through>=1,
      'INVALID_HISTORY_VERSION','Invalid history upper version');
    return this._readConsistent(()=>{
      const pinned=through??this.load(worldId).version;
      this.reconstructAtVersion(worldId,pinned,{strict:true});
      const all=[1,...this.db.prepare('SELECT result_json FROM commands WHERE world_id=?').all(worldId)
        .map(r=>JSON.parse(r.result_json).version).filter(v=>v<=pinned)].sort((a,b)=>a-b);
      const filtered=all.filter(v=>v>after),versions=filtered.slice(0,limit);
      const items=versions.map(version=>{
        const row=this.db.prepare('SELECT event_json FROM events WHERE world_id=? AND seq=?').get(worldId,version);
        must(row,'CORRUPT_EVENTS','Historical commit event missing');
        const event=JSON.parse(row.event_json);
        must(Number.isSafeInteger(event.simMinute),'CORRUPT_EVENTS','Invalid historical simulation minute');
        return {worldVersion:version,simMinute:event.simMinute};
      });
      return {model:'WorldHistoryVersions',schemaVersion:1,access:'TRUSTED_DEVELOPER',
        worldId,throughVersion:pinned,items,hasMore:filtered.length>limit,
        nextAfter:items.length?items.at(-1).worldVersion:after,readOnly:true};
    });
  }
  /** A SAVEPOINT gives every multi-table reader one consistent view, also inside a write transaction. */
  _readConsistent(read){
    const name=`alw_read_${this._readSerial=(this._readSerial??0)+1}`;
    this.db.exec(`SAVEPOINT ${name}`);
    try {const result=read();this.db.exec(`RELEASE ${name}`);return result;}
    catch(e){try{this.db.exec(`ROLLBACK TO ${name}`);this.db.exec(`RELEASE ${name}`);}catch{}throw e;}
  }
  _archive(worldId,{snapshots=true}={}){
    const state=this.load(worldId),db=this.db;
    const row=db.prepare('SELECT seed_json,seed_hash FROM initial_packages WHERE world_id=?').get(worldId);
    must(row,'CORRUPT_SEED','Missing initial seed archive');
    return {worldId,state,events:this.events(worldId),seed:JSON.parse(row.seed_json),seedHash:row.seed_hash,
      commands:db.prepare('SELECT command_key,digest,result_json FROM commands WHERE world_id=? ORDER BY command_key').all(worldId)
        .map(r=>({key:r.command_key,digest:r.digest,result:JSON.parse(r.result_json)})),
      snapshots:snapshots?db.prepare('SELECT seq,state_json,state_hash FROM snapshots WHERE world_id=? ORDER BY seq').all(worldId)
        .map(r=>({seq:r.seq,state:JSON.parse(r.state_json),hash:r.state_hash})):[],
      offlineClock:this.offline(worldId).status()};
  }
  verify(worldId,{snapshots=true}={}){
    return this._readConsistent(()=>{
      const archive=this._archive(worldId,{snapshots});
      validateArchive(archive,{snapshots});
      return {stateHash:digest(archive.state),version:archive.state.version,events:archive.events.length};
    });
  }
  /** Host-only methods, deliberately excluded from all untrusted actor ports. */
  offline(worldId){return new OfflineController(this,worldId);}
  semanticHash(worldId){return semanticDigest(this.load(worldId));}
  exportWorld(worldId){return exportWorldSave(this,worldId);}
  importWorld(save){return importWorldSave(this,save);}
  _guardCatchup(worldId){
    const pending=this.offline(worldId).status()?.pendingTarget;
    if(pending!==null && pending!==undefined)
      throw new WorldError('CATCHUP_PENDING','Complete or pause catch-up before new commands');
  }
  // Ports have to be distributed by the trusted host: NEVER expose the player port to an LLM adapter.
  ports(worldId){
    return Object.freeze({
      npc:Object.freeze({submit:(command,options)=>this.submit(worldId,'npc',command,options)}),
      routine:Object.freeze({submit:(command,options)=>this.submit(worldId,'routine',command,options)}),
      system:Object.freeze({submit:(command,options)=>this.submit(worldId,'system',command,options)}),
      delegated:Object.freeze({submit:(command,options)=>this.submit(worldId,'delegated',command,options)}),
      player:Object.freeze({submit:(command,options)=>this.submit(worldId,'player',command,options),
        issueMandate:(data,options)=>this.issueMandate(worldId,data,options),
        revokeMandate:(data,options)=>this.revokeMandate(worldId,data,options)})
    });
  }
}
export {digest,semanticDigest};
