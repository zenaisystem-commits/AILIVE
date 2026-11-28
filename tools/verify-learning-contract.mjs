/** A1: static, deny-by-default audit of the read-only learning register.
 * Never imported by the game as an authority to execute any action.
 */
import {readFileSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const allowedSources={
  'direct-action-effect':{authority:'domain-memory + domain-v2',types:['ActionCompletedV2'],knowledge:['EXPERIENCED'],scopes:['ACTOR','TARGET','NEED']},
  'interpretation':{authority:'domain-memory',types:['MemoryInterpretedV2'],knowledge:['INFERRED'],scopes:['ACTOR','TARGET','NEED']},
  'consented-report':{authority:'domain-memory',types:['MemoryReportedV2'],knowledge:['REPORTED'],scopes:['TARGET']}
};
const requiredInvariantNames=['ACTOR_SCOPED_PRIVATE_READ','CANONICAL_SOURCE_EVENT_REQUIRED','CANONICAL_MEMORY_CREATION_REQUIRED',
 'EXACT_CONTEXT_AND_TIME_ANCHOR','REPORTED_IS_NOT_WORLD_VERIFIED','NO_DUPLICATE_EVIDENCE_REWEIGHTING',
 'OLDER_MUTABLE_SNAPSHOTS_ARE_NOT_CONTRADICTIONS','DETERMINISTIC_REPLAY','NO_WORLD_WRITES'];
const proofFields=new Set(['sourceEventId','memoryEventId','asOfEventId','ownerId','contextId','effectAfter','derivedFrom','reportChain','recipientId']);
const fail=message=>{throw Error(`LEARNING_CONTRACT_DENIED: ${message}`);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const same=(a,b)=>Array.isArray(a)&&new Set(a).size===a.length&&eq([...a].sort(),[...b].sort());
export function verifyLearningContract(c,{sourceText}={}){
 if(!c||typeof c!=='object'||Array.isArray(c)||!eq(Object.keys(c).sort(),
   ['schemaVersion','policyVersion','purpose','authority','writePermission','unknownCapability','defaultRuntimeMode','sources','creationEventType','perceptionEventType','invariants','migration','notes'].sort())||
   c.schemaVersion!==1||c.policyVersion!==1||c.authority!=='CANONICAL_WORLDSTORE_ONLY'||c.writePermission!=='NONE'||
   c.unknownCapability!=='REJECT'||c.defaultRuntimeMode!=='OPT_IN_OWNER_READ_ONLY'||
   c.migration!=='NO_PERSISTED_CHANGE_TO_MEMORY_RULE_V1_V2_V3'||!same(c.invariants,requiredInvariantNames))fail('header/authority/invariants');
 if(!c.sources||typeof c.sources!=='object'||!same(Object.keys(c.sources),Object.keys(allowedSources)))fail('unknown or missing learning capability');
 for(const [name,policy] of Object.entries(allowedSources)){
  const source=c.sources[name];
  if(!source||!eq(Object.keys(source).sort(),['authority','sourceEventTypes','knowledgeTypes','scope','requiredProof'].sort())||
    source.authority!==policy.authority||!same(source.sourceEventTypes,policy.types)||!same(source.knowledgeTypes,policy.knowledge)||
    !same(source.scope,policy.scopes)||!Array.isArray(source.requiredProof)||
    source.requiredProof.some(f=>!proofFields.has(f))||new Set(source.requiredProof).size!==source.requiredProof.length||
    !['sourceEventId','memoryEventId','asOfEventId','ownerId'].every(f=>source.requiredProof.includes(f)))fail(name);
  if(name==='direct-action-effect'&&!['contextId','effectAfter'].every(f=>source.requiredProof.includes(f))||
     name==='consented-report'&&!['derivedFrom','reportChain','recipientId'].every(f=>source.requiredProof.includes(f)))fail(`${name} missing proof requirements`);
 }
 if(c.creationEventType!=='PrivateMemoryAddedV2'||c.perceptionEventType!=='NpcObservedV2')fail('missing canonical creation/perception event');
 if(sourceText!==undefined){
  for(const name of [...Object.values(allowedSources).flatMap(p=>p.types),c.creationEventType,c.perceptionEventType]){
   if(!sourceText.includes(`'${name}'`)&&!sourceText.includes(`"${name}"`))fail(`event not found in actual source: ${name}`);
  }
 }
 return {schemaVersion:1,sourceCount:3,readonly:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const contract=JSON.parse(readFileSync(join(root,'architecture/contracts/learning-capabilities.json'),'utf8'));
 const sources=['simulation/src/core/domain-v2.ts','simulation/src/core/domain-memory.ts']
   .map(f=>readFileSync(join(root,f),'utf8')).join('\n');
 try{const result=verifyLearningContract(contract,{sourceText:sources});console.log(`Learning contract: ${result.sourceCount} verified read-only sources; no permissions granted.`);}
 catch(error){console.error(error.message);process.exitCode=1;}
}
