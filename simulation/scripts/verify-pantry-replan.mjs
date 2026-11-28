// Disposable, uninjected alpha reference run. Usage: node simulation/scripts/verify-pantry-replan.mjs /path/to/project /tmp/result.json 631 17
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
const [root,out,minutes='631',seed='17']=process.argv.slice(2);
if(!root||!out||!Number.isSafeInteger(Number(minutes))||Number(minutes)<1||Number(minutes)>10080||!Number.isSafeInteger(Number(seed))||Number(seed)<0)throw Error('INVALID_PANTRY_RUN_ARGUMENTS');
const {createSandboxServer}=await import(pathToFileURL(join(root,'simulation/sandbox-web/server.mjs')));
const {alphaHomeOptions}=await import(pathToFileURL(join(root,'simulation/sandbox-web/alpha-home-profile.mjs')));
const dir=mkdtempSync(join(tmpdir(),'alw-dev5-')); const config={...alphaHomeOptions(),seed:Number(seed),port:0,databaseFile:join(dir,'world.sqlite')};
let app=createSandboxServer(config); const trace=[],seen=new Set();
try{for(let i=0;i<Number(minutes);i++){
 const prior=app.world.lifeState(); app.advance(1); const life=app.world.lifeState(),frame=app.world.frame(),ledger=app.world.cognitionState()?.intentLedger;
 for(const e of ledger?.recent??[]){if(seen.has(e.traceId))continue;seen.add(e.traceId);if(['PANTRY','EAT'].includes(e.kind))trace.push({intent:e,stockBefore:prior.fridge.stock,stockAfter:life.fridge.stock,inventory:life.residents[e.personId].inventory,hunger:life.hunger[e.personId]});}
 if((i+1)%120===0)console.error('progress',i+1);
 }
 const proof=app.world.verify(); const ledger=app.world.cognitionState()?.intentLedger; const life=app.world.lifeState(); const frame=app.world.frame(); await app.stop();app=null;app=createSandboxServer(config);const reopen=app.world.verify();if(JSON.stringify(proof)!==JSON.stringify(reopen))throw Error('proof mismatch');
 writeFileSync(out,JSON.stringify({seed:Number(seed),minutes:Number(minutes),proof,reopen,trace,ledger,pantry:life.fridge.stock,hunger:life.hunger,minute:frame.simMinute},null,2));
}finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
