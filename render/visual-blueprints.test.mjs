import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarketVisualProposal,validateMarketVisualProposal,drawMarketVisualPreview} from './visual-blueprints.mjs';
test('design proposals are deterministic and do not change a live world',()=>{
 const cfg={id:'market-square',width:36,height:24,seed:23,stallCount:12,style:'garden',material:'oak'};
 const a=createMarketVisualProposal(cfg),b=createMarketVisualProposal(cfg);
 assert.deepEqual(a,b);assert.equal(a.stalls.length,12);assert.equal(a.status,'VISUAL_PROPOSAL_NOT_CONSTRUCTED');
 assert.notDeepEqual(a.stalls,createMarketVisualProposal({...cfg,seed:25}).stalls);
 assert.ok(validateMarketVisualProposal(a));
});
test('rejects oversized or malformed and overlapping plans',()=>{
 assert.throws(()=>createMarketVisualProposal({id:'?',width:20,height:20}),/INVALID_BLUEPRINT_ID/);
 assert.throws(()=>createMarketVisualProposal({id:'m',width:999,height:20}),/INVALID_WIDTH/);
 assert.throws(()=>createMarketVisualProposal({id:'m',width:20,height:20,stallCount:100000}),/INVALID_STALL_COUNT/);
 assert.throws(()=>createMarketVisualProposal({id:'m',width:20,height:20,material:'unapproved'}),/INVALID_VISUAL_STYLE/);
 const p=createMarketVisualProposal({id:'m',width:20,height:20,stallCount:2});
 const invalid=structuredClone(p);invalid.stalls[1]={...invalid.stalls[0],id:'another'};
 assert.throws(()=>validateMarketVisualProposal(invalid),/OVERLAPPING_STALLS/);
});
test('renders only proposed geometry, without modifying proposal',()=>{
 const p=createMarketVisualProposal({id:'m',width:20,height:20,stallCount:2});const before=JSON.stringify(p);
 const calls=[];const ctx={save(){},restore(){},fillRect(...args){calls.push(args)},set fillStyle(v){}};
 assert.equal(drawMarketVisualPreview(ctx,p),2);assert.equal(calls.length,6);assert.equal(JSON.stringify(p),before);
});
