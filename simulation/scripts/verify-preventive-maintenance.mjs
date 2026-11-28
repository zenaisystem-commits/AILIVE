import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareBasketResearchSave} from '../sandbox-web/alpha-home-save.mjs';
const root=mkdtempSync(join(tmpdir(),'alw-c4-ab-'));
try {
 const arms=[];
 for(const mode of ['INCOME','MAINTENANCE']){
  const {db}=prepareBasketResearchSave(root,17,mode);
  const open=()=>createSandboxServer({databaseFile:db,port:0,seed:17,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
  let app=open();try{const samples=[];for(let i=0;i<=15;i++){if(i)app.advance(1);if(i%5===0)samples.push(app.world.verify());}
  const last=app.world.verify(),condition=app.world.propertyState().maintenance.infrastructure.equipment.condition.computer;await app.stop();app=null;app=open();assert.deepEqual(app.world.verify(),last);arms.push({mode,samples,condition,coldReopen:true});}finally{await app?.stop();}
 }
 assert.deepEqual(arms[0].samples,arms[1].samples);
 console.log(JSON.stringify({status:'PASS_INVARIANTS',seed:17,minutes:15,scope:'healthy equipment smoke; no prevention benefit asserted',arms},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
