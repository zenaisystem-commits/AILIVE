import {validateClock} from './integrity.mjs';
import {createHash} from 'node:crypto';
import {canonical} from '../dist/core/canonical.js';
import {WorldError} from '../dist/core/types.js';

const digest = value=>createHash('sha256').update(canonical(value)).digest('hex');
const fail=(code,message)=>{throw new WorldError(code,message);};
const MILLIS_PER_MINUTE=60000;
export const MAX_OFFLINE_MINUTES=72*60;
const checkMs=nowMs=>{if(!Number.isSafeInteger(nowMs)||nowMs<0)fail('BAD_WALL_TIME','Expected a nonnegative Unix millisecond timestamp');};

/** Trusted host time adapter; game state never reads Date.now().
  The host supplies wall timestamps, making the entire API reproducible in tests. */
export class OfflineController {
  constructor(store,worldId){this.store=store;this.worldId=worldId;}
  status(){
    const row=this.store.db.prepare('SELECT state_json,state_hash FROM offline_clocks WHERE world_id=?').get(this.worldId);
    if(!row)return null;
    const state=JSON.parse(row.state_json);
    if(digest(state)!==row.state_hash)fail('CORRUPT_OFFLINE_CLOCK','Offline clock metadata corrupted');
    validateClock(state,this.store.load(this.worldId));
    return {...state,remainderMs:state.remainderMs??0,clockRebases:state.clockRebases??0};
  }
  _write(updater){
    const db=this.store.db;
    db.exec('BEGIN IMMEDIATE');
    try {
      const before=this.status(),after=updater(before);
      validateClock(after,this.store.load(this.worldId));
      db.prepare('INSERT INTO offline_clocks(world_id,state_json,state_hash) VALUES(?,?,?) ON CONFLICT(world_id) DO UPDATE SET state_json=excluded.state_json,state_hash=excluded.state_hash')
        .run(this.worldId,canonical(after),digest(after));
      db.exec('COMMIT');return after;
    }catch(e){try{db.exec('ROLLBACK');}catch(_){}throw e;}
  }
  enable(nowMs){
    checkMs(nowMs);
    const world=this.store.load(this.worldId);
    if(!world.scheduler.enabled)fail('SCHEDULER_INACTIVE','Enable scheduler before offline clock');
    return this._write(old=>{
      if(old)fail('OFFLINE_ALREADY_ENABLED','Clock already enabled');
      return {schema:1,paused:false,lastSeenMs:nowMs,pendingTarget:null,pendingAtMs:null,
        skippedMinutes:0,completedCatchups:0,remainderMs:0,clockRebases:0};
    });
  }
  /** Host heartbeat / explicit leave: checkpoints the last moment already represented by foreground simulation. */
  leave(nowMs){
    checkMs(nowMs);
    return this._write(old=>{
      if(!old)fail('OFFLINE_NOT_ENABLED','Clock not enabled');
      if(old.pendingTarget!==null)fail('CATCHUP_PENDING','Finish catch-up before leaving again');
      return {...old,lastSeenMs:Math.max(old.lastSeenMs,nowMs),remainderMs:0};
    });
  }
  pause(nowMs){
    checkMs(nowMs);
    return this._write(old=>{
      if(!old)fail('OFFLINE_NOT_ENABLED','Clock not enabled');
      return {...old,paused:true,lastSeenMs:Math.max(old.lastSeenMs,nowMs),remainderMs:0};
    });
  }
  resume(nowMs){
    checkMs(nowMs);
    return this._write(old=>{
      if(!old)fail('OFFLINE_NOT_ENABLED','Clock not enabled');
      return {...old,paused:false,lastSeenMs:Math.max(old.lastSeenMs,nowMs),remainderMs:0};
    });
  }
  /** Explicit trusted-host correction: discard the questionable wall gap, never rewind/replay game time. */
  rebase(nowMs){
    checkMs(nowMs);
    return this._write(old=>{
      if(!old)fail('OFFLINE_NOT_ENABLED','Clock not enabled');
      if(old.pendingTarget!==null)fail('CATCHUP_PENDING','Finish the frozen target before correcting the wall clock');
      return {...old,lastSeenMs:nowMs,remainderMs:0,clockRebases:(old.clockRebases??0)+1};
    });
  }
  /** Freeze a bounded, durable catch-up target. Repeated returns preserve the first target. */
  returnAt(nowMs){
    checkMs(nowMs);
    return this._write(old=>{
      if(!old)fail('OFFLINE_NOT_ENABLED','Clock not enabled');
      if(old.pendingTarget!==null)return old;
      const elapsedMs=old.paused?0:Math.max(0,nowMs-old.lastSeenMs)+(old.remainderMs??0);
      const elapsed=Math.floor(elapsedMs/MILLIS_PER_MINUTE);
      const minutes=Math.min(MAX_OFFLINE_MINUTES,elapsed);
      const world=this.store.load(this.worldId);
      const target=world.simMinute+minutes;
      if(!Number.isSafeInteger(target))fail('BAD_WALL_TIME','Catch-up would exceed safe world-time range');
      return {...old,lastSeenMs:Math.max(old.lastSeenMs,nowMs),pendingTarget:minutes?target:null,
        pendingAtMs:minutes?nowMs:null,remainderMs:elapsedMs%MILLIS_PER_MINUTE,skippedMinutes:old.skippedMinutes+elapsed-minutes};
    });
  }
  /** Same event queue as foreground. Exceeding the step budget leaves a resumable durable cursor in WorldState. */
  continueCatchUp({maxSteps=2000}={}){
    if(!Number.isSafeInteger(maxSteps)||maxSteps<1||maxSteps>100000)fail('INVALID_STEPS','Invalid catch-up batch size');
    const info=this.status();
    if(!info)fail('OFFLINE_NOT_ENABLED','Clock not enabled');
    if(info.pendingTarget===null)return {status:'IDLE',processedTasks:0,worldMinute:this.store.load(this.worldId).simMinute};
    if(info.paused)return {status:'PAUSED',processedTasks:0,target:info.pendingTarget};
    const before=this.store.load(this.worldId);
    let finished=false;
    try {this.store.runUntil(this.worldId,info.pendingTarget,{maxSteps});finished=true;}
    catch(e){if(e.code!=='STEP_BUDGET')throw e;}
    const after=this.store.load(this.worldId);
    const processedTasks=after.scheduler.processedTasks-before.scheduler.processedTasks;
    if(finished){
      // After a crash between final event and metadata update, this is safely repeatable.
      this._write(current=>{
        if(!current || current.pendingTarget!==info.pendingTarget)fail('STALE_OFFLINE_CLOCK','Catch-up target changed');
        return {...current,pendingTarget:null,pendingAtMs:null,completedCatchups:current.completedCatchups+1};
      });
    }
    return {status:finished?'COMPLETE':'PARTIAL',processedTasks,worldMinute:after.simMinute,
      target:info.pendingTarget,semanticHash:this.store.semanticHash(this.worldId)};
  }
}
