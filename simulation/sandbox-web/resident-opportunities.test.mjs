import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResidentOpportunities} from './resident-opportunities.mjs';

const context={personId:'lea',worldVersion:42,simMinute:500};

test('catalogue isolates one resident across independent providers',()=>{
 const sources=[
  {id:'basic',choices:[{id:'REST:lea',personId:'lea',kind:'REST',description:'Go home'},
    {id:'SECRET:mia',personId:'mia',kind:'SOCIAL',description:'private-not-shared'}]},
  {id:'construction',choices:[{id:'CONSTRUCTION_PROPOSE:lea',personId:'lea',
    kind:'CONSTRUCTION_PROPOSE',blueprintId:'house'}]},
 ];
 const original=structuredClone(sources);
 const result=projectResidentOpportunities({...context,sources});
 assert.deepEqual(result.choices.map(x=>x.id),['CONSTRUCTION_PROPOSE:lea','REST:lea']);
 assert.deepEqual(result.choices.map(x=>x.actionCategory),['SPECIALIST','SUPPLY']);
 assert.deepEqual(result.sourceCounts,{basic:1,construction:1});
 assert.equal(result.choices.every(x=>x.worldVersion===42),true);
 assert.equal(JSON.stringify(result).includes('private-not-shared'),false);
 assert.deepEqual(sources,original,'projection must not modify provider data');
});

test('open intention is visible only for its own actor and does not invent an action',()=>{
 const sources=[{id:'basic',choices:[]}];
 const own=projectResidentOpportunities({...context,sources,
  reservation:{personId:'lea',stage:'ACTIVE',kind:'ROAM'}});
 assert.deepEqual(own.pendingIntent,{kind:'ROAM',stage:'ACTIVE'});
 assert.deepEqual(own.choices,[]);
 const other=projectResidentOpportunities({...context,sources,
  reservation:{personId:'mia',stage:'ACTIVE',kind:'WORK'}});
 assert.equal(other.pendingIntent,null);
});

test('duplicate identifiers and malformed sources fail closed',()=>{
 const option={personId:'lea',id:'WORK:lea',kind:'WORK'};
 assert.throws(()=>projectResidentOpportunities({...context,sources:[
  {id:'work',choices:[option]},{id:'garden',choices:[option]}]}),/DUPLICATE_OPPORTUNITY_ID/);
 assert.throws(()=>projectResidentOpportunities({...context,sources:[
  {id:'work',choices:[]},{id:'work',choices:[]}]}),/INVALID_OPPORTUNITY_SOURCE/);
 assert.throws(()=>projectResidentOpportunities({...context,worldVersion:-1,sources:[]}),/INVALID_OPPORTUNITY_CONTEXT/);
});

test('unknown kinds are explainable but not treated as domain authorization',()=>{
 const result=projectResidentOpportunities({...context,sources:[{id:'future',choices:[
  {id:'UNIMPLEMENTED:lea',personId:'lea',kind:'UNIMPLEMENTED'}]}]});
 assert.equal(result.choices[0].actionCategory,'OTHER');
 assert.equal(result.choices[0].sourceId,'future');
 assert.ok(!('authorized' in result.choices[0]));
});

test('domain-specific category stays untouched when action classification is added',()=>{
 const choice={id:'TRADE_PROPOSE:lea:furniture:1',personId:'lea',
  kind:'TRADE_PROPOSE',category:'furniture',attempt:1};
 const view=projectResidentOpportunities({...context,sources:[{id:'trade',choices:[choice]}]});
 assert.equal(view.choices[0].category,'furniture');
 assert.equal(view.choices[0].actionCategory,'COMMUNITY');
});

test('study is a learning opportunity, not a grant of authorization',()=>{
 const result=projectResidentOpportunities({...context,sources:[{id:'resident',choices:[{id:'STUDY:lea',personId:'lea',kind:'STUDY'}]}]});
 assert.equal(result.choices[0].actionCategory,'LEARNING');
 assert.ok(!('authorized' in result.choices[0]));
});
