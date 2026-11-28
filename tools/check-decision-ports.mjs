#!/usr/bin/env node
/** Source-level wiring guard complementing runtime ports + WorldStore validation.
 * Deliberately not a JS sandbox or a substitute for runtime command validation.
 */
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const policyIsValid=p=>p?.schemaVersion===1&&p?.ports&&
 Object.keys(p.ports).length===2&&
 p.ports.settlement?.jurisdictionId==='community-development'&&
 p.ports.procurement?.jurisdictionId==='outside-household-food'&&
 p.ports.settlement?.actorScope==='CURRENT_RESIDENTS'&&
 p.ports.procurement?.actorScope==='CURRENT_RESIDENTS'&&
 same(p.ports.settlement?.actorCommands,['COMMUNITY_POSITION','COMMUNITY_VOTE','COMMUNITY_PROPOSE','COMMUNITY_SEARCH_SUPPLIER','CONSTRUCTION_VOLUNTEER'])&&
 same(p.ports.procurement?.actorCommands,['HOUSEHOLD_ORDER','FOUNDER_MANDATE_SET'])&&
 same(p.ports.settlement?.controlCommands,[])&&
 same(p.ports.procurement?.controlCommands,['HOUSEHOLD_ARCHIVE','HOUSEHOLD_MARKET_SUPPLY','HOUSEHOLD_DELAY_DELIVERY','HOUSEHOLD_DELIVER'])&&
 p.security?.unknownMethods==='DENY'&&p.security?.unknownCommands==='DENY'&&
 p.security?.crossJurisdiction==='DENY'&&p.security?.actorSpoofing==='DENY'&&
 p.security?.canonicalValidation==='REQUIRED'&&p.security?.settingsCannotGrantRights===true;
const specs=[
 {branch:'settlement',module:'settlement-decisions.mjs',dispatcher:'dispatchSettlementDecisions',
  name:'settlementPort',factory:'createSettlementPort'},
 {branch:'procurement',module:'household-procurement-policy.mjs',dispatcher:'dispatchHouseholdProcurement',
  name:'procurementPort',factory:'createProcurementPort'}
];
export function checkDecisionPorts(root=ROOT){
 const errors=[];const methods={};
 let rights;
 try{const policy=JSON.parse(readFileSync(join(root,'architecture/policies/decision-port-scopes.json'),'utf8'));if(!policyIsValid(policy))throw Error('INVALID');rights=policy.ports;}
 catch{return {errors:['DECISION_PORT_POLICY_INVALID'],methods};}
 const hostFile=join(root,'simulation/sandbox-web/server.mjs');
 const host=existsSync(hostFile)?readFileSync(hostFile,'utf8'):'';
 for(const spec of specs){
  const path=join(root,'simulation/sandbox-web',spec.module);
  if(!existsSync(path)){errors.push(`DECISION_PORT_LEAF_MISSING: ${spec.branch}`);continue;}
  const source=readFileSync(path,'utf8');
  const allowed=new Set([...rights[spec.branch].readMethods,'npc',...(rights[spec.branch].controlCommands.length?['householdControl']:[])]);
  const seen=[...new Set([...source.matchAll(/\bworld\s*\?*\.\s*([A-Za-z_$][\w$]*)/g)].map(match=>match[1]))].sort();
  methods[spec.branch]=seen;
  for(const method of seen)if(!allowed.has(method))errors.push(`DECISION_PORT_ILLEGAL_READ: ${spec.branch} -> ${method}`);
  if(!host.includes(`const ${spec.name}=${spec.factory}(world);`)||
   !host.includes(`${spec.dispatcher}(${spec.name}`)||
   new RegExp(`\\b${spec.dispatcher}\\(world\\b`).test(host))
   errors.push(`DECISION_PORT_HOST_BYPASS: ${spec.branch}`);
 }
 return {errors,methods};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=checkDecisionPorts();
 if(result.errors.length){console.error(result.errors.join('\n'));process.exitCode=1;}
 else console.log('Decision port boundaries OK: settlement + procurement have scoped world views.');
}
