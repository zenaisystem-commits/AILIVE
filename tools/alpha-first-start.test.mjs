import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {openBrowser} from './studio/menu-server.mjs';
const root=resolve(import.meta.dirname,'..');
test('all public launcher modes reject unsupported Node before launching any operation',t=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-node-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 writeFileSync(join(dir,'node'),'#!/bin/bash\nif [ "$1" = -e ]; then exit 1; fi\nif [ "$1" = --version ]; then echo v20.0.0; exit 0; fi\necho UNEXPECTED_LAUNCH; exit 99\n',{mode:0o700});
 for(const args of [[],['--studio'],['--run'],['--offline'],['--help'],['--testbericht'],['--test-resilience']]){
  const r=spawnSync('/bin/bash',['Starten.command',...args],{cwd:root,env:{...process.env,PATH:dir+':/usr/bin:/bin'},encoding:'utf8'});
  assert.equal(r.status,1);assert.match(r.stderr,/22\.16.*v20\.0\.0/);assert.doesNotMatch(r.stdout+r.stderr,/UNEXPECTED_LAUNCH/);
 }
});
test('browser failure reports manual fallback once and never repeats private URL',()=>{
 const url='http://127.0.0.1:12345/#studio=private-token';
 for(const platform of ['darwin','linux'])for(const failure of ['exit','error','success','throw']){
  const child=new EventEmitter();child.unref=()=>{};const messages=[];
  openBrowser(url,{platform,notify:m=>messages.push(m),launch:(command,args,options)=>{
   assert.equal(command,platform==='darwin'?'open':'xdg-open');assert.deepEqual(args,[url]);assert.equal(options.detached,true);
   if(failure==='throw')throw Error('spawn failed');return child;
  }});
  if(failure==='exit')child.emit('exit',1,null);
  if(failure==='error'){child.emit('error',Error('missing'));child.emit('exit',1,null);}
  if(failure==='success')child.emit('exit',0,null);
  assert.equal(messages.length,failure==='success'?0:1);assert.doesNotMatch(messages.join(' '),/private-token/);
 }
});
