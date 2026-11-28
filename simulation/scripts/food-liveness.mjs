import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {chooseFoodApproach} from '../sandbox-web/food-approach.mjs';
import {careClosedFor,careOccupants} from '../sandbox-web/care-view.mjs';

export function sampleFoodLiveness(world,layout,snapshot,life){
 const care=world.careState();
 const occupiedCare=careOccupants(care);
 const fridge=life.fridge;
 const garden=world.gardenState();
 const kitchenHasFood=fridge.stock.bread+fridge.stock.apple+(garden?.stored??0)>0;
 const supplyActor=life.supply?.task?.actorId;
 const waterActor=world.waterState()?.task?.actorId;
 const workActor=world.livelihoodState()?.active?.actorId;
 const residents=Object.fromEntries(snapshot.residents.map(actor=>{
  const {id}=actor;
  const hunger=life.hunger[id];
  const {atMinute,inventory}=life.residents[id];
  const task=occupiedCare[id]?'CARE':id===supplyActor?'FOOD_TRANSPORT':id===waterActor?'WATER':
   id===garden?.job?.actorId?'GARDEN':id===workActor?'WORK':null;
  let access='NOT_URGENT';
  if(hunger>=FOOD_POLICY_THRESHOLD_V1){
   if(!actor.localTile||actor.localGoal||actor.transit)access='TRAVELLING_OR_UNPLACED';
   else if(occupiedCare[id])access='CARE';
   else if(inventory.bread+inventory.apple>0)access='OWN_FOOD';
   else if(!kitchenHasFood)access='EMPTY_KITCHEN';
   else{
    const target=chooseFoodApproach({snapshot,layout,personId:id,fridge,careClosed:careClosedFor(care,id)});
    access=target?'KITCHEN_REACHABLE':'KITCHEN_BLOCKED';
   }
  }
  // The long-run fixture always opens life at its seed minute. Both normal and
  // garden consumption update atMinute, independent of receipt archiving.
  return [id,{hunger,access,task,minutesSinceMeal:atMinute>snapshot.initialMinute?snapshot.simMinute-atMinute:null}];
 }));
 return {simMinute:snapshot.simMinute,hungerThreshold:FOOD_POLICY_THRESHOLD_V1,residents};
}
