import assert from 'node:assert/strict';
import {copyFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed, WORLD_ID} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT} from '../sandbox-web/settlement-layout.mjs';
import {primaryNeed} from '../sandbox-web/resident-task-arbiter.mjs';
import {chooseDepotApproach, depotApproaches, depotEpisodes, LEARNER, TRIAL_MINUTES} from './depot-learning.mjs';

const TRAFFIC = 'tim';
const trafficStart = {x: 11, y: 36};
const trainingStart = {x: 13, y: 38};
const resident = (world, id) => world.frame().residents.find(r => r.id === id);
const onTile = (actor, tile) => actor.localTile?.x === tile.x && actor.localTile?.y === tile.y;

function submit(world, actorId, action) {
  const expectedVersion = world.frame().worldVersion;
  return world.npc(actorId).submit({expectedVersion, idempotencyKey: `depot-pilot-${expectedVersion}`,
    action: {...action, actorId}});
}

function tick(world, minutes = 1) {
  const expectedVersion = world.frame().worldVersion;
  world.advance({expectedVersion, minutes, idempotencyKey: `depot-clock-${expectedVersion}`}, {includeSnapshot: false});
}

function place(world, actorId, tile) {
  assert.equal(resident(world, actorId).localGoal, null, `${actorId} is already moving`);
  if (onTile(resident(world, actorId), tile)) return;
  submit(world, actorId, {type: 'MOVE_LOCAL', ...tile});
  for (let elapsed = 0; elapsed < 120 && resident(world, actorId).localGoal; elapsed++) tick(world);
  assert.ok(onTile(resident(world, actorId), tile), `${actorId} did not reach the setup tile`);
}

/** The traffic move is committed after the route decision in every variant.
 * Both figures move by the ordinary scheduler. Tim leaves after a fixed interval.
 */
function attempt(world, plan, approaches, blockedApproach, clearAfter) {
  const after = world.frame().worldVersion;
  const {fridge, supply, residents} = world.lifeState();
  const move = submit(world, LEARNER, {type: 'MOVE_LOCAL', ...plan.tile});
  submit(world, TRAFFIC, {type: 'MOVE_LOCAL', ...blockedApproach.tile});
  let result;
  for (let elapsed = 1; elapsed <= TRIAL_MINUTES; elapsed++) {
    tick(world);
    const need = primaryNeed({...world.careState().needs[LEARNER], hunger: world.lifeState().hunger[LEARNER]});
    if (need && !result && resident(world, LEARNER).localGoal) {
      submit(world, LEARNER, {type: 'INTERRUPT_LOCAL', reason: need.kind === 'FOOD' ? 'FOOD' : 'CARE'});
      assert.fail(`An essential need preempted the experimental move: ${need.kind}`);
    }
    if (elapsed === clearAfter) {
      assert.ok(onTile(resident(world, TRAFFIC), blockedApproach.tile), 'controlled traffic must arrive');
      submit(world, TRAFFIC, {type: 'MOVE_LOCAL', ...trafficStart});
    }
    if (!result && !resident(world, LEARNER).localGoal) {
      result = depotEpisodes(world, approaches, after).find(e => e.moveId === move.eventIds[0]);
      assert.ok(result, 'movement finished without a matched terminal receipt');
    }
    if (result && elapsed >= clearAfter && !resident(world, TRAFFIC).localGoal) {
      const life = world.lifeState();
      assert.deepEqual([life.fridge, life.supply, life.residents], [fridge, supply, residents]);
      return result;
    }
  }
  throw new Error('Depot pilot exceeded its 25-minute trial window');
}

function prepare(file, seed, transferStart, clearAfter) {
  const core = createLivingCore({databaseFile: file});
  try {
    const fixture = makeHouseSeed(seed, 'everyday', 4, 3, 'P07');
    // Hold background wandering constant during the controlled experiment.
    fixture.localSpace.autonomy.intervalMinutes = 1440;
    const world = core.createWorld(fixture);
    world.openLife({idempotencyKey: 'life-open-depot-pilot', expectedVersion: world.frame().worldVersion});
    place(world, LEARNER, world.lifeState().fridge);
    submit(world, LEARNER, {type: 'LIFE_TAKE', food: 'bread', receiptId: 'food-depot-pilot-take'});
    submit(world, LEARNER, {type: 'LIFE_EAT', food: 'bread', receiptId: 'food-depot-pilot-eat'});
    place(world, LEARNER, trainingStart);
    place(world, TRAFFIC, trafficStart);
    world.openCare({idempotencyKey: 'house-care-depot-pilot', expectedVersion: world.frame().worldVersion});
    const approaches = depotApproaches(world.lifeState().supply.depot);
    const east = approaches.find(a => a.id === 'east');
    const after = world.frame().worldVersion;
    const explore = () => chooseDepotApproach(world, HOUSE_LAYOUT, depotEpisodes(world, approaches, after), {explore: true});
    for (let trial = 0; trial < 2; trial++) {
      const plan = explore();
      assert.ok(plan, 'Jonas must choose an eligible untried approach');
      attempt(world, plan, approaches, east, clearAfter);
      place(world, LEARNER, trainingStart);
    }
    assert.equal(explore(), null, 'two trials exhaust the daily allowance');
    tick(world, 60);
    place(world, LEARNER, transferStart);
    return {after, approaches, proof: world.verify()};
  } finally {
    core.close();
  }
}

