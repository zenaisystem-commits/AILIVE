import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,symlinkSync,writeFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadOrCreateWorldCheckpointKey,worldCheckpointSecretPath} from './world-checkpoint-key.mjs';

test('world checkpoint key is created once, privately, outside SQLite and can be reused',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-world-secret-'));
 try{
  const db=join(dir,'world.sqlite'),path=worldCheckpointSecretPath(db);
  assert.notEqual(path,db);
  const a=loadOrCreateWorldCheckpointKey(db),b=loadOrCreateWorldCheckpointKey(db);
  assert.equal(a.length,48);assert.deepEqual(a,b);
  if(process.platform!=='win32')assert.equal(statSync(path).mode&0o077,0,'no permissions for group/others');
 }finally{rmSync(dir,{force:true,recursive:true});}
});
test('checkpoint key refuses symbolic links and truncated secrets',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-world-key-guard-'));
 try{
  const db=join(dir,'world.sqlite'),path=worldCheckpointSecretPath(db),target=join(dir,'other');
  writeFileSync(target,Buffer.alloc(48));symlinkSync(target,path);
  assert.throws(()=>loadOrCreateWorldCheckpointKey(db),/CHECKPOINT_KEY_UNSAFE_PATH/);
  rmSync(path);
  writeFileSync(path,Buffer.alloc(3));
  assert.throws(()=>loadOrCreateWorldCheckpointKey(db),/CHECKPOINT_KEY_INVALID/);
 }finally{rmSync(dir,{force:true,recursive:true});}
});
