import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSeasonWeather, SEASONS, WEATHER_KINDS } from './weather-seasons.mjs';

test('evaluateSeasonWeather is deterministic per seed/minute and cycles through all four seasons', () => {
 const a = evaluateSeasonWeather(480, { seed: 17 });
 const b = evaluateSeasonWeather(480, { seed: 17 });
 assert.deepEqual(a, b);
 assert.equal(a.season, 'SPRING');
 assert.equal(a.dayInSeason, 1);
 assert.ok(WEATHER_KINDS.includes(a.weather));

 const seenSeasons = new Set();
 for (let d = 0; d < 28; d++) {
  seenSeasons.add(evaluateSeasonWeather(d * 1440 + 600, { seed: 17, daysPerSeason: 7 }).season);
 }
 assert.deepEqual([...seenSeasons], [...SEASONS]);
});

test('weather modifiers reward rain catchment and slow crops during cold snaps', () => {
 let foundRain = null, foundCold = null;
 for (let block = 0; block < 200; block++) {
  const w = evaluateSeasonWeather(block * 180 + 21 * 1440, { seed: 41, daysPerSeason: 7 });
  if (w.weather === 'RAIN' && !foundRain) foundRain = w;
  if (w.weather === 'COLD_SNAP' && !foundCold) foundCold = w;
 }
 assert.ok(foundRain && foundRain.waterCatchmentBonus > 0 && foundRain.gardenGrowthFactor > 1);
 assert.ok(foundCold && foundCold.gardenGrowthFactor < 0.7 && foundCold.outdoorRestPenalty > 0);
});
