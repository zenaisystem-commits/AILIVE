import test from 'node:test';import assert from 'node:assert/strict';
import {summarizeDiscovery} from './compare-incidental-perception.mjs';
test('incidental audit counts retained marked episodes and distinct actor/object pairs, not ordinary ROAM memories',()=>{
 const row=(id,entities)=>({sourceEventId:id,at:1,entities});
 const report={memories:{nora:[row('a',['discovery:incidental:v1','landmark:house-workbench']),row('b',['discovery:incidental:v1','landmark:house-workbench','landmark:house-reading'])],tim:[row('c',['landmark:house-workbench'])]}};
 const d=summarizeDiscovery(report);assert.equal(d.retainedIncidentalEpisodes,2);assert.equal(d.actorsWithIncidental,1);assert.deepEqual(d.actorObjects,{nora:['house-reading','house-workbench']});
 report.memories.nora.push(report.memories.nora[0]);assert.throws(()=>summarizeDiscovery(report));
});
