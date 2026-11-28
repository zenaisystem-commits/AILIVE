#!/usr/bin/env node
/** Check that the TypeScript source AND its distributed JavaScript match the
 * build verified by the release packer. No file timestamp dependence: ZIP
 * extractors legitimately assign different timestamps to files.
 * Explicit --write is for maintainers, after a deliberate successful build.
 */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,join,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=join(root,'simulation','src');
const dist=join(root,'simulation','dist');
const manifestPath=join(root,'simulation','runtime-build-fingerprint.json');
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
function walk(path){return readdirSync(path,{withFileTypes:true}).flatMap(d=>{
 const f=join(path,d.name);
 if(d.isSymbolicLink())throw Error(`Unexpected symlink: ${f}`);
 return d.isDirectory()?walk(f):d.isFile()&&d.name.endsWith('.ts')?[f]:[];
});}
function current(){return walk(src).map(file=>{
 const source=relative(src,file).replaceAll('\\','/');
 const output=source.replace(/\.ts$/,'.js');
 return {source,output,sourceSha256:hash(file),outputSha256:hash(join(dist,output))};
 }).sort((a,b)=>a.source.localeCompare(b.source,'en'));}
try{
 const files=current();
 if(process.argv.includes('--write')){
  writeFileSync(manifestPath,JSON.stringify({schemaVersion:1,files},null,2)+'\n');
  console.log(`Build fingerprint written (${files.length} TypeScript modules)`);
 } else {
  const expected=JSON.parse(readFileSync(manifestPath,'utf8'));
  if(expected.schemaVersion!==1||JSON.stringify(expected.files)!==JSON.stringify(files))
   throw Error('BUILD_FINGERPRINT_MISMATCH: TypeScript source and compiled JavaScript do not match the release');
  console.log(`Build fingerprint OK (${files.length} modules)`);
 }
}catch(e){console.error('BUILD_CHECK_FAILED:',e.message);process.exitCode=1;}
