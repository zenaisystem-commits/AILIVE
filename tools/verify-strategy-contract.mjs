/** A5: fail-closed static audit. The catalog documents checked behavior and
 * NEVER grants runtime permissions or constructs executable actions.
 */
import {readFileSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const spec={
 CONSERVE_STRONGER_FOOD:{owner:'simulation/sandbox-web/resident-food-policy.mjs',candidateActions:['LIFE_EAT','LIFE_TAKE']},
 LOWER_PURCHASE_PRICE:{owner:'simulation/sandbox-web/local-market-policy.mjs',candidateActions:['MARKET_BUY']}
};
const invariants=['ACTOR_SCOPED_CANONICAL_OUTCOMES_ONLY','CONTRARY_RESULT_INVALIDATES_PREFERENCE',
 'UNDERLYING_ACTIONS_UNCHANGED','RESOURCE_AND_HUNGER_SAFETY_BEFORE_EVIDENCE',
 'REPLAY_FROM_WORLD_JOURNAL','READ_ONLY_STRATEGY_PROJECTION'];
const same=(a,b)=>Array.isArray(a)&&new Set(a).size===a.length&&JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&same(Object.keys(obj),keys);
const fail=()=>{throw Error('STRATEGY_CONTRACT_DENIED');};
export function verifyStrategyContract(data,{sources}={}){
 if(!exact(data,['schemaVersion','authority','source','permittedEvidence','minimumDistinctSuccessfulMeals',
  'maxAgeMinutes','defaultNewMode','noNewActions','strategies','invariants'])||
  data.schemaVersion!==1||data.authority!=='READ_ONLY_NO_WORLD_WRITES'||
  data.source!=='CANONICAL_DOMAIN_LIFE_HISTORY'||!same(data.permittedEvidence,['LIFE_EAT_COMPLETED'])||
  data.minimumDistinctSuccessfulMeals!==2||data.maxAgeMinutes!==2880||
  data.defaultNewMode!=='OFF'||data.noNewActions!==true||
  !same(data.invariants,invariants)||!Array.isArray(data.strategies)||data.strategies.length!==2||
  !same(data.strategies.map(s=>s?.id),Object.keys(spec)))fail();
 for(const strategy of data.strategies){
  const s=spec[strategy.id];
  if(!exact(strategy,['id','owner','candidateActions','policy','authority'])||
     strategy.owner!==s.owner||!same(strategy.candidateActions,s.candidateActions)||
     strategy.policy!=='simulation/sandbox-web/meal-strategy-learning.mjs'||
     strategy.authority!=='EXISTING_DOMAIN_PREPARE_APPLY')fail();
  if(sources){
   if(!sources[strategy.owner]?.includes('evaluateMealStrategy')||
      !sources[strategy.policy]?.includes('export function evaluateMealStrategy'))fail();
  }
 }
 return {version:1,strategies:2,readonly:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const data=JSON.parse(readFileSync(join(root,'architecture/contracts/decision-strategies.json')));
  const sources=Object.fromEntries([...Object.values(spec).map(x=>x.owner),
    'simulation/sandbox-web/meal-strategy-learning.mjs'].map(file=>[file,readFileSync(join(root,file),'utf8')]));
  const result=verifyStrategyContract(data,{sources});
  console.log(`Strategy contract OK: ${result.strategies} read-only strategies; no authority granted.`);
 }catch(e){console.error(e.message);process.exitCode=1;}
}
