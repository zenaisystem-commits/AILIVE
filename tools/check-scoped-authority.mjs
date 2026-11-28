#!/usr/bin/env node
/** Verify that a formerly global dispatcher has no new world-method dependencies.
 * This is a static belt; runtime scoped port + domain validation are the braces.
 */
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
// Independent static check: runtime policy validation remains inside its owning host module.
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((value,i)=>value===b[i]);
const authorizedReads=['frame','governanceState','livelihoodState','constructionState'];
const policyIsValid=p=>p?.schemaVersion===1&&p.ports&&Object.keys(p.ports).length===1&&
 p.ports.governance?.jurisdictionId==='community-governance'&&
 p.ports.governance?.actorScope==='CURRENT_ELECTORATE'&&
 same(p.ports.governance.readMethods,authorizedReads)&&
 same(p.ports.governance.actorReadMethods,['personality'])&&
 same(p.ports.governance.actorCommands,['GOVERNANCE_VOTE'])&&
 same(p.ports.governance.controlCommands,['GOVERNANCE_OPEN_ELECTION','GOVERNANCE_CLOSE_ELECTION'])&&
 p.security?.canonicalValidation==='REQUIRED'&&p.security?.unknownMethods==='DENY'&&
 p.security?.unknownCommands==='DENY'&&p.security?.crossJurisdiction==='DENY'&&
 p.security?.actorSpoofing==='DENY';

export function checkScopedAuthority(root=ROOT){
 const errors=[];
 const policyPath=join(root,'architecture/policies/scoped-authority.json');
 if(!existsSync(policyPath))return {errors:['SCOPE_MANIFEST_MISSING'],methods:[]};
 let rights;
 try {const manifest=JSON.parse(readFileSync(policyPath,'utf8'));if(!policyIsValid(manifest))throw Error('INVALID');rights=manifest.ports.governance;}
 catch {return {errors:['SCOPE_MANIFEST_INVALID'],methods:[]};}
 const owner='simulation/sandbox-web/governance-policy.mjs';
 const target=join(root,owner);
 if(!existsSync(target))return {errors:['SCOPE_LEAF_MISSING'],methods:[]};
 const source=readFileSync(target,'utf8');
 const allowed=new Set([...rights.readMethods,'npc','governanceControl']);
 const methods=[...new Set([...source.matchAll(/\bworld\s*\.\s*([A-Za-z_$][\w$]*)/g)].map(x=>x[1]))].sort();
 for(const method of methods)if(!allowed.has(method))errors.push(`SCOPE_LEAF_RAW_WORLD_ACCESS: ${owner} -> ${method}`);
 const server=join(root,'simulation/sandbox-web/server.mjs');
 if(!existsSync(server))errors.push('SCOPE_HOST_MISSING');
 else{
  const code=readFileSync(server,'utf8');
  if(!/\bconst governancePort\s*=\s*createGovernancePort\(world\)/.test(code)||
    !/\bdispatchGovernance\(governancePort\)/.test(code)||
    /\bdispatchGovernance\(world\)/.test(code))errors.push('SCOPE_HOST_BYPASS');
 }
 return {errors,methods};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const r=checkScopedAuthority();
 if(r.errors.length){console.error(r.errors.join('\n'));process.exitCode=1;}
 else console.log(`Scoped authority OK: governance leaf limited to ${r.methods.join(', ')}; host connection verified.`);
}
