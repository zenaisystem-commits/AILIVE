import {gardenJobs,gardenPlotJob,gardenFreeSeeds} from '../dist/core/domain-garden.js';
/**
 * Shared production and job capability contract (V1, read-only).
 * No parallel work queue, stock ledger, wage account or permission system.
 * Garden and livelihood keep their historical event schemas and WorldStore
 * authority. This adapter exists for reusable tests and future city providers.
 *
 * IMPORTANT: this is a trusted host/QA projection, not an NPC endpoint:
 * jobs and receipts can reveal personal work information.
 */
import {GARDEN_GROWTH_MINUTES,GARDEN_TEND_DELAY_MINUTES,GARDEN_YIELD,
 GARDEN_WORK_MINUTES,gardenPlotPhase,GARDEN_CROPS,gardenCrop,gardenCropId} from '../dist/core/domain-garden.js';
import {COMMISSION_MINUTES,COMMISSION_PAY_CENTS} from '../dist/core/domain-livelihood.js';
import {blueprintById,buildingWorkstations,buildingProductionStations} from '../dist/core/construction-catalog.js';
import {ASSEMBLY_RECIPES} from '../dist/core/workshop-recipes.js';
import {constructionProjects} from '../dist/core/domain-construction.js';

export const WORK_CONTRACT_VERSION=1;
const identifier=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/.test(v);
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const positive=v=>Number.isSafeInteger(v)&&v>0;
const error=(code,message='invalid contract')=>{throw new Error(`${code}: ${message}`);};
const resourceMap=(v,check)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&
 Object.entries(v).every(([key,value])=>identifier(key)&&check(value));
const validResources=v=>resourceMap(v,positive);
const stockBalances=v=>resourceMap(v,natural);
const byId=(a,b)=>a.id.localeCompare(b.id,'en');

/** A recipe describes one verifiable stage, not permission to execute it. */
export function verifyWorkRecipe(recipe){
 if(!identifier(recipe?.id)||!identifier(recipe.source)||
    !['PRODUCTION','SERVICE','TRANSFER','STATE_CHANGE'].includes(recipe.kind)||
    !identifier(recipe.stage)||!natural(recipe.workMinutes)||!natural(recipe.waitMinutes)||
    !validResources(recipe.inputs)||!validResources(recipe.outputs)||
    recipe.workMinutes===0&&recipe.waitMinutes===0&&
      recipe.kind!=='TRANSFER'&&recipe.kind!=='STATE_CHANGE')
  error('WORK_RECIPE','invalid stage requirements');
 if(recipe.kind==='TRANSFER'){
  if(JSON.stringify(Object.entries(recipe.inputs).sort())!==JSON.stringify(Object.entries(recipe.outputs).sort()))
   error('WORK_RECIPE','a transfer cannot create or destroy material');
 }
 return {id:recipe.id,source:recipe.source,stage:recipe.stage,
  inputTypes:Object.keys(recipe.inputs).length,outputTypes:Object.keys(recipe.outputs).length};
}

/** Generates all declared recipe checks; future workshop recipes use same tests. */
export function verifyWorkRecipes(recipes){
 if(!Array.isArray(recipes)||!recipes.length)error('WORK_CATALOG','empty catalogue');
 const seen=new Set();
 for(const recipe of recipes){
  verifyWorkRecipe(recipe);
  if(seen.has(recipe.id))error('WORK_CATALOG','duplicate recipe '+recipe.id);
  seen.add(recipe.id);
 }
 return {contractVersion:1,recipeCount:seen.size};
}

/** Source-provided stock balances and journal receipts are required for a
 * verified effect. The function NEVER calls a domain command or changes stock.
 * An offer, plan or accepted assignment alone cannot satisfy this contract.
 * Historical backfills and multi-event corrections need a dedicated domain
 * verifier, not this single-receipt delta check.
 */
