/** Host-only, externally keyed checkpoint attestations. Never export the secret. */
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {canonical} from '../dist/core/canonical.js';
import {WorldError} from '../dist/core/types.js';

const SHA256=/^[a-f0-9]{64}$/;
export const checkpointDigest=value=>createHash('sha256').update(canonical(value)).digest('hex');
export function checkpointKey(value){
  if(value===undefined||value===null)return null;
  if(!(typeof value==='string'||Buffer.isBuffer(value)||value instanceof Uint8Array))
    throw new WorldError('INVALID_CHECKPOINT_KEY','Checkpoint key must be external bytes or a string');
  const key=Buffer.from(value);
  if(key.length<32)throw new WorldError('INVALID_CHECKPOINT_KEY','Checkpoint key must contain at least 32 bytes');
  return Buffer.from(key);
}
/** A length-framed digest of the *stored*, ordered immutable prefix and its receipts.
 * O(prefix bytes) in reads/hashing, with no reducer invocation or large JS array. */
export function checkpointPrefixHash(db,worldId,seq){
  const h=createHash('sha256').update('ALW_CHECKPOINT_PREFIX_V1\0');
  let count=0;
  const q1=db.prepare('SELECT seq,event_json FROM events WHERE world_id=? AND seq<=? ORDER BY seq');
  for(const row of (typeof q1.iterate==='function'?q1.iterate(worldId,seq):q1.all(worldId,seq))){
    count++;
    if(row.seq!==count)throw new WorldError('CORRUPT_EVENTS','Checkpoint prefix has an event gap');
    const byteSize=Buffer.byteLength(row.event_json);
    h.update(`E:${row.seq}:${byteSize}:`).update(row.event_json).update('\0');
  }
  if(count!==seq)throw new WorldError('CORRUPT_EVENTS','Checkpoint prefix is incomplete');
  let receiptCount=0;
  const q2=db.prepare(`SELECT command_key,digest,result_json FROM commands
      WHERE world_id=? AND json_extract(result_json,'$.version')<=? ORDER BY command_key`);
  for(const row of (typeof q2.iterate==='function'?q2.iterate(worldId,seq):q2.all(worldId,seq))){
    receiptCount++;
    const record=canonical([row.command_key,row.digest,row.result_json]);
    h.update(`C:${Buffer.byteLength(record)}:`).update(record).update('\0');
  }
  h.update(`COUNT:${count}:${receiptCount}`);
  return h.digest('hex');
}
export function checkpointSeal(key,record){
  return createHmac('sha256',key).update('ALW_CHECKPOINT_SEAL_V1\0').update(canonical(record)).digest('hex');
}
export function verifyCheckpointSeal(key,record,seal){
  if(typeof seal!=='string'||!SHA256.test(seal))return false;
  return timingSafeEqual(Buffer.from(checkpointSeal(key,record),'hex'),Buffer.from(seal,'hex'));
}
