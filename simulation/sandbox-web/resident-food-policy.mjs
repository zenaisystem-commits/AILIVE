import {gardenJobs} from '../dist/core/domain-garden.js';
import {chooseGardenRecipe,unreservedProduce,GARDEN_COOK_TIMES} from '../dist/core/domain-garden.js';
import {decideFoodIntent,FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {careBusy,careClosedFor} from './care-view.mjs';
import {findFoodApproach} from './food-approach.mjs';
import {primaryNeed} from './resident-task-arbiter.mjs';
import {taskInterruption} from './task-interruption.mjs';
import {paidWorkInterruption} from './livelihood-policy.mjs';
import {evaluateMealStrategy} from './meal-strategy-learning.mjs';

const UNAVAILABLE=new Set(['LIFE_PERSON_UNAVAILABLE','LIFE_NOT_AT_FRIDGE','LOCAL_SPACE_INVALID',
 'LOCAL_BUSY','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY','LIFE_FOOD_EMPTY','LIFE_NOT_OWNED','LIFE_INVENTORY_FULL',
 'GARDEN_MEAL_UNAVAILABLE','GARDEN_COOK_UNAVAILABLE','GARDEN_COOK_DUPLICATE_MINUTE']);

export function observeMeals(world){
 const life=world.lifeState();
 if(!life)return null;
 const care=world.careState(),garden=world.gardenState();
 const paidWorker=world.livelihoodState()?.active?.actorId;
 const free=garden?unreservedProduce(garden):{};
 const equipment=world.propertyState?.()?.maintenance?.infrastructure?.equipment;
 return {life,care,paidWorker,equipment,cooking:garden?.cooking,storedProduce:free.stored??0,produce:free.produce,gardenRecords:garden?.records??[],cottage:world.cottageState?.(),
  occupied:new Set([equipment?.job?.actorId,life.supply?.task?.actorId,world.waterState()?.task?.actorId,...gardenJobs(garden).map(j=>j.actorId),paidWorker])};
}

export function projectResidentMeal(world,layout,actor,meals,{compareKitchen=false,preferOwned=false,experienceLearning=false}={}){
 const {life,care,paidWorker,storedProduce,cottage,occupied,produce,gardenRecords=[]}=meals;
 if(meals.cooking?.session?.actorId===actor.id)return null;
 if(!actor.localTile||actor.localGoal||actor.transit||careBusy(care,actor.id))return null;
 if(occupied.has(actor.id)){
  const interruption=paidWorker===actor.id?paidWorkInterruption(world,layout,actor):taskInterruption(world,actor.id);
  if(interruption!=='FOOD')return null;
 }
 const inventory=life.residents[actor.id]?.inventory;
 if(!inventory)return null;
 const hunger=life.hunger[actor.id]??0;
 const {bladder,hygiene}=care?.needs?.[actor.id]??{};
 const ownCottage=cottage?.residentId===actor.id?cottage:null;
 const hasProduce=!ownCottage&&storedProduce>0;
 const canEatProduce=hasProduce&&hunger>=65&&!primaryNeed({bladder,hygiene});
 const fridge=ownCottage?.fridge??life.fridge;
 const atFridge=actor.contextId===fridge.contextId&&
  Math.max(Math.abs(actor.localTile.x-fridge.x),Math.abs(actor.localTile.y-fridge.y))<=1;
 if(typeof experienceLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 let intent=decideFoodIntent({actorId:actor.id,hunger,contextId:actor.contextId,
  tile:actor.localTile,goal:actor.localGoal,inTransit:!!actor.transit,inventory,fridge});
 let strategy=null;
 // An owned meal or the real shared pantry is a valid alternative action;
 // the existing core still authorizes each TAKE/EAT and consumes real stock.
 if(experienceLearning&&['LIFE_EAT','LIFE_TAKE'].includes(intent?.type)){
  const available=Object.keys(intent.type==='LIFE_EAT'?inventory:fridge.stock)
   .filter(food=>(intent.type==='LIFE_EAT'?inventory:fridge.stock)[food]>0);
  strategy=evaluateMealStrategy({personId:actor.id,simMinute:world.frame().simMinute,
   hunger,history:life.history??[],available,baseline:intent.food});
  if(strategy)intent={...intent,food:strategy.food};
 }
 if(canEatProduce&&atFridge&&!(preferOwned&&intent?.type==='LIFE_EAT'))
  {const recipeId=occupied.has(actor.id)||meals.cooking?.session?undefined:chooseGardenRecipe({produce,stored:storedProduce,records:gardenRecords},hunger,actor.id,id=>!meals.equipment||meals.equipment.job?.equipment!=='stove'&&meals.equipment.condition.stove>=GARDEN_COOK_TIMES[id][1]);
   return {kind:'KITCHEN',steps:0,action:recipeId?{type:meals.cooking?'GARDEN_COOK_START':'GARDEN_COOK_EAT',recipeId}:{type:'GARDEN_EAT'}};}
 if(intent?.type==='LIFE_EAT'||intent?.type==='LIFE_TAKE')
  return {kind:intent.type==='LIFE_EAT'?'OWN_STOCK':'KITCHEN',steps:0,
   ...(strategy?{strategyEvidence:strategy}:{}),action:{type:intent.type,food:intent.food}};
 if(preferOwned&&inventory.bread+inventory.apple>0)return {kind:'OWN_STOCK',steps:0,action:null};

 const ready=intent?.type==='MOVE_LOCAL'||canEatProduce&&hunger>=FOOD_POLICY_THRESHOLD_V1;
 const stocked=fridge.stock.bread+fridge.stock.apple>0||hasProduce;
 if(!ready&&!(compareKitchen&&stocked))return null;
 const approach=findFoodApproach({snapshot:world.frame(),layout,personId:actor.id,fridge,
  careClosed:careClosedFor(care,actor.id)});
 if(!approach)return null;
 return {kind:'KITCHEN',steps:approach.steps,
  action:ready?{type:'MOVE_LOCAL',...approach.target}:null};
}

export function submitMealAction(world,actorId,action,receiptVersion){
 const {worldVersion,simMinute}=world.frame();
 const receipt=action.type==='LIFE_TAKE'||action.type==='LIFE_EAT'?
  {receiptId:`food-auto-${actorId}-${simMinute}-${receiptVersion??worldVersion}`}:{};
 try{
  return world.npc(actorId).submit({expectedVersion:worldVersion,
   idempotencyKey:`life-auto-${actorId}-${simMinute}-${worldVersion}`,action:{actorId,...action,...receipt}});
 }catch(error){
  if(!UNAVAILABLE.has(error?.code))throw error;
  return null;
 }
}

/** Choose at most one food action per resident. The WorldStore checks route,
 * arrival, ownership and consumption through the existing NPC commands. */
export function dispatchResidentFood(world,layout,{experienceLearning=false}={}){
 if(typeof experienceLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 const meals=observeMeals(world);
 if(!meals)return;
 const snapshot=world.frame();
 for(const actor of snapshot.residents){
  const action=projectResidentMeal(world,layout,actor,meals,{experienceLearning})?.action;
  if(!action||!submitMealAction(world,actor.id,action,snapshot.worldVersion))continue;
  // Earlier residents can empty a shared stock before the next decision.
  if(['GARDEN_EAT','GARDEN_COOK_EAT','GARDEN_COOK_START'].includes(action.type)){const garden=world.gardenState();const free=unreservedProduce(garden);meals.storedProduce=free.stored;meals.produce=free.produce;meals.cooking=garden.cooking;meals.gardenRecords=garden.records;}
  if(action.type==='LIFE_TAKE')meals.life=world.lifeState();
 }
}

// Both Alpha food dispatch modes continue existing cooking once per tick.
export function dispatchCookingProgress(world){
 const u=world.gardenState()?.cooking?.session;
 if(!u||u.lastAt===world.frame().simMinute)return null;
 return submitMealAction(world,u.actorId,{type:'GARDEN_COOK_STEP'});
}
