/**
 * Unified, cycle-free facade bundling the DEV74/DEV75 expansion modules:
 * multi-factor candidate scoring, Stock-Flow-Consistent economy & specialist
 * substitution, three-tier institutions, deterministic seasons/weather, and
 * signed 32x32 chunk coordinates + City Studio BOM compilation.
 * Strictly read-only / pure functions; never mutates world state directly.
 */
export { DEFAULT_CANDIDATE_WEIGHTS, scoreResidentCandidates, formatDecisionTrace } from './candidate-scorer.mjs';
export { auditStockFlowLedger, computeDynamicMarketPrice, evaluateSpecialistCoverage } from './economy-sfc.mjs';
export { INSTITUTION_TIERS, evaluateInstitutionalValidity, checkInstitutionalSlotConflict } from './institutions-policy.mjs';
export { SEASONS, WEATHER_KINDS, evaluateSeasonWeather } from './weather-seasons.mjs';
export { CHUNK_SIZE, tileToChunk, chunkKey, chunkBounds, chunksForRect, legacyBoundsToChunks, compileCityDesignToBuildPlan } from './chunk-world-bridge.mjs';
export { buildChunkPortalGraph, findChunkMacroRoute, estimateOffscreenTravelMinutes } from './chunk-pathfinder.mjs';

import { evaluateSeasonWeather } from './weather-seasons.mjs';
import { auditStockFlowLedger, computeDynamicMarketPrice, evaluateSpecialistCoverage } from './economy-sfc.mjs';
import { CHUNK_SIZE, legacyBoundsToChunks } from './chunk-world-bridge.mjs';
import { evaluateInstitutionalValidity } from './institutions-policy.mjs';
import { projectHouseholds } from './household-registry.mjs';
import { generateSeedExternalContacts } from './external-contact-generator.mjs';
export { projectHouseholds, generateSeedExternalContacts };

/** Produces a pure diagnostic snapshot across weather, SFC ledger and active institutions. */
export function evaluateExpansionDiagnostics({
 simMinute = 0,
 seed = 17,
 ledger = null,
 institutions = [],
 founderOriginIds = [],
 activeMandateHolderIds = []
} = {}) {
 const weather = evaluateSeasonWeather(simMinute, { seed });
 const sfc = ledger ? auditStockFlowLedger(ledger) : null;
 const institutionStates = (Array.isArray(institutions) ? institutions : []).map(inst => ({
  id: inst?.id ?? null,
  tier: inst?.tier ?? null,
  ...evaluateInstitutionalValidity(inst, { simMinute, founderOriginIds, activeMandateHolderIds })
 }));
 return {
  schemaVersion: 1,
  simMinute,
  weather,
  sfc,
  activeInstitutions: institutionStates.filter(i => i.valid).length,
  institutionStates
 };
}


/**
 * Pure, read-only live expansion projection attached to /api/state.
 * Derives weather, 32x32 chunk bounds, bounded market price signals and
 * specialist coverage directly from the canonical world snapshot.
 */
