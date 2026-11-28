import {lstatSync,realpathSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import * as sqlite from 'node:sqlite';

export function acquireWorldWriter(databaseFile){
 if(databaseFile===':memory:')return {databaseFile,release:()=>{}};
 const file=resolve(databaseFile);
 const entry=lstatSync(file,{throwIfNoEntry:false});
 const canonical=entry?realpathSync(file):join(realpathSync(dirname(file)),basename(file));
 const target=lstatSync(canonical,{throwIfNoEntry:false});
 if(target&&(!target.isFile()||target.nlink!==1))throw new Error('WORLD_DATABASE_NOT_A_SINGLE_FILE');
 const lockPath=canonical+'.lock.sqlite';
 const lockEntry=lstatSync(lockPath,{throwIfNoEntry:false});
 if(lockEntry&&(!lockEntry.isFile()||lockEntry.nlink!==1))throw new Error('WORLD_LOCK_NOT_A_SINGLE_FILE');
 const lock=new DatabaseSync(lockPath);
 try{
  // A separate SQLite file holds the reservation for the life of this host.
  // Closing it or exiting the process releases the OS lock. Keep the file
  // itself so an opening process cannot accidentally lock a different inode.
  lock.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE;');
 }catch(error){
  lock.close();
  if((error.errcode&255)===5||(error.errcode&255)===6)
   throw new Error('WORLD_WRITER_IN_USE: Dieser Spielstand läuft bereits in einer anderen Instanz.',{cause:error});
  throw error;
 }
 return {databaseFile:canonical,release:()=>lock.close(),async backupTo(destination){
  if(lstatSync(destination,{throwIfNoEntry:false}))throw Error('BACKUP_DESTINATION_EXISTS');
  if(typeof sqlite.backup!=='function')throw Error('SQLITE_BACKUP_REQUIRES_NODE_22_16');
  const source=new DatabaseSync(canonical,{readOnly:true});
  try{await sqlite.backup(source,destination);}finally{source.close();}
 }};
}
