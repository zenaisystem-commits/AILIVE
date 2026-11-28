/** Verification only, using existing canonical outage fixture and normal Host. */
import assert from 'node:assert/strict';
import {runOutageArm} from './verify-autonomous-outage.mjs';
import {previewComputerWear} from '../sandbox-web/maintenance-foresight.mjs';
export function summarizeMaintenanceTrace(rows){
 const gates=rows.filter(r=>r.phase==='GATE'),routes=rows.filter(r=>r.phase==='ROUTES');
 const counts={},reasons={};let noEligible=0,eligible=0;
 for(const g of gates){counts[g.gate]=(counts[g.gate]??0)+1;if(g.gate!=='OPEN')continue;
  if(g.actors.some(a=>a.reason===null))eligible++;else noEligible++;
  for(const a of g.actors){const k=a.reason??'ELIGIBLE';reasons[k]=(reasons[k]??0)+1;}
 }
 return {passes:gates.length,gates:counts,openWithoutEligible:noEligible,openWithEligible:eligible,firstReasons:reasons,computerRoutePasses:routes.length,routeCandidateCount:routes.reduce((n,r)=>n+r.candidates.length,0),unreachableCandidateCount:routes.reduce((n,r)=>n+r.eligibleIds.length-r.candidates.length,0)};
}
if(process.argv[1]?.endsWith('/verify-maintenance-foresight.mjs')){
 const minutes=Number(process.argv[2]??60),rows=[];
 const arm=await runOutageArm(17,minutes,true,row=>rows.push(row));
 assert.equal(rows.filter(r=>r.phase==='GATE').length,minutes);
 console.log(JSON.stringify({status:'PASS_INVARIANTS',seed:17,minutes,fixture:'Controlled wear, then normal Host. Same preparation confound as c2.',trace:summarizeMaintenanceTrace(rows),scenarios:[120,60,25,24,0].map(n=>previewComputerWear(n)),arm,rows},null,2));
}
