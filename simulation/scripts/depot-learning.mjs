import {canStartElective} from '../sandbox-web/resident-task-arbiter.mjs';
import {careClosedFor} from '../sandbox-web/care-view.mjs';
import {previewRoute} from '../sandbox-web/route-preview.mjs';

export const LEARNER = 'jonas';
export const TRIAL_MINUTES = 25;
const sameTile = (a, b) => a?.x === b.x && a?.y === b.y;

export function depotApproaches(depot) {
  return [
    {id: 'west', tile: {x: depot.x - 1, y: depot.y}},
    {id: 'east', tile: {x: depot.x + 1, y: depot.y}},
  ];
}

/** Read only the learner's own completed moves within the experimental window.
 * The public feed provides the sequence of real movement results and their IDs.
 */
export function depotEpisodes(world, approaches, after, through = world.frame().worldVersion,
  {actorId = LEARNER, maxMinutes = TRIAL_MINUTES} = {}) {
  const episodes = [];
  let attempt = null;
  while (after < through) {
    const page = world.events({after, limit: 500});
    for (const event of page.items) {
      if (event.sequence > through) return episodes;
      if (event.personId !== actorId) continue;
      if (event.type === 'LocalMoveRequestedV2') {
        const approach = approaches.find(a => sameTile(a.tile, event.target));
        attempt = approach ? {approachId: approach.id, startedAt: event.at, moveId: event.id, steps: 0} : null;
      } else if (event.type === 'LocalMoveInterruptedV1' || event.type === 'LocalWorldRouteRequestedV2' ||
                 (event.type === 'LocalGoalChosenV2' && event.choice === 'MOVE')) {
        attempt = null;
      } else if (attempt && event.type === 'LocalPositionAdvancedV2') {
        if (event.outcome === 'MOVED' || event.outcome === 'ARRIVED') attempt.steps++;
        if (event.outcome === 'ARRIVED' || event.outcome === 'ABORT_BLOCKED') {
          const elapsed = event.at - attempt.startedAt;
          const arrived = event.outcome === 'ARRIVED';
          const target = approaches.find(a => a.id === attempt.approachId).tile;
          if (elapsed <= maxMinutes && (!arrived || sameTile(event.tile, target))) {
            episodes.push({...attempt, elapsed, arrived, outcomeId: event.id,
              delay: arrived ? elapsed - attempt.steps : maxMinutes});
          }
          attempt = null;
        } else if (event.outcome === 'CANCELLED_TRANSIT') {
          attempt = null;
        }
      }
    }
    after = page.nextCursor;
  }
  return episodes;
}

/** Withholding episodes changes only the decision input. Spatial access and
 * eligibility are checked afresh regardless of past success.
 */
export function chooseDepotApproach(world, layout, episodes, {explore = false} = {}) {
  const snapshot = world.frame();
  const actor = snapshot.residents.find(r => r.id === LEARNER);
  const life = world.lifeState();
  const depot = life?.supply?.depot;
  if (!depot || actor?.contextId !== depot.contextId || actor.activity !== 'WAIT' || !canStartElective(world, actor)) return null;

  const today = Math.floor(snapshot.simMinute / 1440);
  const triedToday = episodes.filter(e => Math.floor(e.startedAt / 1440) === today);
  const curiosity = world.npc(LEARNER).personality().traits.curiosity;
  if (explore && (curiosity < 2 || triedToday.length >= 2)) return null;

  const careClosed = careClosedFor(world.careState(), LEARNER);
  const choices = [];
  for (const approach of depotApproaches(depot)) {
    if (explore && triedToday.some(e => e.approachId === approach.id)) continue;
    const route = previewRoute({snapshot, layout, personId: LEARNER, target: approach.tile, careClosed});
    if (route.status !== 'REACHABLE' || route.steps > TRIAL_MINUTES) continue;
    const recent = episodes.findLast(e => e.approachId === approach.id);
    choices.push({...approach, estimate: route.steps + (recent?.delay ?? 0), evidenceId: recent?.outcomeId ?? null});
  }
  return choices.sort((a, b) => a.estimate - b.estimate || a.id.localeCompare(b.id))[0] ?? null;
}