export function verifyWorkReceipt({recipe,before,after,receipt}={}){
 verifyWorkRecipe(recipe);
 if(!before||!after||!receipt||!natural(before.worldVersion)||!natural(after.worldVersion)||
    after.worldVersion<=before.worldVersion||!natural(before.simMinute)||
    !natural(after.simMinute)||after.simMinute<before.simMinute||
    !stockBalances(before.stocks)||!stockBalances(after.stocks)||
    !Array.isArray(before.receipts)||!Array.isArray(after.receipts)||
    !identifier(receipt.id)||receipt.recipeId!==recipe.id||!identifier(receipt.actorId)||
    receipt.worldVersion!==after.worldVersion||
    !natural(receipt.minute)||receipt.minute<before.simMinute||receipt.minute>after.simMinute||
    !natural(receipt.confirmedWorkMinutes)||receipt.confirmedWorkMinutes<recipe.workMinutes||
    !natural(receipt.startedAt)||receipt.startedAt>receipt.minute||
    receipt.minute-receipt.startedAt<recipe.waitMinutes+recipe.workMinutes||
    before.receipts.some(r=>r.id===receipt.id)||
    after.receipts.filter(r=>r.id===receipt.id).length!==1||
    !after.receipts.some(r=>r.id===receipt.id&&r.recipeId===receipt.recipeId&&
      r.actorId===receipt.actorId&&r.worldVersion===receipt.worldVersion))
  error('WORK_RECEIPT','missing or invalid canonical receipt');
 // The caller supplies a COMPLETE isolated stock subledger for this stage.
 // Every change must be explained by the recipe, including unrelated goods.
 const keys=new Set([...Object.keys(before.stocks),...Object.keys(after.stocks),
  ...Object.keys(recipe.inputs),...Object.keys(recipe.outputs)]);
 for(const key of keys){
  const initial=Object.hasOwn(before.stocks,key)?before.stocks[key]:0;
  const final=Object.hasOwn(after.stocks,key)?after.stocks[key]:0;
  const expected=(recipe.outputs[key]??0)-(recipe.inputs[key]??0);
  if(!natural(initial)||!natural(final)||initial+expected!==final)
   error('WORK_ACCOUNTING',`${key}: ${initial} -> ${final} (expected ${expected})`);
 }
 return {verified:true,recipeId:recipe.id,receiptId:receipt.id,
  worldVersion:receipt.worldVersion};
}

/** The REAL rules are imported from their original domain modules to avoid
 * divergent 'configuration' thresholds in a second simulation engine. */
export function builtInWorkRecipes({varieties=false}={}){
 const base=(id,source,kind,stage,workMinutes,waitMinutes,inputs={},outputs={})=>
  ({id,source,kind,stage,workMinutes,waitMinutes,inputs,outputs});
 const recipes=[
  base('garden:plant','garden','STATE_CHANGE','PLANT',GARDEN_WORK_MINUTES.PLANT,0,{seeds:1}),
  base('garden:tend','garden','STATE_CHANGE','TEND',GARDEN_WORK_MINUTES.TEND,GARDEN_TEND_DELAY_MINUTES),
  base('garden:harvest','garden','PRODUCTION','HARVEST',GARDEN_WORK_MINUTES.HARVEST,GARDEN_GROWTH_MINUTES,{}, {vegetables:GARDEN_YIELD}),
  base('garden:deliver','garden','TRANSFER','DELIVER',0,0,{vegetables:GARDEN_YIELD},{vegetables:GARDEN_YIELD}),
  base('livelihood:commission','livelihood','SERVICE','COMMISSION',COMMISSION_MINUTES,0,{}, {'euro-cent':COMMISSION_PAY_CENTS})
 ];
 if(varieties)for(const [id,c] of Object.entries(GARDEN_CROPS))recipes.push(
  base(`garden:${id}:plant`,'garden','STATE_CHANGE','PLANT',c.work.PLANT,0,{seeds:1}),
  base(`garden:${id}:tend`,'garden','STATE_CHANGE','TEND',c.work.TEND,c.tendDelay),
  base(`garden:${id}:harvest`,'garden','PRODUCTION','HARVEST',c.work.HARVEST,c.growth,{}, {vegetables:c.yield}),
  base(`garden:${id}:deliver`,'garden','TRANSFER','DELIVER',0,0,{vegetables:c.yield},{vegetables:c.yield}));
 verifyWorkRecipes(recipes);
 return recipes;
}

/** Adapter over EXISTING canonical garden and livelihood read models. No
 * duplication of their inventory, job or payment records. Unknown buildings
 * are deliberately not fabricated as active workstations. */
