/**
 * DEV82: Player Accompaniment Mode (Spielerbegleitung).
 * Scoped strictly to ONE selected resident, derives choices exclusively from
 * listActorOpportunities (the same canonical domain offers available to Mind),
 * queues via the standard IntentQueue (`accompany-*` traceId), and never
 * grants world-admin bypass or access to other residents' private memories.
 */
import { createHash } from 'node:crypto';
import { listActorOpportunities, readySocialDialogue } from './cognition-bridge.mjs';

const sha256 = text => createHash('sha256').update(String(text)).digest('hex');

const safeTrace = () => `accompany-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const GARDEN_PHASE_LABELS = Object.freeze({
 PLANT: 'Aussaat',
 TEND: 'Pflege',
 HARVEST: 'Ernte',
 DELIVER: 'Erntetransport',
 SAVE_SEED: 'Saatgut sichern'
});

function formatChoiceLabel(c, namesById) {
 switch (c.kind) {
  case 'EAT': return `Eigenes ${c.food === 'bread' ? 'Brot' : 'Obst'} essen`;
  case 'PANTRY': return `In der Küche ${c.food === 'bread' ? 'Brot' : 'Obst'} essen`;
  case 'GARDEN': return `Garten: ${GARDEN_PHASE_LABELS[c.phase] ?? 'Arbeit'}`;
  case 'WORK': return 'Erwerbsarbeit (Schreibtisch)';
  case 'COOK': return 'Kochen in der Gemeinschaftsküche';
  case 'MAINTAIN': return 'Wartungsarbeit an Ausstattung';
  case 'STUDY': {
   const targetName = typeof c.description === 'string' ? c.description.split(' freiwillig')[0]?.trim() : '';
   return targetName ? `Untersuchen: ${targetName}` : 'Gegenstand untersuchen';
  }
  case 'REST': return c.leisureEligible ? 'Tageserholung (Zimmer)' : 'Ins Zimmer ausruhen';
  case 'SOCIAL': return `Gespräch: ${namesById.get(c.partnerId) ?? c.partnerId}`;
  case 'ROAM': {
   const first = c.explorationTargets?.[0];
   return first ? `Erkunden (${first.x}/${first.y})` : 'Umgebung erkunden';
  }
  default: return c.description ?? c.kind;
 }
}

export function getAccompanimentOptions({ world, layout, personId } = {}) {
 if (!world || !layout || typeof personId !== 'string') throw Object.assign(new Error('INVALID_ACCOMPANY_QUERY'), { code: 'INVALID_ACCOMPANY_QUERY', status: 400 });
 const frame = world.frame();
 const actor = frame.residents.find(r => r.id === personId);
 if (!actor) throw Object.assign(new Error('UNKNOWN_NPC'), { code: 'UNKNOWN_NPC', status: 404 });
 const namesById = new Map(frame.residents.map(r => [r.id, r.name]));

 const opp = listActorOpportunities(world, layout, personId, {
  includeExplorationTargets: true,
  includeDiscoveryPractice: true,
  includeStudy: true,
  curiosityV2: true,
  coordinateActivities: true,
  includeLeisure: true,
  includeInterests: true
 });

 // Only actor-level resident opportunities can be queued via IntentQueue.register.
 const choices = (opp.choices ?? [])
  .filter(c => c && c.sourceId === 'resident')
  .map(c => ({
   ...c,
   label: c.label ?? formatChoiceLabel(c, namesById),
   reason: c.description ?? c.reason ?? ''
  }));

 const dialogue = readySocialDialogue(world);
 const socialTurn = dialogue && dialogue.speakerId === personId ? {
  sessionTraceId: dialogue.sessionTraceId,
  speakerId: dialogue.speakerId,
  listenerId: dialogue.listenerId,
  messages: dialogue.messages,
  maxTurns: dialogue.maxTurns
 } : null;

 return {
  schemaVersion: 1,
  authority: 'ACTOR_BOUND_ACCOMPANIMENT',
  personId,
  name: actor.name,
  worldVersion: opp.worldVersion,
  simMinute: opp.simMinute,
  pendingIntent: world.cognitionState()?.intentLedger?.pending?.[personId] ?? null,
  choices,
  socialTurn
 };
}

export function submitAccompanimentAction({
 world,
 layout,
 intents,
 personId,
 choiceId,
 target = null,
 expectedVersion,
 observationOnly = false
} = {}) {
 if (observationOnly) throw Object.assign(new Error('OBSERVATION_READ_ONLY'), { code: 'OBSERVATION_READ_ONLY', status: 403 });
 const currentVersion = world.frame().worldVersion;
 if (!Number.isSafeInteger(expectedVersion) || expectedVersion !== currentVersion) {
  throw Object.assign(new Error('STALE_VERSION'), { code: 'STALE_VERSION', status: 409 });
 }
 if (typeof choiceId !== 'string' || !choiceId) {
  throw Object.assign(new Error('INVALID_ACCOMPANY_CHOICE'), { code: 'INVALID_ACCOMPANY_CHOICE', status: 400 });
 }

 const opts = getAccompanimentOptions({ world, layout, personId });
 const chosen = opts.choices.find(c => c.id === choiceId);
 if (!chosen) {
  throw Object.assign(new Error('ACCOMPANIMENT_CHOICE_UNAVAILABLE'), { code: 'ACCOMPANIMENT_CHOICE_UNAVAILABLE', status: 409 });
 }

 let resolvedTarget = null;
 if (chosen.kind === 'ROAM') {
  const candidateTargets = Array.isArray(chosen.explorationTargets) ? chosen.explorationTargets : [];
  if (target && Number.isSafeInteger(target.x) && Number.isSafeInteger(target.y)) {
   resolvedTarget = candidateTargets.find(t => t.x === target.x && t.y === target.y)
    ? { x: target.x, y: target.y }
    : (candidateTargets[0] ? { x: candidateTargets[0].x, y: candidateTargets[0].y } : null);
  } else if (candidateTargets[0]) {
   resolvedTarget = { x: candidateTargets[0].x, y: candidateTargets[0].y };
  }
  if (!resolvedTarget) {
   throw Object.assign(new Error('ACCOMPANIMENT_TARGET_REQUIRED'), { code: 'ACCOMPANIMENT_TARGET_REQUIRED', status: 409 });
  }
 } else if (chosen.kind === 'STUDY') {
  const studyTarget = chosen.studyTarget ?? chosen.target;
  if (!studyTarget || !Number.isSafeInteger(studyTarget.x) || !Number.isSafeInteger(studyTarget.y)) {
   throw Object.assign(new Error('ACCOMPANIMENT_TARGET_REQUIRED'), { code: 'ACCOMPANIMENT_TARGET_REQUIRED', status: 409 });
  }
  resolvedTarget = { x: studyTarget.x, y: studyTarget.y };
 }

 const studyObjectId = chosen.studyObjectId ?? chosen.objectId;
 const intent = {
  traceId: safeTrace(),
  personId,
  kind: chosen.kind,
  stage: 'REGISTERED',
  target: resolvedTarget,
  partnerId: chosen.kind === 'SOCIAL' ? (chosen.partnerId ?? null) : null,
  food: ['PANTRY', 'EAT'].includes(chosen.kind) ? (chosen.food ?? null) : null,
  reason: `Spielerbegleitung: ${(chosen.label ?? chosen.kind).slice(0, 72)}`,
  evidenceVersion: currentVersion,
  ...(chosen.kind === 'STUDY' && studyObjectId ? { studyObjectId } : {})
 };

 const result = intents.register(world, layout, intent);
 if (!result.accepted) {
  throw Object.assign(new Error(result.reason ?? 'ACCOMPANIMENT_REJECTED'), { code: result.reason ?? 'ACCOMPANIMENT_REJECTED', status: 409 });
 }
 return {
  ok: true,
  personId,
  choiceId,
  intent,
  registration: result,
  worldVersion: world.frame().worldVersion
 };
}

export function submitAccompanimentSpeech({
 world,
 intents,
 personId,
 sessionTraceId,
 text,
 expectedVersion,
 idempotencyKey,
 observationOnly = false
} = {}) {
 if (observationOnly) throw Object.assign(new Error('OBSERVATION_READ_ONLY'), { code: 'OBSERVATION_READ_ONLY', status: 403 });
 const currentVersion = world.frame().worldVersion;
 if (!Number.isSafeInteger(expectedVersion) || expectedVersion !== currentVersion) {
  throw Object.assign(new Error('STALE_VERSION'), { code: 'STALE_VERSION', status: 409 });
 }
 const cleanText = typeof text === 'string' ? text.trim() : '';
 if (cleanText.length < 2 || cleanText.length > 220) {
  throw Object.assign(new Error('INVALID_SPEECH_TEXT'), { code: 'INVALID_SPEECH_TEXT', status: 400 });
 }
 const dialogue = readySocialDialogue(world);
 if (!dialogue || dialogue.speakerId !== personId || (sessionTraceId && dialogue.sessionTraceId !== sessionTraceId)) {
  throw Object.assign(new Error('ACCOMPANIMENT_DIALOGUE_NOT_READY'), { code: 'ACCOMPANIMENT_DIALOGUE_NOT_READY', status: 409 });
 }

 if (!world.cognitionState()) {
  world.cognitionControl({ idempotencyKey: `cognition-control-open-acc-${currentVersion}`, expectedVersion: currentVersion, action: { type: 'COGNITION_OPEN' } });
 }
 const ver = world.frame().worldVersion;
 const turn = {
  sessionTraceId: dialogue.sessionTraceId,
  traceId: safeTrace(),
  speakerId: personId,
  listenerId: dialogue.listenerId,
  text: cleanText,
  provider: 'accompaniment',
  model: 'player-accompaniment-v1',
  promptHash: sha256(`acc:${personId}:${dialogue.sessionTraceId}`),
  responseHash: sha256(cleanText),
  inputTokens: 0,
  outputTokens: 0
 };
 const key = typeof idempotencyKey === 'string' && /^cognition-control-[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)
  ? idempotencyKey
  : `cognition-control-speak-${turn.traceId}`;
 const receipt = world.cognitionControl({ expectedVersion: ver, idempotencyKey: key, action: { type: 'COGNITION_SPEAK', turn } });
 const total = (world.cognitionState()?.utterances ?? []).filter(t => t.sessionTraceId === dialogue.sessionTraceId).length;
 if (total >= (world.cognitionState()?.maxDialogueTurns ?? 2)) {
  const pending = Object.values(world.cognitionState()?.intentLedger?.pending ?? {}).find(t => t.traceId === dialogue.sessionTraceId && t.kind === 'SOCIAL');
  if (pending) intents.confirmDialogue(pending);
 }
 return { ok: true, receipt: { duplicate: receipt.duplicate === true }, turns: total, turn, worldVersion: world.frame().worldVersion };
}
