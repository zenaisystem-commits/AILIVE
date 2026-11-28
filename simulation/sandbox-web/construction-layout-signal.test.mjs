import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchConstruction} from './construction-policy.mjs';
import {MARKET_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';

test('a confirmed building completion refreshes the host collision layout exactly once',()=>{
 const project={id:'proof-market',status:'WORKING',workerId:'nora',blueprintId:MARKET_BLUEPRINT_ID,
  workMinutes:150,site:{workTile:{x:40,y:40}},lastWorkAt:42};
 const calls=[];
 const world={
  frame:()=>({simMinute:43,worldVersion:198,residents:[{id:'nora',localTile:{x:40,y:40},localGoal:null,transit:null,activity:'WAIT'}]}),
  constructionState:()=>({project,structures:{}}),communityConsentState:()=>({proposals:{}}),
  constructionWorkerBlock:()=>null,
  constructionControl:request=>{calls.push(request);return {status:'COMMITTED',version:199};}
 };
 const completed=dispatchConstruction(world,{});
 assert.equal(completed.layoutChanged,true);
 assert.equal(calls.length,1);
 assert.equal(calls[0].action.type,'CONSTRUCTION_COMPLETE');
 project.workMinutes=149;project.lastWorkAt=43;
 assert.equal(dispatchConstruction(world,{}),null);
 assert.equal(calls.length,1,'no speculative completion or geometry update');
});
