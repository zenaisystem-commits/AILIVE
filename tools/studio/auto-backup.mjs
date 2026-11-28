/** Opt-in maintenance while the Studio is idle. Never deletes a generation. */
import {lstatSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {getSetting,saveSetting} from '../alpha-local-settings.mjs';
import {backupName,projectInventory} from './project-inventory.mjs';
const key='STUDIO_AUTO_BACKUP',day=86400000;
export function saveAutoBackup(root,enabled){if(typeof enabled!=='boolean')throw Error('INVALID_BACKUP_SETTING');saveSetting(root,key,enabled?'on':'off');}
export function autoBackupState(root,overview,now=Date.now()){
 let enabled=false;try{const raw=getSetting(root,key);if(!['on','off'].includes(raw))throw Error('INVALID_BACKUP_SETTING');enabled=raw==='on';}catch(e){if(e.code!=='ENOENT')return {enabled:false,state:'invalid',lastSuccess:null};}
 const last=overview.records.find(r=>r.action==='backup'&&r.state==='finished');const lastSuccess=last?.finishedAt??null;
 const result=state=>({enabled,state,lastSuccess});
 if(!enabled)return result('off');if(overview.condition!=='ready'||overview.world!=='present')return result('waiting');
 try{const p=join(root,'simulation','data','alpha-backups'),s=lstatSync(p,{throwIfNoEntry:false});if(s&&(!s.isDirectory()||s.isSymbolicLink()))return result('invalid');
 if(s&&readdirSync(p).filter(backupName).length>=30)return result('limit');
 const bytes=projectInventory(root).world.bytes;if(!Number.isSafeInteger(bytes)||!Number.isSafeInteger(overview.freeBytes)||overview.freeBytes<256*1024*1024+3*bytes)return result('space');
 }catch{return result('invalid');}
 const attempted=overview.records.find(r=>r.action==='backup');if(attempted&&['failed','unconfirmed'].includes(attempted.state)&&now-Date.parse(attempted.finishedAt??attempted.startedAt)<3600000)return result('retry');
 if(lastSuccess&&now-Date.parse(lastSuccess)<day)return result('scheduled');return result('due');
}
