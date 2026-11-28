import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {alphaGeminiSettings,createAlphaBudget} from './alpha-gemini-budget.mjs';
const url='https://generativelanguage.googleapis.com/v1beta/interactions';
const opts={method:'POST',body:JSON.stringify({model:'gemini-3.1-flash-lite',input:'test',store:false,generation_config:{max_output_tokens:128}})};
const response=(usage={total_input_tokens:100,total_output_tokens:20,total_thought_tokens:10})=>({ok:true,status:200,json:async()=>({usage})});
function setup(t,env={},fetchImpl=async()=>response()){
 const dir=mkdtempSync(join(tmpdir(),'alw-cost-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));let now=Date.parse('2026-11-25T18:00:00Z'),calls=0;const events=[];
 const open=()=>createAlphaBudget({file:join(dir,'budget.sqlite'),settings:alphaGeminiSettings(env),now:()=>now,fetchImpl:async(...args)=>{calls++;return fetchImpl(...args);},onUsage:x=>events.push(x)});
 return {open,advance:ms=>now+=ms,events,calls:()=>calls,dir};
}
test('actual usage includes thought tokens, survives restart, enforces rate and daily call limits',async t=>{
 const f=setup(t,{ALW_ALPHA_GEMINI_DAILY:'2'});let b=f.open();await b.fetch(url,opts);assert.equal(b.summary().day.micro,70);b.close();b=f.open();
 await assert.rejects(b.fetch(url,opts),/minute_requests/);f.advance(60001);await b.fetch(url,opts);f.advance(60001);await assert.rejects(b.fetch(url,opts),/daily_requests/);assert.equal(f.calls(),2);assert.equal(b.summary().day.micro,140);b.close();
});
test('daily cost gate blocks before network; monthly cap persists across Pacific days',async t=>{
 const f=setup(t,{ALW_ALPHA_GEMINI_DAY_MICROUSD:'600',ALW_ALPHA_GEMINI_MONTH_MICROUSD:'500'});const b=f.open();await b.fetch(url,opts);f.advance(86400000);await assert.rejects(b.fetch(url,opts),/monthly_cost/);assert.equal(f.calls(),1);b.close();
 const g=setup(t,{ALW_ALPHA_GEMINI_DAY_MICROUSD:'0'});const z=g.open();await assert.rejects(z.fetch(url,opts),/daily_cost/);assert.equal(g.calls(),0);z.close();
});
test('HTTP failure, network failure and missing usage retain reservation',async t=>{
 let i=0;const f=setup(t,{},async()=>{i++;if(i===1)return {ok:false,status:429};if(i===2)throw Error('offline');return response({total_input_tokens:10,total_output_tokens:2});});const b=f.open();await b.fetch(url,opts);f.advance(60001);await assert.rejects(b.fetch(url,opts),/offline/);f.advance(60001);await b.fetch(url,opts);assert.equal(b.summary().day.calls,3);assert.equal(b.summary().day.micro,3*449);assert.ok(f.events.every(x=>!x.measured));b.close();
});
test('invalid model, alternate endpoint and payload fail before dispatch',async t=>{
 assert.throws(()=>alphaGeminiSettings({ALW_ALPHA_GEMINI_MODEL:'expensive'}));const f=setup(t);const b=f.open();await assert.rejects(b.fetch('https://other.example',opts),/ENDPOINT/);await assert.rejects(b.fetch(url,{...opts,body:JSON.stringify({...JSON.parse(opts.body),tools:[{}]})}),/PAYLOAD/);assert.equal(f.calls(),0);b.close();
});
test('corrupt ledger fails closed',t=>{const f=setup(t);writeFileSync(join(f.dir,'budget.sqlite'),'corrupt');assert.throws(()=>f.open());assert.equal(f.calls(),0);});
test('two concurrent instances share the persisted reservation before an HTTP response arrives',async t=>{
 let release;const pending=new Promise(r=>release=r);const f=setup(t,{ALW_ALPHA_GEMINI_DAILY:'1'},()=>pending);const first=f.open(),second=f.open();const request=first.fetch(url,opts);assert.equal(second.summary().day.calls,1);await assert.rejects(second.fetch(url,opts),/daily_requests/);assert.equal(f.calls(),1);release(response());await request;assert.equal(second.summary().day.micro,70);first.close();second.close();
});
