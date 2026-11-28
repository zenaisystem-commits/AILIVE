/** Local file-backed HMAC secret for attested WorldStore checkpoints.
 * This is NOT the game state or an encryption key. Keep it outside exports,
 * releases and logs; when moving a signed world, also move this key file.
 */
import {randomBytes} from 'node:crypto';
import {openSync,closeSync,writeFileSync,readFileSync,lstatSync,mkdirSync,constants} from 'node:fs';
import {join,dirname} from 'node:path';

export function worldCheckpointSecretPath(databaseFile){
 return join(dirname(databaseFile),'.alw-world-checkpoint.key');
}
export function loadOrCreateWorldCheckpointKey(databaseFile){
 const filename=worldCheckpointSecretPath(databaseFile);
 mkdirSync(dirname(filename),{recursive:true});
 const stat=lstatSync(filename,{throwIfNoEntry:false});
 if(stat){
  if(!stat.isFile()||stat.isSymbolicLink())throw new Error('CHECKPOINT_KEY_UNSAFE_PATH');
  const key=readFileSync(filename);
  if(key.length!==48)throw new Error('CHECKPOINT_KEY_INVALID: expected 48 bytes');
  return key;
 }
 const key=randomBytes(48);
 // Atomic exclusive creation prevents replacing an existing key or following
 // a malicious symlink. Race: a second launcher can simply read its winner.
 let handle;
 try{
  handle=openSync(filename,constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY|(constants.O_NOFOLLOW??0),0o600);
  writeFileSync(handle,key);
 }catch(error){
  if(error.code==='EEXIST')return loadOrCreateWorldCheckpointKey(databaseFile);
  throw error;
 }finally{if(handle!==undefined)closeSync(handle);}
 return key;
}
