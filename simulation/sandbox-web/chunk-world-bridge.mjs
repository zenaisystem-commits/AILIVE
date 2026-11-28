/**
 * Phase 4 foundation: signed 32x32 chunk coordinate math (supporting negative
 * world coordinates beyond the legacy 128x128 positive grid) and a pure,
 * read-only City Studio -> Construction Bill-of-Materials compiler.
 * Never mutates world state or constructs buildings without canonical authorization.
 */

export const CHUNK_SIZE = 32;

const safeInt = v => Number.isSafeInteger(v);

/** Maps any signed world tile coordinate (x, y) to its 32x32 chunk and local offset. */
export function tileToChunk(x, y) {
 if (!safeInt(x) || !safeInt(y)) throw new RangeError('INVALID_TILE_COORDINATE');
 const cx = Math.floor(x / CHUNK_SIZE);
 const cy = Math.floor(y / CHUNK_SIZE);
 const lx = x - cx * CHUNK_SIZE;
 const ly = y - cy * CHUNK_SIZE;
 return { cx, cy, lx, ly, key: chunkKey(cx, cy) };
}

export function chunkKey(cx, cy) {
 if (!safeInt(cx) || !safeInt(cy)) throw new RangeError('INVALID_CHUNK_COORDINATE');
 return `${cx},${cy}`;
}

export function chunkBounds(cx, cy) {
 if (!safeInt(cx) || !safeInt(cy)) throw new RangeError('INVALID_CHUNK_COORDINATE');
 return {
  cx,
  cy,
  key: chunkKey(cx, cy),
  x: cx * CHUNK_SIZE,
  y: cy * CHUNK_SIZE,
  w: CHUNK_SIZE,
  h: CHUNK_SIZE
 };
}

/** Returns all unique signed chunks overlapped by a world-space rectangle. */
export function chunksForRect({ x, y, w, h } = {}) {
 if (!safeInt(x) || !safeInt(y) || !safeInt(w) || !safeInt(h) || w <= 0 || h <= 0) {
  throw new RangeError('INVALID_WORLD_RECT');
 }
 const minCx = Math.floor(x / CHUNK_SIZE);
 const maxCx = Math.floor((x + w - 1) / CHUNK_SIZE);
 const minCy = Math.floor(y / CHUNK_SIZE);
 const maxCy = Math.floor((y + h - 1) / CHUNK_SIZE);
 const list = [];
 for (let cy = minCy; cy <= maxCy; cy++) {
  for (let cx = minCx; cx <= maxCx; cx++) {
   list.push(chunkBounds(cx, cy));
  }
 }
 return list;
}

/** Maps a legacy positive-origin layout (e.g. P06/P07 80x45) cleanly onto chunks. */
export function legacyBoundsToChunks(width = 80, height = 45) {
 return chunksForRect({ x: 0, y: 0, w: width, h: height });
}

const MATERIAL_RATES = Object.freeze({
 residential: { woodPerTile: 2, stonePerTile: 1, minutesPerTile: 6 },
 commercial:  { woodPerTile: 2, stonePerTile: 2, minutesPerTile: 7 },
 workshop:    { woodPerTile: 3, stonePerTile: 2, minutesPerTile: 8 },
 civic:       { woodPerTile: 2, stonePerTile: 3, minutesPerTile: 9 },
 park:        { woodPerTile: 1, stonePerTile: 0, minutesPerTile: 3 }
});

/**
 * Compiles a presentation-only City Studio design into a deterministic,
 * auditable construction bill of materials and touched chunk manifest.
 * Strictly read-only: outputs AUTHORIZED_PLAN_REQUIRED, never builds directly.
 */
export function compileCityDesignToBuildPlan(design, { origin = { x: 0, y: 0 } } = {}) {
 if (!design || typeof design.id !== 'string' || !safeInt(design.width) || !safeInt(design.height) || design.width <= 0 || design.height <= 0) {
  throw new TypeError('INVALID_CITY_DESIGN');
 }
 const ox = safeInt(origin?.x) ? origin.x : 0;
 const oy = safeInt(origin?.y) ? origin.y : 0;
 const chunksTouched = chunksForRect({ x: ox, y: oy, w: design.width, h: design.height });

 const rawParcels = Array.isArray(design.parcels) ? design.parcels : [];
 const parcels = [];
 let totalWood = 0, totalStone = 0, totalLaborMinutes = 0, totalFootprintTiles = 0;

 for (const p of rawParcels) {
  if (!p || typeof p.id !== 'string') continue;
  const rect = p.footprint ?? p.building ?? p;
  if (!safeInt(rect.w) || !safeInt(rect.h) || rect.w <= 0 || rect.h <= 0) continue;
  const wx = ox + (safeInt(rect.x) ? rect.x : 0);
  const wy = oy + (safeInt(rect.y) ? rect.y : 0);
  const area = rect.w * rect.h;
  const kind = Object.hasOwn(MATERIAL_RATES, p.kind) ? p.kind : 'residential';
  const rate = MATERIAL_RATES[kind];
  const wood = area * rate.woodPerTile;
  const stone = area * rate.stonePerTile;
  const laborMinutes = area * rate.minutesPerTile;
  totalWood += wood;
  totalStone += stone;
  totalLaborMinutes += laborMinutes;
  totalFootprintTiles += area;
  parcels.push({
   id: p.id,
   kind,
   worldRect: { x: wx, y: wy, w: rect.w, h: rect.h },
   chunks: chunksForRect({ x: wx, y: wy, w: rect.w, h: rect.h }).map(c => c.key),
   bom: { wood, stone, laborMinutes }
  });
 }

 return {
  schemaVersion: 1,
  proposalId: design.id,
  status: 'AUTHORIZED_PLAN_REQUIRED',
  authority: 'VISUAL_PROPOSAL_NOT_CONSTRUCTED',
  origin: { x: ox, y: oy },
  worldBounds: { x: ox, y: oy, w: design.width, h: design.height },
  chunksTouched: chunksTouched.map(c => c.key),
  parcels,
  totals: {
   parcelCount: parcels.length,
   footprintTiles: totalFootprintTiles,
   wood: totalWood,
   stone: totalStone,
   laborMinutes: totalLaborMinutes
  }
 };
}
