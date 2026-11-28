import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {listConstructionChoices} from './construction-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {WORKSHOP_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';

const TOKEN='p15-canonical-workshop-integration-123456';
/** Actual P07: supplier consent -> paid construction -> physical logistics ->
 * real six-minute fabrication -> strict SQLite replay. No teleports or direct
 * workshop/property commands in this test: only its free pilot worker acts. */
test('an opted-in resident physically supplies a built workshop, crafts a product, and survives cold reopen',
 {timeout:900000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'alw-p15-workshop-'));
  const databaseFile=join(root,'world.sqlite');
  let app=null,port,sequence=0;
  const send=async(path,fields)=>{
   const prefix=path.includes('/traders/propose')?'trade-propose':
    path.includes('/traders/vote')?'trade-vote':
    path.includes('/construction/propose')?'construction-propose':
    path.includes('/construction/vote')?'construction-vote':'construction-volunteer';
   const body={...fields,expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:`${prefix}-p15-${++sequence}-unique`};
   const response=await fetch(`http://127.0.0.1:${port}${path}`,{
    method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,
     'Content-Type':'application/json',Connection:'close'},body:JSON.stringify(body)});
   const result=await response.json();
   assert.equal(response.status,200,`${path}: ${JSON.stringify(result)}`);
   return result;
  };
  const vote=async(section,proposalId)=>{
   for(const actor of app.world.frame().residents)
    await send(`/api/settlement/${section}/vote`,{actorId:actor.id,proposalId,vote:'YES'});
  };
  try{
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,seed:17,
    layoutRevision:'P07',workshopPilotPersonIds:['mia']});port=await app.start();
   let supplierProposalId=null;
   for(let attempt=1;attempt<=5&&!supplierProposalId;attempt++){
    const proposal=await send('/api/settlement/traders/propose',
     {actorId:'lea',category:'building',attempt});
    await vote('traders',proposal.proposalId);
    const version=app.world.frame().worldVersion;
    app.world.npc('lea').submit({expectedVersion:version,
     idempotencyKey:`p15-workshop-supplier-${attempt}-unique`,
     action:{type:'COMMUNITY_SEARCH_SUPPLIER',actorId:'lea',proposalId:proposal.proposalId}});
    app.advance(45);
    if(app.world.communityConsentState().supplierResponses[proposal.proposalId]?.outcome==='QUOTED')
     supplierProposalId=proposal.proposalId;
   }
   assert.ok(supplierProposalId,'no supplier was fabricated by the workshop pilot');
   const construction=await send('/api/settlement/construction/propose',
    {actorId:'lea',supplierProposalId,blueprintId:WORKSHOP_BLUEPRINT_ID,parcelId:'osthof'});
   await vote('construction',construction.proposalId);
   app.advance(2);
   let project=app.world.constructionState().project;
   app.advance(project.deliverAt-app.world.frame().simMinute);
   const layout=houseLayout('P07').HOUSE_LAYOUT;
   for(let i=0;i<1680;i++){
    project=app.world.constructionState().project;
    if(project.status==='COMPLETED')break;
    if(['MATERIALS_READY','PAUSED'].includes(project.status)){
     const option=listConstructionChoices(app.world,layout)
      .filter(c=>c.kind==='CONSTRUCTION_VOLUNTEER')
      .sort((a,b)=>a.steps-b.steps)[0];
     if(option)await send('/api/settlement/construction/volunteer',
      {actorId:option.personId,projectId:project.id});
    }
    app.advance(1);
   }
   assert.equal(app.world.constructionState().project.status,'COMPLETED',
    'real building must exist before a production opportunity');
   let receipt=null;
   for(let i=0;i<700;i++){
    receipt=app.world.propertyState().workshop?.receipts?.[0]??null;
    if(receipt)break;
    app.advance(1);
   }
   assert.ok(receipt,'physical supply and full workshop order must finish');
   assert.equal(receipt.actorId,'mia');
   assert.equal(receipt.workedMinutes,6);
   assert.equal(receipt.recipeId,'assembly:candle-set');
   const property=app.world.propertyState(),output=property.items[receipt.outputId];
   assert.equal(output.kind,'candle-set');assert.equal(output.quantity,1);
   assert.equal(output.location.id,app.world.constructionState().structures[receipt.structureId].storage.id);
   const taken=property.history.filter(x=>x.kind==='TAKE'&&x.id.startsWith('prop-craft-supply-'));
   const stored=property.history.filter(x=>x.kind==='STORE'&&x.id.startsWith('prop-craft-store-'));
   assert.equal(taken.length,1);assert.equal(taken[0].quantity,2);
   assert.equal(stored.length,1);assert.equal(stored[0].itemId,taken[0].resultItemId);
   assert.ok(taken[0].before.quantity>=taken[0].quantity,
    'canonical pickup must prove enough physical source stock at the time');
   assert.ok(property.items.candles.quantity>=0,
    'normal day-to-day property use may change source stock independently');
   const before=app.world.verify();
   await app.stop();app=null;
   app=createSandboxServer({port:0,databaseFile,token:TOKEN,
    layoutRevision:'P07',workshopPilotPersonIds:['mia']});port=await app.start();
   assert.deepEqual(app.world.verify(),before,'cold replay must reproduce the identical journal');
   assert.deepEqual(app.world.propertyState(),property);
   app.advance(12);
   assert.equal(app.world.propertyState().workshop.receipts.length,1,'restart cannot duplicate output');
  }finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}
 });
