import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFoodLiveness} from './food-liveness.mjs';

test('food sampling distinguishes a blocked kitchen, a reachable crop and owned food',()=>{
 const world={careState:()=>null,gardenState:()=>({stored:1,job:{actorId:'lea'}}),
  waterState:()=>null,livelihoodState:()=>null};
 const layout={width:6,height:5,obstacles:[0,1,3,4].map(y=>({x:2,y})),
  doors:[{id:'kitchen',x:2,y:2}],regions:[{contextId:'cafe',x:3,y:0,w:3,h:5}]};
 const snapshot={initialMinute:480,simMinute:540,localDoors:{kitchen:false},residents:[
  {id:'lea',localTile:{x:1,y:2}},
  {id:'nora',localTile:{x:0,y:1}},
  {id:'tim',localTile:{x:1,y:4},localGoal:{x:1,y:3}}
 ]};
 const life={hunger:{lea:86,nora:78,tim:88},fridge:{x:4,y:2,contextId:'cafe',stock:{bread:0,apple:0}},
  residents:{lea:{atMinute:480,inventory:{bread:0,apple:0}},
   nora:{atMinute:510,inventory:{bread:1,apple:0}},tim:{atMinute:480,inventory:{bread:0,apple:0}}}};
 const sample=()=>sampleFoodLiveness(world,layout,snapshot,life);
 const blocked=sample();
 assert.deepEqual(blocked.residents.lea,{hunger:86,access:'KITCHEN_BLOCKED',task:'GARDEN',minutesSinceMeal:null});
 assert.equal(blocked.residents.nora.access,'OWN_FOOD');
 assert.equal(blocked.residents.nora.minutesSinceMeal,30);
 assert.equal(blocked.residents.tim.access,'TRAVELLING_OR_UNPLACED');
 snapshot.localDoors.kitchen=true;
 assert.equal(sample().residents.lea.access,'KITCHEN_REACHABLE');
 world.gardenState=()=>({stored:0,job:null});
 assert.equal(sample().residents.lea.access,'EMPTY_KITCHEN');
});
