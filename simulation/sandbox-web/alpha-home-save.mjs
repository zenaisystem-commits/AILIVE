/** The profile marker is a local launch contract, not a cryptographic world proof. */
import {mkdirSync,lstatSync,readFileSync,writeFileSync,realpathSync,readdirSync,linkSync,unlinkSync,openSync,closeSync,fsyncSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {basename,dirname,join,resolve} from 'node:path';
import {ALPHA_HOME_ID,ALPHA_HOME_V2_ID,alphaHomeOptions,alphaHomeV2Options,BASKET_RESEARCH_ID,validBasketResearch} from './alpha-home-profile.mjs';
export const alphaMarkerName='alpha-home-profile.json';
const entry=p=>lstatSync(p,{throwIfNoEntry:false});
export function alphaManifest(){return {format:1,profile:ALPHA_HOME_ID,seed:17,options:alphaHomeOptions()};}
export function alphaV2Manifest(seed=17){if(!Number.isSafeInteger(seed)||seed<1)throw Error('INVALID_ALPHA_V2_SEED');return {format:1,profile:ALPHA_HOME_V2_ID,seed,options:alphaHomeV2Options()};}
function checkFile(p){const s=entry(p);if(!s?.isFile()||s.nlink!==1)throw Error('ALPHA_UNSAFE_FILE: '+p);}
export function basketResearchManifest(seed,mode){if(!validBasketResearch(seed,mode))throw Error('INVALID_BASKET_RESEARCH_PROFILE');return {format:1,profile:BASKET_RESEARCH_ID,seed,mode,options:alphaHomeOptions()};}
export const isBasketResearchDir=dir=>{const m=/^basket-research-v1-(17|41|73)-([a-z]+)$/.exec(basename(dir));return !!m&&validBasketResearch(Number(m[1]),m[2].toUpperCase());};
export const isAlphaV2Dir=dir=>/^alpha-home-v2-\d+$/.test(basename(dir));
export function basketResearchDir(seed,mode){if(!validBasketResearch(seed,mode))throw Error('INVALID_BASKET_RESEARCH_PROFILE');return `basket-research-v1-${seed}-${mode.toLowerCase()}`;}
export function prepareAlphaSave(root){return prepareProfileSave(root,'alpha-home-v1',alphaManifest());}
export function prepareAlphaV2Save(root,seed=17){return prepareProfileSave(root,`alpha-home-v2-${seed}`,alphaV2Manifest(seed));}
export function prepareBasketResearchSave(root,seed,mode){return prepareProfileSave(root,basketResearchDir(seed,mode),basketResearchManifest(seed,mode));}
function prepareProfileSave(root,dirName,manifest){
 const parent=join(root,'simulation','data'),dir=join(parent,dirName);
 mkdirSync(parent,{recursive:true});
 const safeRoot=realpathSync(resolve(root)),safeParent=join(safeRoot,'simulation','data'),safeDir=join(safeParent,dirName);
 if(realpathSync(parent)!==safeParent)throw Error('ALPHA_UNSAFE_SAVE_DIRECTORY');
 const db=join(dir,'world.sqlite'),marker=join(dir,alphaMarkerName);
 // Recover only an empty directory or a valid profile with no database artifacts.
 // Publish the marker atomically; never replace an existing marker or world.
 try{mkdirSync(dir,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
 if(!entry(dir).isDirectory()||realpathSync(dir)!==safeDir)throw Error('ALPHA_UNSAFE_SAVE_DIRECTORY');
 if(!entry(marker)){
  if(readdirSync(dir).length)throw Error('ALPHA_INCOMPLETE_SAVE: missing profile; manual recovery required');
  const temp=join(parent,'.alpha-profile-'+randomUUID()+'.tmp');
  const fd=openSync(temp,'wx',0o600);
  try{writeFileSync(fd,JSON.stringify(manifest,null,2)+'\n');fsyncSync(fd);}finally{closeSync(fd);}
  try{linkSync(temp,marker);}catch(e){if(e.code!=='EEXIST')throw e;}finally{unlinkSync(temp);}
 }
 checkFile(marker);
 if(JSON.stringify(JSON.parse(readFileSync(marker,'utf8')))!==JSON.stringify(manifest))throw Error('ALPHA_PROFILE_MISMATCH: Spielstand nicht automatisch migrieren.');
 const create=!entry(db);
 if(create){
  const extras=readdirSync(dir).filter(n=>n!==alphaMarkerName&&n!=='.alw-world-checkpoint.key');
  if(extras.length)throw Error('ALPHA_INCOMPLETE_SAVE: database artifacts present; manual recovery required');
  const key=join(dir,'.alw-world-checkpoint.key');if(entry(key)){checkFile(key);if(entry(key).size!==48)throw Error('CHECKPOINT_KEY_INVALID');}
 }else checkFile(db);
 return {db,create};
}
export function rejectAlphaSaveInLegacyLauncher(db){
 const parent=dirname(entry(db)?realpathSync(db):resolve(db));
 if(entry(join(parent,alphaMarkerName))||basename(parent)==='alpha-home-v1'||isAlphaV2Dir(parent)||isBasketResearchDir(parent))throw Error('ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER');
}