function transfer(file, {after, approaches, proof}, clearAfter, useExperience) {
  const core = createLivingCore({databaseFile: file});
  try {
    const world = core.world(WORLD_ID, {domainContractVersion: 2});
    assert.deepEqual(world.verify(), proof, 'both variants must begin at the same verified checkpoint');
    const evidence = depotEpisodes(world, approaches, after, proof.version);
    const plan = chooseDepotApproach(world, HOUSE_LAYOUT, useExperience ? evidence : []);
    assert.ok(plan);
    const result = attempt(world, plan, approaches, approaches.find(a => a.id === 'east'), clearAfter);
    return {result, plan, proof: world.verify(), evidence};
  } finally {
    core.close();
  }
}

function verifyReopen(file, {proof, result}, {approaches, after}) {
  const core = createLivingCore({databaseFile: file});
  try {
    const world = core.world(WORLD_ID, {domainContractVersion: 2});
    assert.deepEqual(world.verify(), proof);
    assert.deepEqual(depotEpisodes(world, approaches, after).at(-1), result);
  } finally {
    core.close();
  }
}

function verifyCorrection(file, checkpoint, transferStart, clearAfter) {
  let core = createLivingCore({databaseFile: file});
  try {
    let world = core.world(WORLD_ID, {domainContractVersion: 2});
    const {approaches, after} = checkpoint;
    const choose = () => chooseDepotApproach(world, HOUSE_LAYOUT, depotEpisodes(world, approaches, after));
    place(world, LEARNER, transferStart);
    const previous = choose();
    assert.equal(previous?.id, 'west');
    const obstruction = approaches.find(a => a.id === 'west');
    const result = attempt(world, previous, approaches, obstruction, clearAfter);
    assert.ok(result.delay > 0, 'the formerly reliable approach must create a new adverse experience');
    place(world, LEARNER, transferStart);
    const corrected = choose();
    assert.equal(corrected?.id, 'east', 'new evidence must outweigh prior success on the west route');
    const proof = world.verify();
    core.close();
    core = createLivingCore({databaseFile: file});
    world = core.world(WORLD_ID, {domainContractVersion: 2});
    assert.deepEqual(world.verify(), proof);
    assert.deepEqual(choose(), corrected, 'correction must survive reopening');
    const followup = attempt(world, corrected, approaches, obstruction, clearAfter);
    assert.ok(followup.arrived && (!result.arrived || followup.elapsed < result.elapsed));
    world.verify();
    return {previousApproach: previous.id, obstructionEvidence: result.outcomeId,
      delay: result.delay, correctedApproach: corrected.id, followupMinutes: followup.elapsed};
  } finally {
    core.close();
  }
}

function pairedScenario(seed, transferStart, clearAfter) {
  const dir = mkdtempSync(join(tmpdir(), 'alw-depot-learning-'));
  try {
    const source = join(dir, 'training.sqlite');
    const checkpoint = prepare(source, seed, transferStart, clearAfter);
    const controlFile = join(dir, 'control.sqlite');
    const learnedFile = join(dir, 'learned.sqlite');
    copyFileSync(source, controlFile);
    copyFileSync(source, learnedFile);
    const control = transfer(controlFile, checkpoint, clearAfter + 1, false);
    const learned = transfer(learnedFile, checkpoint, clearAfter + 1, true);
    assert.deepEqual(control.evidence, learned.evidence);
    assert.equal(control.plan.evidenceId, null);
    assert.equal(learned.plan.evidenceId, learned.evidence.find(e => e.approachId === learned.plan.id)?.outcomeId);
    verifyReopen(controlFile, control, checkpoint);
    verifyReopen(learnedFile, learned, checkpoint);
    const metric = ({plan, result}) => ({approach: plan.id, arrived: result.arrived, minutes: result.elapsed,
      delay: result.delay, steps: result.steps, evidenceId: plan.evidenceId});
    const correction = seed === 17 ? verifyCorrection(learnedFile, checkpoint, transferStart, clearAfter + 5) : undefined;
    return {seed, transferStart, control: metric(control), learned: metric(learned), correction};
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}

const scenarios = [
  [17, {x: 12, y: 38}, 7],
  [41, {x: 14, y: 38}, 8],
  [73, {x: 13, y: 39}, 9],
];
let improved = 0;
for (const scenario of scenarios) {
  const result = pairedScenario(...scenario);
  console.log(JSON.stringify(result));
  if (result.learned.arrived && (!result.control.arrived || result.learned.minutes < result.control.minutes)) improved++;
}
assert.ok(improved >= 2, `Only ${improved} of 3 paired trials improved`);
console.log(`PASS: ${improved}/3 paired P07 transfers improved; evidence and state verified after reopening.`);
