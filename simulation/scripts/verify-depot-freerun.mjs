import assert from 'node:assert/strict';
import {copyFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {depotApproaches, depotEpisodes} from './depot-learning.mjs';
import {chooseFreerunRoute, parseDepotFreerunArgs} from './depot-freerun-analysis.mjs';

const {seed, trainMinutes, testMinutes} = parseDepotFreerunArgs(process.argv.slice(2));
const directory = mkdtempSync(join(tmpdir(), 'alw-depot-freerun-'));
const options = {port:0, seed, layoutRevision:'P07', verificationRun:true,
  autoDevelopment:true, enableGovernance:true, foundingDraw:0};
const tileId = ({x, y}) => `${x},${y}`;

function adviser(mode, after, decisions) {
  return ({world, actorId, depot, routes}) => {
    const {worldVersion, simMinute} = world.frame();
    const approaches = [...depotApproaches(depot), {tile: depot}].map(({tile}) => ({id: tileId(tile), tile}));
    const evidence = mode === 'control' ? [] :
      depotEpisodes(world, approaches, after, worldVersion, {actorId, maxMinutes:120});
    const {index, candidates} = chooseFreerunRoute(routes, evidence, mode);
    decisions.push({minute:simMinute, actorId, approach:tileId(routes[index].tile),
      fastest:tileId(routes[0].tile), evidenceId:candidates[index].evidenceId,
      evidenceCount:evidence.length, candidates});
    return index;
  };
}

function run(app, total) {
  for (let elapsed = 0; elapsed < total; elapsed += 120) app.advance(Math.min(120, total - elapsed));
}

async function measure(file, mode, checkpoint, after) {
  const decisions = [];
  const config = {...options, databaseFile:file, chooseDepotRoute:adviser(mode, after, decisions)};
  let app = createSandboxServer(config);
  try {
    assert.deepEqual(app.world.frame(), checkpoint);
    run(app, testMinutes);
    const frame = app.world.frame();
    const end = app.world.lifeState();
    const history = end.supply.history.filter(e => e.minute > checkpoint.simMinute);
    const historyCount = kind => history.filter(e => e.kind === kind).length;
    await app.stop();
    app = null;
    app = createSandboxServer(config); // Existing world opens with strict journal validation.
    assert.deepEqual(app.world.frame(), frame);
    assert.deepEqual(app.world.lifeState(), end);
    return {decisions, pickups:historyCount('PICKED_UP'), deliveries:historyCount('DELIVERED'),
      releases:historyCount('RELEASED'), delivered:end.supply.delivered, journalEvents:frame.worldVersion, coldReplay:true};
  } finally {
    if (app) await app.stop();
  }
}

try {
  const source = join(directory, 'train.sqlite');
  const training = [];
  // Read the canonical history from the start of this freshly created world.
  const app = createSandboxServer({...options, databaseFile:source, chooseDepotRoute:adviser('train', 0, training)});
  let checkpoint;
  try {
    run(app, trainMinutes);
    checkpoint = app.world.frame();
  } finally {
    await app.stop();
  }
  assert.ok(training.length > 0, 'the ordinary P07 dispatcher must exercise the adviser');
  console.log(JSON.stringify({seed, through:checkpoint.simMinute, training}));
  const controlFile = join(directory, 'control.sqlite');
  const learnedFile = join(directory, 'learned.sqlite');
  copyFileSync(source, controlFile);
  copyFileSync(source, learnedFile);
  const control = await measure(controlFile, 'control', checkpoint, 0);
  const learned = await measure(learnedFile, 'learned', checkpoint, 0);
  assert.ok(control.deliveries > 0 && learned.deliveries > 0, 'both branches must complete ordinary supply deliveries');
  assert.ok(control.decisions.length && learned.decisions.length, 'both branches must exercise actual route decisions');
  const changed = learned.decisions.filter(d => d.approach !== d.fastest).length;
  if (!changed) assert.deepEqual({...control, decisions:undefined}, {...learned, decisions:undefined});
  console.log(JSON.stringify({seed, from:checkpoint.simMinute, through:checkpoint.simMinute + testMinutes,
    control, learned, outcome:changed ? 'LEARNED_CHOICE_OBSERVED' : 'NO_LEARNED_CHOICE_DIFFERENCE'}));
} finally {
  rmSync(directory, {recursive:true, force:true});
}
