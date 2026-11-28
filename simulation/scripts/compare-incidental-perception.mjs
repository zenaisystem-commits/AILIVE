#!/usr/bin/env node
/** Comparison of verified disposable worlds. Bounded recall is not an event count. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {summarizePurpose} from './compare-purpose-audit.mjs';
const marker='discovery:incidental:v1';
export function summarizeDiscovery(report){
 const rows=Object.entries(report.memories).flatMap(([personId,memories])=>memories.filter(m=>m.entities?.includes(marker)).map(m=>({personId,at:m.at,sourceEventId:m.sourceEventId,objects:m.entities.filter(e=>e.startsWith('landmark:')).map(e=>e.slice(9))})));
 const unique=new Set(rows.map(r=>`${r.personId}/${r.sourceEventId}`));assert.equal(unique.size,rows.length);
 const actorObjects={};for(const r of rows){assert.ok(r.objects.length);const objects=actorObjects[r.personId]??=[];for(const o of r.objects)if(!objects.includes(o))objects.push(o);objects.sort();}
 return {retainedIncidentalEpisodes:rows.length,actorsWithIncidental:Object.keys(actorObjects).length,actorObjects,rows};
}
export function compareIncidentalPerception(before,after){
 assert.equal(before.mode,'open-stable');assert.equal(after.mode,'open-aware');
 assert.equal(before.seed,after.seed);assert.equal(before.minutes,after.minutes);assert.deepEqual(before.initial,after.initial);
 const {autonomyVersion:old,...base}=before.configuration,{autonomyVersion:next,...pilot}=after.configuration;
 assert.equal(old,2);assert.equal(next,3);assert.deepEqual(base,pilot);
 assert.equal(before.movementAudit.schemaVersion,after.movementAudit.schemaVersion);
 const a=summarizePurpose(before),b=summarizePurpose(after),discovery=summarizeDiscovery(after);
 assert.equal(summarizeDiscovery(before).retainedIncidentalEpisodes,0);
 return {status:'COMPARED',seed:after.seed,minutes:after.minutes,base:a,pilot:b,discovery,travelDelta:b.totals.TRAVEL-a.totals.TRAVEL,limitations:'Retained private recall only; incidental discoveries may also occur during ROAM paths. A separate no-goal-pilot integration test proves ordinary movement. A prior compatible discovery is not an exact causal attribution of a specific STUDY choice. No inference of subjective interest or verified conversation minutes.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [a,b]=process.argv.slice(2);if(!a||!b)throw Error('Usage: compare-incidental-perception.mjs BEFORE AFTER');console.log(JSON.stringify(compareIncidentalPerception(JSON.parse(readFileSync(a)),JSON.parse(readFileSync(b))),null,2));}
