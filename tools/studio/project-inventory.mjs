/** Read-only, bounded inventory; do not expose paths, log contents or integrity keys. */
import {lstatSync,readdirSync,openSync,fstatSync,readFileSync,closeSync,constants} from 'node:fs';
import {join} from 'node:path';
const entry=p=>lstatSync(p,{throwIfNoEntry:false});
function dir(root,...parts){let p=root;for(const part of parts){p=join(p,part);const s=entry(p);if(!s?.isDirectory()||s.isSymbolicLink())return null;}return p;}
function json(file){const s=entry(file);if(!s?.isFile()||s.nlink!==1||s.size>512*1024)return null;let fd;try{fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);const actual=fstatSync(fd);if(!actual.isFile()||actual.nlink!==1||actual.size>512*1024)return null;return JSON.parse(readFileSync(fd,'utf8'));}catch{return null;}finally{if(fd!==undefined)closeSync(fd);}}
const number=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const stamp=n=>typeof n==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(n)?n:null;
const faultIds=['fault-process','fault-recovery','fault-provider','fault-knowledge'];
const statuses=new Set(['RUNNING','PASS','FAIL','TIMEOUT','INTERRUPTED','PARTIAL']);
export const backupName=n=>typeof n==='string'&&/^backup-[0-9TZ-]+-[a-f0-9-]{36}$/.test(n);
function recent(p,filter){return p?readdirSync(p,{withFileTypes:true}).filter(filter).map(e=>e.name).sort().reverse().slice(0,20):[];}
export function projectInventory(root){
 const active=dir(root,'simulation','data','alpha-home-v1'),data=dir(root,'simulation','data'),backupDir=dir(root,'simulation','data','alpha-backups'),reportDir=dir(root,'test-reports');
 const activeExists=!!(data&&entry(join(data,'alpha-home-v1'))),db=active&&entry(join(active,'world.sqlite'));
 const backups=recent(backupDir,e=>e.isDirectory()&&backupName(e.name)).map(name=>{const p=dir(backupDir,name),m=p&&json(join(p,'backup-manifest.json')),s=p&&entry(join(p,'world.sqlite'));return {name,bytes:s?.isFile()?s.size:null,manifestPresent:!!([1,2].includes(m?.format)&&m?.profile==='ALPHA_HOME_V1'&&typeof m?.digest==='string')};});
 const reports=recent(reportDir,e=>e.isFile()&&/^\d{4}-[0-9TZ-]+-(quick|full|longrun|resilience)\.json$/.test(e.name)).map(name=>{const r=json(join(reportDir,name));if(r?.schemaVersion!==1||!['quick','full','longrun','resilience'].includes(r.profile)||!statuses.has(r.status))return null;const s=r.summary??{},steps=Array.isArray(r.steps)?r.steps:[];const checks=r.profile==='resilience'?steps.filter(x=>faultIds.includes(x?.id)&&statuses.has(x.status)).slice(0,4).map(x=>({id:x.id,status:x.status})):null;const verified=r.profile!=='resilience'||r.status!=='PASS'||(checks.length===4&&faultIds.every(id=>checks.some(x=>x.id===id&&x.status==='PASS'))&&s.executedSteps===4&&s.plannedSteps===4&&number(s.reportedTests)>0&&s.reportedTests===s.reportedPassed&&s.reportedFailed===0);return {profile:r.profile,status:verified?r.status:'FAIL',startedAt:stamp(r.startedAt),finishedAt:stamp(r.finishedAt),elapsedMs:number(r.elapsedMs),executed:number(s.executedSteps)??steps.length,planned:number(s.plannedSteps),passed:number(s.reportedPassed),tests:number(s.reportedTests),failed:number(s.reportedFailed),...(checks?{checks}:{})};}).filter(Boolean);
 const preserved=recent(data,e=>e.isDirectory()&&/^alpha-preserved-[0-9TZ-]+-[a-f0-9-]{36}$/.test(e.name));
 return {preserved,world:{state:db?.isFile()?'present':activeExists?'incomplete':'absent',bytes:db?.isFile()?db.size:null,modifiedAt:db?.isFile()?db.mtime.toISOString():null},backups,reports};
}