export function projectWorkCapabilities(world,{includeHousePractice=false}={}){
 const frame=world.frame(),garden=world.gardenState?.(),livelihood=world.livelihoodState?.(),
  construction=world.constructionState?.();
 const sites=[],offers=[],orders=[],receipts=[];
 if(garden){
  for(const p of garden.plots){
   const siteId=`garden:${p.id}`;
   sites.push({id:siteId,source:'garden',kind:'PRODUCTION_SITE',contextId:p.contextId,x:p.x,y:p.y});
   const ready=gardenPlotPhase(p,frame.simMinute,gardenFreeSeeds(garden));
   const reservation=garden.advanced?gardenPlotJob(garden,p.id):garden.job;
   offers.push({id:`offer:${siteId}`,source:'garden',siteId,stage:ready,
    status:ready===null?'WAITING':reservation?'RESERVED':'POTENTIAL',
    recipeId:ready?`garden:${gardenCropId(p)&&!(p.cropCycle==='adaptive'&&ready==='PLANT'&&reservation?.plotId!==p.id)?gardenCropId(p)+':':''}${ready.toLowerCase()}`:null});
  }
  for(const j of gardenJobs(garden)){
   orders.push({id:`garden:${j.plotId}`,source:'garden',siteId:`garden:${j.plotId}`,
    actorId:j.actorId,phase:j.phase,startedAt:j.assignedAt,
    creditedMinutes:j.workedMinutes,requiredMinutes:j.phase==='DELIVER'?0:gardenCrop(garden.plots.find(p=>p.id===j.plotId)).work[j.phase],
    status:j.actorId===null?'AWAITING_CARRIER':'ACTIVE',
    carriedQuantity:j.carried});
  }
  for(const r of garden.records){
   if(!['PLANTED','TENDED','PICKED','STORED'].includes(r.type))continue;
   receipts.push({id:`garden:${r.id}`,source:'garden',actorId:r.actorId,
    siteId:`garden:${r.plotId}`,phase:r.type,minute:r.minute,quantity:r.quantity});
  }
 }
 if(livelihood){
  // No fixed workstation coordinate invented: domain-livelihood resolves the
  // shared/built workstation against the saved layout and verifies attendance.
  offers.push({id:'offer:livelihood:commission',source:'livelihood',siteId:null,
   stage:'COMMISSION',status:livelihood.availableOffers>0?'POTENTIAL':'EXHAUSTED',
   recipeId:'livelihood:commission',quantity:livelihood.availableOffers});
  const j=livelihood.active;
  if(j)orders.push({id:`livelihood:${j.id}`,source:'livelihood',siteId:null,
   actorId:j.actorId,phase:'COMMISSION',startedAt:j.acceptedAt,
   creditedMinutes:j.creditedMinutes,requiredMinutes:livelihood.requiredMinutes,
   status:'ACTIVE',carriedQuantity:0});
  for(const r of livelihood.completed)receipts.push({id:`livelihood:${r.id}`,
   source:'livelihood',actorId:r.actorId,siteId:null,phase:'COMPLETED',
   minute:r.completedAt,quantity:r.payCents,unit:'EUR_CENT'});
 }
 const recipes=builtInWorkRecipes({varieties:garden?.plots.some(p=>p.cropCycle)});
 // Built production sites use the same read-only contract as garden and wages.
 // Work orders and receipts are held by the existing canonical property ledger.
 const property=world.propertyState?.();
 for(const recipe of ASSEMBLY_RECIPES){
  recipes.push({id:recipe.id,source:'workshop',kind:'PRODUCTION',stage:'ASSEMBLE',
   workMinutes:recipe.workMinutes,waitMinutes:0,inputs:{...recipe.inputs},
   outputs:{[recipe.output.kind]:recipe.output.quantity}});
 }
 if(construction||frame.housePracticeStation){
  const house=frame.housePracticeStation;
  const houseUsed=house&&[...Object.values(property?.workshop?.jobs??{}),...(property?.workshop?.receipts??[])].some(j=>j.structureId===house.structureId);
  const stations=[...buildingProductionStations(Object.values(construction?.structures??{})),...(house&&(includeHousePractice||houseUsed)?[house]:[])];
  for(const station of stations){
   const siteId=`workshop:${station.structureId}`;
   sites.push({id:siteId,source:'workshop',kind:'PRODUCTION_SITE',
    contextId:station.contextId,x:station.x,y:station.y,...(station===house?{practiceOnly:true}: {})});
   const job=Object.values(property?.workshop?.jobs??{}).find(j=>j.structureId===station.structureId);
   for(const recipeId of station.recipeIds){
    const recipe=ASSEMBLY_RECIPES.find(r=>r.id===recipeId);
    if(!recipe)error('WORK_RECIPE','registered production recipe missing');
    const stocked=Object.entries(recipe.inputs).every(([kind,n])=>
     Object.values(property?.items??{}).filter(item=>(station===house?item.location.kind==='CARRIED'&&item.quantity===n:item.location.kind==='STORAGE'&&item.location.id===station.storageId)&&item.kind===kind&&item.access==='COMMUNITY').reduce((total,item)=>total+item.quantity,0)>=n);
    offers.push({id:`offer:${siteId}:${recipe.id}`,source:'workshop',siteId,
     stage:'ASSEMBLE',status:job?'RESERVED':stocked?'POTENTIAL':'WAITING',recipeId:recipe.id});
   }
   if(job)orders.push({id:`workshop:${job.id}`,source:'workshop',siteId,actorId:job.actorId,
    phase:'ASSEMBLE',startedAt:job.startedAt,creditedMinutes:job.workedMinutes,
    requiredMinutes:job.requiredMinutes??ASSEMBLY_RECIPES.find(r=>r.id===job.recipeId)?.workMinutes??0,
    status:'ACTIVE',carriedQuantity:0,...(job.purpose?{purpose:job.purpose,studyEventId:job.studyEventId}:{})});
  }
 }
 for(const receipt of property?.workshop?.receipts??[]){
  const siteId=`workshop:${receipt.structureId}`;
  if(!sites.some(s=>s.id===siteId))error('WORK_SITE','workshop receipt without built station');
  receipts.push({id:`workshop:${receipt.id}`,source:'workshop',actorId:receipt.actorId,
   siteId,phase:'COMPLETED',minute:receipt.minute,quantity:1,recipeId:receipt.recipeId,outputItemId:receipt.outputId,...(receipt.purpose?{purpose:receipt.purpose,studyEventId:receipt.studyEventId}:{}),...(receipt.practiceVersion===2?{practiceVersion:2,requiredMinutes:receipt.requiredMinutes,workedMinutes:receipt.workedMinutes}:{})});
 }
 if(construction){
  // Existing constructed buildings may expose paid workstations via the
  // blueprint service catalog, without special-casing building names.
  for(const station of buildingWorkstations(Object.values(construction.structures??{}))){
   const siteId=`livelihood:${station.structureId}`;
   sites.push({id:siteId,source:'livelihood',kind:'WORKSTATION',
    contextId:station.contextId,x:station.x,y:station.y});
   offers.push({id:`offer:${siteId}`,source:'livelihood',siteId,stage:'COMMISSION',
    status:'POTENTIAL',recipeId:'livelihood:commission',dailyOffers:station.dailyOffers});
  }
  const recipeIds=new Set(recipes.map(r=>r.id));
  for(const p of constructionProjects(construction)){
   const blueprint=blueprintById(p.blueprintId);
   if(!blueprint)error('WORK_BLUEPRINT','unknown canonical blueprint '+p.blueprintId);
   const recipeId=`construction:${blueprint.id}`;
   if(!recipeIds.has(recipeId)){
    recipes.push({id:recipeId,source:'construction',kind:'STATE_CHANGE',stage:'BUILD',
     workMinutes:blueprint.workMinutes,waitMinutes:0,inputs:{...blueprint.materials},outputs:{}});
    recipeIds.add(recipeId);
   }
   const siteId=`construction:${p.id}`;
   const tile=p.site?.workTile;
   if(!tile)error('WORK_SITE','construction work point missing');
   sites.push({id:siteId,source:'construction',kind:'WORKSTATION',
    contextId:p.site.areaId??'park',x:tile.x,y:tile.y});
   if(['MATERIALS_READY','ASSIGNED','WORKING','PAUSED'].includes(p.status)){
    offers.push({id:`offer:${siteId}`,source:'construction',siteId,
     stage:'BUILD',status:p.workerId?'RESERVED':'POTENTIAL',recipeId});
    orders.push({id:siteId,source:'construction',siteId,actorId:p.workerId,phase:'BUILD',
     startedAt:p.startedAt??p.deliveredAt??p.orderedAt??frame.simMinute,
     creditedMinutes:p.workMinutes,requiredMinutes:blueprint.workMinutes,
     status:p.status==='PAUSED'?'PAUSED':p.workerId?'ACTIVE':'READY_FOR_WORK',carriedQuantity:0});
   }
   if(p.status==='COMPLETED'&&p.completedAt!==null){
    if(!identifier(p.workerId))error('WORK_EVIDENCE','construction completion has no worker');
    receipts.push({id:`construction:${p.id}`,source:'construction',actorId:p.workerId,
     siteId,phase:'COMPLETED',minute:p.completedAt,quantity:1});
   }
  }
 }
 const view={contractVersion:1,worldVersion:frame.worldVersion,simMinute:frame.simMinute,
  recipes,sites:sites.sort(byId),offers:offers.sort(byId),
  orders:orders.sort(byId),receipts:receipts.sort(byId),
  historicalEvidence:'CURRENT_DOMAIN_READ_MODELS_ONLY'};
 verifyWorkProjection(view);
 return view;
}

