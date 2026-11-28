import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyLearningContract} from './verify-learning-contract.mjs';
const contract=JSON.parse(readFileSync(new URL('../architecture/contracts/learning-capabilities.json',import.meta.url)));
const source=['../simulation/src/core/domain-v2.ts','../simulation/src/core/domain-memory.ts']
 .map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
const copy=()=>structuredClone(contract);
test('learning contract recognizes only actual canonical event sources',()=>{
 assert.deepEqual(verifyLearningContract(contract,{sourceText:source}),{schemaVersion:1,sourceCount:3,readonly:true});
});
test('new unknown capabilities, verbs or grant authority fail closed',()=>{
 for(const change of [c=>c.sources.teleport={...c.sources.interpretation},c=>c.writePermission='CAN_WRITE',
  c=>c.unknownCapability='ALLOW',c=>c.sources.interpretation.sourceEventTypes=['MagicEventV99'],
  c=>c.sources['consented-report'].scope.push('NEED')]){
  const c=copy();change(c);assert.throws(()=>verifyLearningContract(c,{sourceText:source}),/LEARNING_CONTRACT_DENIED/);
 }
});
test('all provenance requirements are mandatory; registry never authorizes indirect reports as first-hand truth',()=>{
 for(const change of [c=>c.sources['consented-report'].requiredProof.splice(0,1),
  c=>c.sources['direct-action-effect'].requiredProof=c.sources['direct-action-effect'].requiredProof.filter(x=>x!=='effectAfter'),
  c=>c.sources['consented-report'].knowledgeTypes=['EXPERIENCED']]){
  const c=copy();change(c);assert.throws(()=>verifyLearningContract(c),/LEARNING_CONTRACT_DENIED/);
 }
});
test('tampering with declared event in source is detected, not silently accepted',()=>{
 assert.throws(()=>verifyLearningContract(contract,{sourceText:'const unrelated = true;'}),/event not found/);
});
