/** Fail closed on incomplete restore, including a dangling symlink. No repair here. */
import {lstatSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const entry=p=>lstatSync(p,{throwIfNoEntry:false});
export function restoreGuard(root){
 const sim=join(root,'simulation'),data=join(sim,'data');
 try{for(const p of [sim,data]){const st=entry(p);if(!st)return 'clear';if(!st.isDirectory())return 'unsafe';}
 if(entry(join(data,'.restore-transaction.json')))return 'pending';
 if(!entry(join(data,'alpha-home-v1'))&&readdirSync(data).some(n=>/^alpha-preserved-[0-9TZ-]+-[a-f0-9-]{36}$/.test(n)))return 'missing';
 return 'clear';}catch{return 'unsafe';}
}
export function requireWorldReady(root){if(restoreGuard(root)!=='clear')throw Error('ALPHA_RESTORE_PENDING');}
