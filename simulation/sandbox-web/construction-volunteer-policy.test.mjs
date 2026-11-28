import test from 'node:test';
import assert from 'node:assert/strict';
import {rankConstructionVolunteers} from './settlement-decisions.mjs';
const make=(id,steps)=>({kind:'CONSTRUCTION_VOLUNTEER',personId:id,projectId:'project-city',steps});
const traits={lea:{initiative:8,persistence:3},sarah:{initiative:4,persistence:2},tim:{initiative:3,persistence:7}};
const profile=id=>({traits:traits[id]});

test('distant but reachable city building remains a voluntary opportunity',()=>{
 const candidates=rankConstructionVolunteers([make('lea',105)],profile);
 assert.equal(candidates.length,1);
 assert.equal(candidates[0].option.personId,'lea');
 assert.ok(candidates[0].willingness>=5);
 assert.ok(candidates[0].willingness<11,'distance still carries a cost');
});

test('no route is not treated as zero-distance permission; low willingness still declines',()=>{
 assert.deepEqual(rankConstructionVolunteers([
  make('lea',null),make('tim',-1),make('lea',1.5),make('sarah',90)
 ],profile),[]);
});

test('skill, distance and identity produce stable ordering without overriding authorization',()=>{
 const choices=[make('tim',120),make('lea',120)];
 const withoutExperience=rankConstructionVolunteers(choices,profile);
 assert.deepEqual(withoutExperience.map(x=>x.option.personId),['lea','tim']);
 const experienced=rankConstructionVolunteers(choices,profile,[{personId:'tim',minutes:180}]);
 assert.deepEqual(experienced.map(x=>x.option.personId),['tim','lea']);
 assert.deepEqual(rankConstructionVolunteers([...choices].reverse(),profile,[{personId:'tim',minutes:180}]),experienced);
});
