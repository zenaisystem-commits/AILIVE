import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {canonical} from '../dist/core/canonical.js';
import {WorldError} from '../dist/core/types.js';
import {validateArchive} from './integrity.mjs';
const digest=v=>createHash('sha256').update(canonical(v)).digest('hex');
const fail=(code,message)=>{throw new WorldError(code,message);};
const requireSave=(ok,message)=>{if(!ok)fail('INVALID_SAVE',message);};
export const SAVE_LIMITS=Object.freeze({transportBytes:20*1024*1024,rawBytes:64*1024*1024,events:100000,commands:100000,snapshots:1000});
const serializedSize=v=>{try{return Buffer.byteLength(JSON.stringify(v));}catch{fail('INVALID_SAVE','Save cannot be serialized');}};
const checkCounts=d=>requireSave(d&&typeof d==='object'&&Array.isArray(d.events)&&d.events.length>0&&d.events.length<=SAVE_LIMITS.events&&Array.isArray(d.commands)&&d.commands.length<=SAVE_LIMITS.commands&&Array.isArray(d.snapshots)&&d.snapshots.length<=SAVE_LIMITS.snapshots,'Save sections exceed supported limits');

/** Stable SQLite read view; a successful export always satisfies the same restore limits. */
export function exportWorldSave(store,worldId){
  return store._readConsistent(()=>{
    const data=store._archive(worldId);
    validateArchive(data);checkCounts(data);
    const checksum=digest(data),plain={format:'AI_LIVING_WORLD_SAVE',formatVersion:1,data,checksum};
    const raw=JSON.stringify(data);
    if(Buffer.byteLength(raw)>SAVE_LIMITS.rawBytes)fail('SAVE_TOO_LARGE','Raw save exceeds 64 MiB; no restorable export was produced');
    if(serializedSize(plain)<=SAVE_LIMITS.transportBytes)return plain;
    const packed={format:'AI_LIVING_WORLD_SAVE',formatVersion:2,encoding:'gzip-base64',rawBytes:Buffer.byteLength(raw),payload:gzipSync(raw).toString('base64'),checksum};
    if(serializedSize(packed)>SAVE_LIMITS.transportBytes)fail('SAVE_TOO_LARGE','Compressed save exceeds 20 MiB; no restorable export was produced');
    return packed;
  });
}

export function decodeWorldSave(save){
  requireSave(save&&typeof save==='object'&&!Array.isArray(save),'Expected save object');
  requireSave(serializedSize(save)<=SAVE_LIMITS.transportBytes,'Save transport too large');
  requireSave(save.format==='AI_LIVING_WORLD_SAVE'&&[1,2].includes(save.formatVersion),'Unsupported save format');
  let data=save.data;
  if(save.formatVersion===2){
    requireSave(save.encoding==='gzip-base64'&&Number.isSafeInteger(save.rawBytes)&&save.rawBytes>0&&save.rawBytes<=SAVE_LIMITS.rawBytes&&typeof save.payload==='string'&&save.payload.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(save.payload),'Invalid compressed save');
    try{
      const bytes=gunzipSync(Buffer.from(save.payload,'base64'),{maxOutputLength:SAVE_LIMITS.rawBytes});
      requireSave(bytes.length===save.rawBytes,'Decompressed size mismatch');data=JSON.parse(bytes.toString('utf8'));
    }catch(e){fail('INVALID_SAVE',`Compressed save could not be decoded: ${e.code||e.message}`);}
  }
  requireSave(data&&typeof data==='object'&&typeof save.checksum==='string'&&/^[a-f0-9]{64}$/.test(save.checksum)&&digest(data)===save.checksum,'Save checksum mismatch');
  checkCounts(data);
  try{validateArchive(data);}catch(e){fail('INVALID_SAVE',`Invalid world archive (${e.code||'validation'}): ${e.message}`);}
  return data;
}

/** Validation never invokes host/player/NPC ports. One commit publishes all records or none. */
export function importWorldSave(store,save){
  const d=decodeWorldSave(save),rebuilt=d.state,db=store.db;
  db.exec('BEGIN IMMEDIATE');
  try{
    requireSave(!db.prepare('SELECT 1 FROM worlds WHERE world_id=?').get(d.worldId),'World already exists');
    db.prepare('INSERT INTO worlds VALUES(?,?,?,?)').run(d.worldId,rebuilt.version,canonical(rebuilt),digest(rebuilt));
    db.prepare('INSERT INTO initial_packages VALUES(?,?,?)').run(d.worldId,canonical(d.seed),d.seedHash);
    const evInsert=db.prepare('INSERT INTO events VALUES(?,?,?)');
    for(const ev of d.events)evInsert.run(d.worldId,ev.seq,canonical(ev));
    const cmdInsert=db.prepare('INSERT INTO commands VALUES(?,?,?,?)');
    for(const c of d.commands)cmdInsert.run(d.worldId,c.key,c.digest,canonical(c.result));
    const snapInsert=db.prepare('INSERT INTO snapshots VALUES(?,?,?,?)');
    for(const s of d.snapshots)snapInsert.run(d.worldId,s.seq,canonical(s.state),s.hash);
    if(d.offlineClock)db.prepare('INSERT INTO offline_clocks VALUES(?,?,?)').run(d.worldId,canonical(d.offlineClock),digest(d.offlineClock));
    db.exec('COMMIT');
  }catch(e){try{db.exec('ROLLBACK');}catch{}throw e;}
  return {worldId:d.worldId,version:rebuilt.version,stateHash:digest(rebuilt),importedEvents:d.events.length};
}