export function projectLiveExpansion(worldSnapshot = {}, { seed = 17, arbitrationTraces = null, institutions = null, founderAuthority = null, household = null, cottage = null } = {}) {
 const simMinute = Number.isSafeInteger(worldSnapshot?.simMinute) ? worldSnapshot.simMinute : 0;
 const weather = evaluateSeasonWeather(simMinute, { seed });
 const layoutW = Number.isSafeInteger(worldSnapshot?.localLayout?.width) && worldSnapshot.localLayout.width > 0 ? worldSnapshot.localLayout.width : 80;
 const layoutH = Number.isSafeInteger(worldSnapshot?.localLayout?.height) && worldSnapshot.localLayout.height > 0 ? worldSnapshot.localLayout.height : 45;
 const chunkList = legacyBoundsToChunks(layoutW, layoutH);

 const fridge = worldSnapshot?.lifeSummary?.fridge ?? {};
 const stands = worldSnapshot?.house?.market?.stands ?? [];
 const standBread = stands.reduce((sum, s) => sum + (Number.isFinite(s?.stock?.bread) ? s.stock.bread : 0), 0);
 const standApple = stands.reduce((sum, s) => sum + (Number.isFinite(s?.stock?.apple) ? s.stock.apple : 0), 0);
 const breadStock = (Number.isFinite(fridge.bread) ? fridge.bread : 4) + standBread;
 const appleStock = (Number.isFinite(fridge.apple) ? fridge.apple : 4) + standApple;
 const marketPricing = {
  bread: computeDynamicMarketPrice({ basePriceCents: 220, stock: breadStock, targetStock: 6 }),
  apple: computeDynamicMarketPrice({ basePriceCents: 140, stock: appleStock, targetStock: 6 })
 };

 const residents = Array.isArray(worldSnapshot?.residents) ? worldSnapshot.residents : [];
 const hungerMap = worldSnapshot?.lifeSummary?.hunger ?? {};
 const wallets = worldSnapshot?.house?.market?.wallets ?? {};
 const primaryStand = stands[0] ?? null;
 const standTile = primaryStand?.seller ?? primaryStand?.counter ?? null;
 const openStand = stands.find(s => s?.status === 'OPEN' && (s.staffId || s.workerId));
 const primaryWorkerId = openStand?.staffId ?? openStand?.workerId ?? null;
 const marketCandidates = residents.map(r => {
  const hunger = Number.isFinite(hungerMap[r.id]) ? hungerMap[r.id] : 30;
  const tile = r?.localTile;
  const steps = tile && standTile && Number.isSafeInteger(tile.x) && Number.isSafeInteger(standTile.x)
   ? Math.abs(tile.x - standTile.x) + Math.abs(tile.y - standTile.y)
   : 6;
  const sales = Number.isFinite(wallets[r.id]?.sales) ? wallets[r.id].sales : 0;
  return {
   personId: r.id,
   available: r.activity === 'WAIT' || r.activity === 'LEISURE',
   willing: hunger < 78,
   reachable: Boolean(r?.localTile ?? true),
   practiceCount: sales,
   steps,
   needHeadroom: Math.max(0, 100 - hunger)
  };
 });
 const specialistCoverage = {
  market: evaluateSpecialistCoverage({
   roleId: 'market',
   primaryActorId: primaryWorkerId,
   primaryAvailable: !!primaryWorkerId,
   candidates: marketCandidates
  })
 };

 let sfcAudit = null;
 const fiscal = worldSnapshot?.fiscalLedger;
 if (fiscal && fiscal.accounts) {
  const holdings = Object.fromEntries(Object.entries(fiscal.accounts).map(([k, acc]) => [k, acc.balanceCents]));
  sfcAudit = auditStockFlowLedger({
   initialCents: fiscal.initialCents,
   externalInflowsCents: fiscal.externalInflowsCents,
   externalOutflowsCents: fiscal.externalOutflowsCents,
   currentHoldingsCents: holdings,
   transfers: fiscal.transfers
  });
 }

 const rawInstitutions = institutions?.items ? Object.values(institutions.items) : (Array.isArray(institutions) ? institutions : []);
 const founderOriginIds = Array.isArray(founderAuthority?.founderIds) ? founderAuthority.founderIds : [];
 const activeMandateHolderIds = founderAuthority?.mandates
  ? Object.entries(founderAuthority.mandates).filter(([, m]) => Object.values(m ?? {}).some(exp => exp > simMinute)).map(([id]) => id)
  : [];
 const institutionStates = rawInstitutions.map(inst => ({
  id: inst.id,
  tier: inst.tier,
  title: inst.title ?? null,
  status: inst.status,
  resourceId: inst.resourceId ?? null,
  ...evaluateInstitutionalValidity(inst, { simMinute, founderOriginIds, activeMandateHolderIds })
 }));

 return {
  schemaVersion: 1,
  authority: 'READ_ONLY_EXPANSION_PROJECTION',
  weather,
  chunks: { chunkSize: CHUNK_SIZE, count: chunkList.length, keys: chunkList.map(c => c.key) },
  marketPricing,
  specialistCoverage,
  activeInstitutions: institutionStates.filter(i => i.valid).length,
  institutionStates,
  households: projectHouseholds({ household, cottage, residents }),
  outsideContacts: generateSeedExternalContacts(seed, 4),
  ...(sfcAudit ? { sfcAudit } : {}),
  ...(arbitrationTraces ? { arbitrationTraces } : {})
 };
}
