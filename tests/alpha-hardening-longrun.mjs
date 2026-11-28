/** Explicit isolated accelerated Alpha replay. No production save, API, or wall-clock endurance claim. */
import {mkdtempSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareAlphaSave} from '../simulation/sandbox-web/alpha-home-save.mjs';
import {loadOrCreateWorldCheckpointKey} from '../tools/world-checkpoint-key.mjs';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';
import {ALPHA_HOME_ID,alphaHomeOptions} from '../simulation/sandbox-web/alpha-home-profile.mjs';
import {createObservation} from '../tools/alpha-observation.mjs';
import {summarizeObservation} from '../tools/alpha-observation-report.mjs';
const root=mkdtempSync(join(tmpdir(),'alw-dev25-multiday-'));let app,obs;
try{
 mkdirSync(join(root,'simulation'));copyFileSync(new URL('../simulation/runtime-build-fingerprint.json',import.meta.url),join(root,'simulation/runtime-build-fingerprint.json'));
 const {db:databaseFile}=prepareAlphaSave(root),checkpointKey=loadOrCreateWorldCheckpointKey(databaseFile);const opts={...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID,enableMealLearning:false,port:0,autoTickMs:0,databaseFile,checkpointKey,fastResume:true};
 app=createSandboxServer({...opts,requireNewWorld:true});await app.start();obs=createObservation({root});let f=obs.sample(app);const start=f.minute;
 for(let n=0;n<2880;n+=30){app.advance(30);f=obs.sample(app);if(f.clockError)throw Error(String(f.clockError));if((n+30)%360===0)console.log(JSON.stringify({advanced:n+30,minute:f.minute,version:f.version,rss:process.memoryUsage().rss}));}
 const proof=app.world.verify();const seal=await app.stop();app=null;obs.close();const report=await summarizeObservation(obs.directory);if(seal.checkpoint.seq!==f.version||report.endVersion!==f.version||report.endMinute!==f.minute||report.status!=='CLOSED'||f.minute-start!==2880||proof.ok===false)throw Error('inconsistent');
 app=createSandboxServer(opts);await app.start();const resumed=app.world.frame();if(resumed.worldVersion!==f.version||resumed.simMinute!==f.minute)throw Error('resume mismatch');await app.stop();app=null;
 console.log(JSON.stringify({status:'PASS',minutes:2880,initialMinute:start,finalMinute:f.minute,finalVersion:f.version,checkpoint:seal.checkpoint.seq,reportStatus:report.status,peakRss:report.peakSampledRssBytes,resumed:true}));
}finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}
