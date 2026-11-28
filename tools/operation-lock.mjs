/** Shared project operating lease. Local process coordination, not an OS security sandbox. */
import {mkdirSync,writeFileSync,lstatSync,readFileSync,unlinkSync,rmdirSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
export function acquireOperation(root){
 root=realpathSync(root);const lock=join(root,'.alpha-operation.lock'),owner=join(lock,'owner.json');
 try{mkdirSync(lock,{mode:0o700});}catch(e){if(e.code==='EEXIST')throw Error('ALPHA_OPERATION_LOCKED: Betrieb beenden; nach einem Absturz alle Prozesse pruefen, bevor die Sperre manuell entfernt wird.');throw e;}
 const identity=lstatSync(lock),token=randomUUID(),record=JSON.stringify({pid:process.pid,started:new Date().toISOString(),token});
 const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino;
 try{writeFileSync(owner,record,{flag:'wx',mode:0o600,flush:true});}catch(e){try{if(same(identity,lstatSync(lock)))rmdirSync(lock);}catch{}throw e;}
 const ownerIdentity=lstatSync(owner);let released=false;
 const release=()=>{if(released)return;released=true;
  // Never remove a replacement directory or an unexpected file recursively.
  try{const d=lstatSync(lock),f=lstatSync(owner);if(!d.isDirectory()||!same(identity,d)||!f.isFile()||f.nlink!==1||!same(ownerIdentity,f)||f.size!==Buffer.byteLength(record)||readFileSync(owner,'utf8')!==record)throw Error('LOCK_OWNER_CHANGED');unlinkSync(owner);rmdirSync(lock);}
  catch(e){console.error('Betriebssperre nicht entfernt: '+(e.code??e.message)+'; manuelle Prozessprüfung erforderlich.');}
 };
 return Object.assign(release,{token});
}

export const operationTokenKey='ALW_OPERATION_LEASE';
// A child may join only the explicitly delegated, still-live operating lease.
// A stale or forged token never falls back to opening a new world.
export function joinOperation(root,env=process.env){
 const token=env[operationTokenKey];
 if(token===undefined)return acquireOperation(root);
 const dir=join(realpathSync(root),'.alpha-operation.lock'),file=join(dir,'owner.json');
 try{
  const d=lstatSync(dir),f=lstatSync(file);
  if(!d.isDirectory()||!f.isFile()||f.nlink!==1||f.size>4096)throw Error('UNSAFE');
  const owner=JSON.parse(readFileSync(file,'utf8'));
  if(!/^[a-f0-9-]{36}$/.test(token)||owner.token!==token||!Number.isSafeInteger(owner.pid)||owner.pid<1)throw Error('INVALID');
  process.kill(owner.pid,0);
 }catch{throw Error('ALPHA_OPERATION_LEASE_INVALID');}
 return Object.assign(()=>{},{token});
}
export function operationEnvironment(env,lease){return {...env,[operationTokenKey]:lease.token};}
