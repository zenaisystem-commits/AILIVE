/** Configuration and route evidence for the opt-in depot comparison. */
export function parseDepotFreerunArgs(args) {
  let seed = 17, trainMinutes = 960, testMinutes = 480, hasSeed = false;
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--train-minutes' || arg === '--test-minutes') {
      if (seen.has(arg) || i + 1 >= args.length || !/^\d+$/.test(args[i + 1])) throw Error(`Invalid ${arg}`);
      seen.add(arg);
      const value = Number(args[++i]);
      if (!Number.isSafeInteger(value) || value < 1 || value > 10080) throw Error(`Invalid ${arg}`);
      if (arg === '--train-minutes') trainMinutes = value;
      else testMinutes = value;
    } else {
      if (hasSeed || !/^\d+$/.test(arg)) throw Error('Invalid seed or argument');
      seed = Number(arg);
      if (!Number.isSafeInteger(seed) || seed > 1_000_000) throw Error('Invalid seed');
      hasSeed = true;
    }
  }
  return {seed, trainMinutes, testMinutes};
}

const tileId = ({x, y}) => `${x},${y}`;

/** Keep every route's own evidence visible, including evidence against an
 * alternative that causes the selected route to win. The caller supplies only
 * episodes belonging to the current carrier. */
export function chooseFreerunRoute(routes, evidence, mode) {
  const candidates = routes.map(({tile, steps}) => {
    const recent = evidence.findLast(e => e.approachId === tileId(tile));
    return {approach:tileId(tile), steps, estimatedSteps:steps + Math.min(recent?.delay ?? 0, 25),
      evidenceId:recent?.outcomeId ?? null, delay:recent?.delay ?? null};
  });
  let index = candidates.findIndex(c => c.estimatedSteps === Math.min(...candidates.map(c => c.estimatedSteps)));
  if (mode === 'train') {
    const untried = candidates.findIndex(c => c.steps <= routes[0].steps + 2 && c.evidenceId === null);
    if (untried >= 0) index = untried;
  }
  return {index, candidates};
}
