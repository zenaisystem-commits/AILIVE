import test from 'node:test';
import assert from 'node:assert/strict';
import {finishFurniture,FINISH_KINDS} from './surface-detail.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/house-layout.mjs';

function canvasRecorder(){
  const calls=[];
  const funcs={
    createLinearGradient(){calls.push('linearGradient');return {addColorStop(){}};},
    createRadialGradient(){calls.push('radialGradient');return {addColorStop(){}};},
  };
  return {calls,ctx:new Proxy({}, {
    get(_,key){if(key in funcs)return funcs[key];if(typeof key==='string')return (...args)=>calls.push([key,...args]);},
    set(){return true;}
  })};
}

test('material finish never creates objects or mutates canonical furniture footprints',()=>{
  const fixture=structuredClone(HOUSE_LAYOUT.furniture);
  const {ctx,calls}=canvasRecorder();
  for(const f of HOUSE_LAYOUT.furniture){
    const count=calls.length;
    const decorated=finishFurniture(ctx,f);
    assert.equal(decorated,FINISH_KINDS.has(f.kind),`support ${f.kind}`);
    if(!decorated)assert.equal(calls.length,count);
  }
  assert.deepEqual(HOUSE_LAYOUT.furniture,fixture);
  assert.ok(calls.length>300,'real finish geometry should be drawn');
});

test('finished objects are deterministic and do not generate unrelated state',()=>{
  for(const kind of ['bed','rug','plant','tree','sofa','gardenbed','diningtable']){
    const f=HOUSE_LAYOUT.furniture.find(v=>v.kind===kind);
    assert.ok(f,`fixture ${kind}`);
    const a=canvasRecorder(),b=canvasRecorder();
    finishFurniture(a.ctx,f);finishFurniture(b.ctx,f);
    assert.deepEqual(a.calls,b.calls,`deterministic art for ${kind}`);
  }
});
