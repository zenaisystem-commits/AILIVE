#!/usr/bin/env node
/** Offline, non-overwriting backups for the first home. A backup contains private data and the integrity key. */
import {mkdirSync,lstatSync,realpathSync,readFileSync,writeFileSync,copyFileSync,chmodSync,rmSync,mkdtempSync,renameSync,openSync,closeSync,readSync,fstatSync,constants,unlinkSync,fsyncSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {joinOperation} from '../../tools/operation-lock.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {ALPHA_HOME_ID,alphaHomeOptions} from '../sandbox-web/alpha-home-profile.mjs';
import {alphaManifest,alphaMarkerName} from '../sandbox-web/alpha-home-save.mjs';
const root=resolve(import.meta.dirname,'../..'),data=join(root,'simulation','data'),active=join(data,'alpha-home-v1'),backups=join(data,'alpha-backups');
const transaction=join(data,'.restore-transaction.json');
const dbName='world.sqlite',keyName='.alw-world-checkpoint.key',manifestName='backup-manifest.json';
const entry=p=>lstatSync(p,{throwIfNoEntry:false});
function regular(dir,name){const p=join(dir,name),s=entry(p);if(!s?.isFile()||s.nlink!==1)throw Error('ALPHA_BACKUP_UNSAFE_FILE: '+name);return p;}
function directory(dir){if(!entry(dir)?.isDirectory()||realpathSync(dir)!==resolve(dir))throw Error('ALPHA_BACKUP_UNSAFE_DIRECTORY');return dir;}
function digest(file){const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const st=fstatSync(fd);if(!st.isFile()||st.nlink!==1)throw Error('ALPHA_BACKUP_UNSAFE_FILE');const hash=createHash('sha256'),buf=Buffer.alloc(1024*1024);let n;while((n=readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,n));return hash.digest('hex');}finally{closeSync(fd);}}
function fileHashes(dir){return Object.fromEntries([dbName,keyName,alphaMarkerName].map(n=>[n,digest(regular(dir,n))]));}
function key(dir){const bytes=readFileSync(regular(dir,keyName));if(bytes.length!==48)throw Error('CHECKPOINT_KEY_INVALID');return bytes;}
function marker(dir){if(JSON.stringify(JSON.parse(readFileSync(regular(dir,alphaMarkerName),'utf8')))!==JSON.stringify(alphaManifest()))throw Error('ALPHA_PROFILE_MISMATCH');}
function open(dir){directory(dir);marker(dir);return createSandboxServer({databaseFile:regular(dir,dbName),port:0,seed:17,checkpointKey:key(dir),fastResume:true,...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID});}
function copyPrivate(src,dest,name){copyFileSync(regular(src,name),join(dest,name),1);chmodSync(join(dest,name),0o600);}
function files(src,dest){for(const name of [dbName,keyName,alphaMarkerName])copyPrivate(src,dest,name);}
async function validateBackup(dir){
 directory(dir);marker(dir);const manifest=JSON.parse(readFileSync(regular(dir,manifestName),'utf8'));
 if(![1,2].includes(manifest.format)||manifest.profile!==ALPHA_HOME_ID||manifest.digest!==digest(regular(dir,dbName)))throw Error('ALPHA_BACKUP_DIGEST_MISMATCH');
 if(manifest.format===2){const hashes=fileHashes(dir);if(!manifest.files||Object.keys(manifest.files).length!==3||Object.entries(hashes).some(([n,h])=>manifest.files[n]!==h))throw Error('ALPHA_BACKUP_DIGEST_MISMATCH');}
 // Verify a disposable copy. The backup remains immutable even when opening or sealing a checkpoint.
 const tmp=mkdtempSync(join(realpathSync(tmpdir()),'alw-alpha-backup-'));let app;
 try{files(dir,tmp);if(JSON.stringify(fileHashes(tmp))!==JSON.stringify(fileHashes(dir)))throw Error('ALPHA_BACKUP_COPY_MISMATCH');app=open(tmp);const proof=app.world.verify();if(JSON.stringify(proof)!==JSON.stringify(manifest.proof))throw Error('ALPHA_BACKUP_PROOF_MISMATCH');return proof;}
 finally{try{if(app)await app.stop();}finally{rmSync(tmp,{recursive:true,force:true});}}
}
async function makeBackup(){
 directory(data);directory(active);const app=open(active);let dest,staging;
 try{
  mkdirSync(backups,{recursive:true,mode:0o700});directory(backups);
  const name='backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID();dest=join(backups,name);staging=mkdtempSync(join(backups,'.pending-'));
  const proof=await app.backupAlpha(join(staging,dbName));chmodSync(join(staging,dbName),0o600);
  copyPrivate(active,staging,keyName);copyPrivate(active,staging,alphaMarkerName);
  writeFileSync(join(staging,manifestName),JSON.stringify({format:2,profile:ALPHA_HOME_ID,digest:digest(join(staging,dbName)),files:fileHashes(staging),proof},null,2)+'\n',{flag:'wx',mode:0o600,flush:true});
  await validateBackup(staging);for(const n of [dbName,keyName,alphaMarkerName,manifestName]){const fd=openSync(join(staging,n),'r');try{fsyncSync(fd);}finally{closeSync(fd);}}syncDirectory(staging);if(entry(dest))throw Error('ALPHA_BACKUP_TARGET_EXISTS');renameSync(staging,dest);staging=null;syncDirectory(backups);
  console.log('Alpha-Sicherung geprüft: '+name+'\nPfad: '+dest+'\nPrivat halten: Spielstand und Integritätsschlüssel.');
 }finally{try{await app.stop();}finally{if(staging)rmSync(staging,{recursive:true,force:true});}}
}
function syncDirectory(path){const fd=openSync(path,'r');try{fsyncSync(fd);}finally{closeSync(fd);}}
function readTransaction(){
 const path=regular(data,'.restore-transaction.json');if(entry(path).size>4096)throw Error('ALPHA_RESTORE_TRANSACTION_INVALID');
 const r=JSON.parse(readFileSync(path,'utf8'));
 if(r.schema!==1||!/^backup-[0-9TZ-]+-[a-f0-9-]{36}$/.test(r.backup??'')||!/^\.restore-pending-[A-Za-z0-9]{6}$/.test(r.stage??'')||!(r.preserved===null||/^alpha-preserved-[0-9TZ-]+-[a-f0-9-]{36}$/.test(r.preserved??''))||!r.hashes||Object.keys(r.hashes).length!==3||[dbName,keyName,alphaMarkerName].some(n=>!/^[a-f0-9]{64}$/.test(r.hashes[n]??'')))throw Error('ALPHA_RESTORE_TRANSACTION_INVALID');
 return r;
}
function matches(dir,hashes){directory(dir);return JSON.stringify(fileHashes(dir))===JSON.stringify(hashes);}
async function finishRestore(){
 directory(data);directory(backups);const r=readTransaction(),stage=join(data,r.stage),preserved=r.preserved&&join(data,r.preserved),src=join(backups,r.backup);
 await validateBackup(src);if(!matches(src,r.hashes))throw Error('ALPHA_RESTORE_SOURCE_CHANGED');
 // After publishing, the stage no longer exists. Only clear the journal if the active copy matches.
 if(!entry(stage)){
  if(!entry(active)||!matches(active,r.hashes)||preserved&&!entry(preserved)?.isDirectory())throw Error('ALPHA_RESTORE_STATE_AMBIGUOUS');
 }else{
  if(!matches(stage,r.hashes))throw Error('ALPHA_RESTORE_COPY_MISMATCH');
  if(preserved){
   if(entry(preserved)){directory(preserved);if(entry(active))throw Error('ALPHA_RESTORE_STATE_AMBIGUOUS');}
   else{directory(active);renameSync(active,preserved);syncDirectory(data);}
  }
  if(entry(active))throw Error('ALPHA_RESTORE_TARGET_EXISTS');renameSync(stage,active);syncDirectory(data);
 }
 unlinkSync(transaction);syncDirectory(data);
 if(preserved)console.log('Vorherige Welt vollständig erhalten: '+preserved);
 console.log('Alpha-Sicherung wiederhergestellt. Starte Starten.command.');
}
async function restore(name,{preserveExisting=false}={}){
 if(typeof name!=='string'||!/^backup-[0-9TZ-]+-[a-f0-9-]{36}$/.test(name))throw Error('ALPHA_INVALID_BACKUP_NAME');
 directory(data);directory(backups);if(entry(transaction))throw Error('ALPHA_RESTORE_PENDING');
 if(entry(active)&&!preserveExisting)throw Error('ALPHA_RESTORE_TARGET_EXISTS: Aktiven Spielstand zuerst bei beendetem Spiel separat sichern und den Ordner manuell umbenennen.');
 if(preserveExisting)directory(active);
 const src=join(backups,name);await validateBackup(src);
 const staging=mkdtempSync(join(data,'.restore-pending-'));let journalCreated=false;
 try{
  const before=fileHashes(src);files(src,staging);if(!matches(staging,before))throw Error('ALPHA_BACKUP_COPY_MISMATCH');copyPrivate(src,staging,manifestName);await validateBackup(staging);rmSync(join(staging,manifestName));
  for(const n of [dbName,keyName,alphaMarkerName]){const fd=openSync(join(staging,n),'r');try{fsyncSync(fd);}finally{closeSync(fd);}}syncDirectory(staging);
  const preserved=preserveExisting?'alpha-preserved-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID():null;
  if(preserved&&entry(join(data,preserved)))throw Error('ALPHA_PRESERVED_TARGET_EXISTS');
  const record={schema:1,backup:name,stage:staging.split('/').at(-1),preserved,hashes:before};
  // Exclusive intent before either rename. An unreadable intent blocks future starts.
  writeFileSync(transaction,JSON.stringify(record)+'\n',{flag:'wx',mode:0o600,flush:true});journalCreated=true;syncDirectory(data);
  await finishRestore();
 }finally{if(!journalCreated&&!entry(transaction))rmSync(staging,{recursive:true,force:true});}
}
let operation;
try{operation=joinOperation(root);const [cmd,name,...rest]=process.argv.slice(2);if(rest.length)throw Error('INVALID_ALPHA_SAVE_ARGUMENT');if(cmd==='backup'&&name===undefined){if(entry(transaction))throw Error('ALPHA_RESTORE_PENDING');await makeBackup();}else if(cmd==='finish-restore'&&name===undefined)await finishRestore();else if(cmd==='restore')await restore(name);else if(cmd==='recover')await restore(name,{preserveExisting:true});else throw Error('Aufruf: node simulation/scripts/alpha-save-admin.mjs backup | restore <Sicherungsname> | recover <Sicherungsname> | finish-restore');}
catch(e){console.error(e.message);process.exitCode=1;}
finally{operation?.();}