export function verifyWorkProjection(view){
 if(view?.contractVersion!==1||!natural(view.worldVersion)||!natural(view.simMinute)||
    !Array.isArray(view.recipes)||!Array.isArray(view.sites)||
    !Array.isArray(view.offers)||!Array.isArray(view.orders)||!Array.isArray(view.receipts))
  error('WORK_PROJECTION','invalid view shape');
 verifyWorkRecipes(view.recipes);
 const ids=new Set(),sites=new Set(),recipes=new Set(view.recipes.map(r=>r.id));
 for(const s of view.sites){
  if(!identifier(s.id)||ids.has(s.id)||!identifier(s.source)||
    !['PRODUCTION_SITE','WORKSTATION'].includes(s.kind)||!identifier(s.contextId)||
    !natural(s.x)||!natural(s.y))error('WORK_SITE','invalid site');
  ids.add(s.id);sites.add(s.id);
 }
 ids.clear();
 for(const o of view.offers){
  if(!identifier(o.id)||ids.has(o.id)||!identifier(o.source)||
     (o.siteId!==null&&!sites.has(o.siteId))||
     !['WAITING','RESERVED','POTENTIAL','EXHAUSTED'].includes(o.status)||
     (o.recipeId!==null&&!recipes.has(o.recipeId)))error('WORK_OFFER','invalid offer');
  ids.add(o.id);
 }
 ids.clear();
 for(const o of view.orders){
  if(!identifier(o.id)||ids.has(o.id)||!identifier(o.source)||
     (o.siteId!==null&&!sites.has(o.siteId))||
     !(o.actorId===null||identifier(o.actorId))||
     !identifier(o.phase)||!natural(o.startedAt)||o.startedAt>view.simMinute||
     !natural(o.requiredMinutes)||!natural(o.creditedMinutes)||
     o.creditedMinutes>o.requiredMinutes||!natural(o.carriedQuantity)||
     !['ACTIVE','AWAITING_CARRIER','READY_FOR_WORK','PAUSED'].includes(o.status)||
     (['AWAITING_CARRIER','READY_FOR_WORK','PAUSED'].includes(o.status)&&o.actorId!==null))
   error('WORK_ORDER','invalid work order');
  ids.add(o.id);
 }
 ids.clear();
 for(const r of view.receipts){
  if(!identifier(r.id)||ids.has(r.id)||!identifier(r.source)||
     !identifier(r.actorId)||!identifier(r.phase)||
     (r.siteId!==null&&!sites.has(r.siteId))||
     !natural(r.minute)||r.minute>view.simMinute||!natural(r.quantity)||
     (r.source==='workshop'&&(!identifier(r.recipeId)||!identifier(r.outputItemId)||
      !view.recipes.some(recipe=>recipe.id===r.recipeId&&recipe.source==='workshop'))))
    error('WORK_EVIDENCE','invalid work receipt');
  ids.add(r.id);
 }
 return {siteCount:sites.size,offerCount:view.offers.length,
  activeCount:view.orders.length,receiptCount:view.receipts.length};
}

