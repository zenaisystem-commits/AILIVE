#!/usr/bin/env node
/** Read-only comparison with AP06.5b. No success threshold or world authority. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {summarizePurpose} from './compare-purpose-audit.mjs';
export function compareStableAutonomy(before,after){
 assert.equal(before.mode,'open-purpose');assert.equal(after.mode,'open-stable');
 assert.equal(before.seed,after.seed);assert.equal(before.minutes,after.minutes);
 assert.deepEqual(before.initial,after.initial);
 const {autonomyVersion:old=1,...base}=before.configuration;
 const {autonomyVersion:next,...pilot}=after.configuration;
 assert.equal(old,1);assert.equal(next,2);assert.deepEqual(base,pilot);
 assert.equal(before.movementAudit.schemaVersion,2);assert.equal(after.movementAudit.schemaVersion,2);
 const a=summarizePurpose(before),b=summarizePurpose(after);
 const metrics=r=>({restRequests:r.movementAudit.counts.AUTONOMY_REST?.requests??0,restSteps:r.movementAudit.counts.AUTONOMY_REST?.steps??0,
  socialApproachStudyAborts:r.movementAudit.abortLinks.filter(x=>x.route?.source==='PERCEPTION_APPROACH').length,
  maxSampledHunger:Math.max(...r.samples.flatMap(s=>Object.values(s.actors).map(x=>x.hunger))),finalPantry:r.final.pantry});
 return {status:'COMPARED',seed:after.seed,minutes:after.minutes,base:{...a,...metrics(before)},pilot:{...b,...metrics(after)},travelDelta:b.totals.TRAVEL-a.totals.TRAVEL,
  limitations:'Historical verified AP06.5b reference, matched initial snapshot and options except version. Minute-boundary activity is a proxy; hunger sampled hourly, not continuous; repeated rest routes are not proven waste. A lack of production is a valid free-world outcome.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [a,b]=process.argv.slice(2);if(!a||!b)throw Error('Usage: compare-stable-autonomy.mjs BEFORE AFTER');console.log(JSON.stringify(compareStableAutonomy(JSON.parse(readFileSync(a)),JSON.parse(readFileSync(b))),null,2));}
