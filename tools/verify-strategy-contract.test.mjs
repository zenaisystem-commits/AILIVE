import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyStrategyContract} from './verify-strategy-contract.mjs';
const contract=JSON.parse(readFileSync(new URL('../architecture/contracts/decision-strategies.json',import.meta.url)));
const copy=()=>structuredClone(contract);
test('static strategy registry permits only actual read-only strategies',()=>{
 assert.deepEqual(verifyStrategyContract(contract),{version:1,strategies:2,readonly:true});
});
test('a new action, synthetic evidence, loosened threshold or write permission fails closed',()=>{
 const changes=[c=>c.strategies[0].candidateActions.push('SPAWN_BREAD'),
  c=>c.source='LLM_MEMORY',c=>c.permittedEvidence.push('REPORTED'),
  c=>c.minimumDistinctSuccessfulMeals=1,c=>c.maxAgeMinutes=Infinity,
  c=>c.authority='DIRECT_WORLD_WRITE',c=>c.strategies.push({...c.strategies[0],id:'MAKE_NEW_RECIPE'}),
  c=>c.strategies[0].policy='../unsafe.mjs'];
 for(const change of changes){const next=copy();change(next);
  assert.throws(()=>verifyStrategyContract(next),/STRATEGY_CONTRACT_DENIED/);
 }
});