/** Common action preparation port. An offered command is only a proposal:
 * the original WorldStore NPC capability revalidates needs, ownership, route,
 * authorization, versions and task conflicts before journaling it.
 */
export function prepareWorkAction(world,{source,actorId,operation,siteId,recipeId,jobId,purpose,practiceVersion}={}){
 const frame=world.frame();
 if(!identifier(actorId)||!frame.residents.some(r=>r.id===actorId)||!identifier(source))
  error('WORK_REQUEST','unknown resident or source');
 let action;
 if(source==='garden'&&operation==='ASSIGN'){
  const garden=world.gardenState?.();
  const plot=siteId?.startsWith('garden:')?
   garden?.plots.find(p=>`garden:${p.id}`===siteId):null;
  const reservation=plot&&(garden.advanced?gardenPlotJob(garden,plot.id):garden.job);
  if(!plot||reservation&&!(reservation.phase==='DELIVER'&&reservation.actorId===null&&reservation.plotId===plot.id)||
    !reservation&&!gardenPlotPhase(plot,frame.simMinute,gardenFreeSeeds(garden)))
   error('WORK_REQUEST','garden work unavailable');
  action={type:'GARDEN_ASSIGN',actorId,plotId:plot.id};
 }else if(source==='livelihood'&&operation==='ACCEPT'){
  const job=world.livelihoodState?.();
  if(siteId!==undefined&&siteId!==null||!job||job.active||job.availableOffers<1)
   error('WORK_REQUEST','commission unavailable');
  if(world.founderAuthorityState?.()){
   if(!job.authorization||job.authorization.expiresAt<=frame.simMinute)error('WORK_REQUEST','founder authorization unavailable');
   action={type:'LIVELIHOOD_CLAIM',actorId,authorizationId:job.authorization.id};
  }else action={type:'LIVELIHOOD_ACCEPT',actorId};
 }else if(source==='construction'&&operation==='VOLUNTEER'){
  const p=world.constructionState?.()?.project;
  if(!p||!['MATERIALS_READY','PAUSED'].includes(p.status)||p.workerId!==null||
     siteId!==`construction:${p.id}`)error('WORK_REQUEST','construction unavailable');
  action={type:'CONSTRUCTION_VOLUNTEER',actorId,projectId:p.id};
 }else if(source==='workshop'){
  const live=world.propertyState?.()?.workshop;
  if(operation==='START'){
   if((practiceVersion!==undefined&&(practiceVersion!==2||purpose!=='PRACTICE'))||(purpose!==undefined&&purpose!=='PRACTICE')||!identifier(siteId)||!siteId.startsWith('workshop:')||!identifier(recipeId)||
      !identifier(jobId))error('WORK_REQUEST','workshop start requires a site and recipe');
   if(siteId==='workshop:house-workbench'&&(purpose!=='PRACTICE'||practiceVersion!==2))error('WORK_REQUEST','house bench is practice only');
   const offer=projectWorkCapabilities(world,{includeHousePractice:purpose==='PRACTICE'&&practiceVersion===2}).offers.find(o=>o.siteId===siteId&&
      o.recipeId===recipeId&&o.source==='workshop');
   if(!offer||offer.status!=='POTENTIAL')error('WORK_REQUEST','workshop is busy or without materials');
   action={type:'WORKSHOP_START',actorId,structureId:siteId.slice('workshop:'.length),
    recipeId:recipeId,jobId:jobId,...(purpose?{purpose}:{}),...(practiceVersion===2?{practiceVersion}:{})};
  }else if(['WORK_MINUTE','COMPLETE','CANCEL'].includes(operation)){
   const job=live?.jobs[jobId];
   if(!identifier(jobId)||!job||job.actorId!==actorId||
     siteId!==`workshop:${job.structureId}`)error('WORK_REQUEST','unknown actor-owned workshop job');
   action={type:operation==='WORK_MINUTE'?'WORKSHOP_WORK_MINUTE':operation==='COMPLETE'?'WORKSHOP_COMPLETE':'WORKSHOP_CANCEL',
    actorId,jobId};
  }else error('WORK_REQUEST','unknown workshop operation');
 }else error('WORK_REQUEST','unknown operation or unavailable source');
 return {contractVersion:1,source,expectedVersion:frame.worldVersion,
  authority:'WORLDSTORE_REVALIDATION_REQUIRED',action};
}

/** Only existing, canonical domain receipt read models can confirm completion.
 * Archived garden details may be unavailable; NEVER infer them from balances.
 */
export function verifyWorkOutcome(world,{source,receiptId,actorId,phase}={}){
 if(!identifier(source)||!identifier(receiptId)||!identifier(actorId)||!identifier(phase))
  error('WORK_EVIDENCE','receipt query must be specific');
 const view=projectWorkCapabilities(world);
 const found=view.receipts.find(r=>r.source===source&&r.id===receiptId&&
  r.actorId===actorId&&r.phase===phase);
 return found?{status:'CONFIRMED',worldVersion:view.worldVersion,receipt:found}:
  {status:'NOT_IN_ACTIVE_HISTORY',worldVersion:view.worldVersion,receipt:null};
}
