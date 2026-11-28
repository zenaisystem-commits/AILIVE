import { isKnownResident } from './domain-emigration.js';
import { gardenActorJob } from './domain-garden-state.js';
import { gardenFreeSeeds, gardenGenericFree } from './domain-garden.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { blueprintById } from './construction-catalog.js';
import { lifeHunger } from './domain-life-needs.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
export const CIVIC_GREEN_WORK_MINUTES = Object.freeze({
    PLANT: 8,
    TEND: 6,
    REPLANT: 8
});
const DAY = 1440;
const fail = (code)=>{
    throw new WorldError(code, code);
};
const isInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const exactly = (v, fields)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join('|') === [
        ...fields
    ].sort().join('|');
const empty = ()=>({
        schemaVersion: 1,
        beds: {},
        job: null,
        plantedTotal: 0,
        tendedTotal: 0,
        replantedTotal: 0
    });
export function civicGreenSite(structure) {
    if (blueprintById(structure.blueprintId)?.kind !== 'PUBLIC_SPACE') return null;
    const { x, y, w, h } = structure.footprint;
    const point = {
        x: x + Math.floor(w / 2),
        y: y + Math.floor(h / 2)
    };
    return structure.wallTiles.some((t)=>t.x === point.x && t.y === point.y) ? null : point;
}
export function civicGreenCandidates(s) {
    const result = [];
    for (const structure of Object.values(s.construction?.structures ?? {})){
        const site = civicGreenSite(structure);
        if (!site) continue;
        const bed = s.civicGreen?.beds[structure.id];
        const status = civicGreenStage(bed, s.simMinute);
        const phase = !bed ? 'PLANT' : status === 'WITHERED' ? 'REPLANT' : status === 'NEEDS_CARE' ? 'TEND' : null;
        if (!phase || phase !== 'TEND' && (!s.garden || gardenFreeSeeds(s.garden) < 3 || s.garden.advanced && gardenGenericFree(s.garden) < 1)) continue;
        result.push({
            structureId: structure.id,
            ...site,
            phase,
            status
        });
    }
    return result.sort((a, b)=>a.phase === 'TEND' && b.phase !== 'TEND' ? -1 : b.phase === 'TEND' && a.phase !== 'TEND' ? 1 : a.structureId.localeCompare(b.structureId));
}
export function civicGreenStage(bed, minute) {
    if (!bed) return 'UNPLANTED';
    const age = minute - bed.plantedAt, last = bed.tendedAt ?? bed.plantedAt;
    if (age >= 3 * DAY && minute - last >= 3 * DAY) return 'WITHERED';
    if (age >= DAY && minute - last >= DAY) return 'NEEDS_CARE';
    if (age < DAY) return 'SEEDLING';
    return age < 2 * DAY ? 'GROWING' : 'MATURE';
}
function residentFree(s, id) {
    const pos = s.localSpace?.positions[id], agent = s.scheduler.agents[id];
    return s.people[id]?.kind === 'NPC' && !!pos?.tile && !pos.goal && !agent?.transit && !gardenActorJob(s.garden, id) && s.water?.task?.actorId !== id && s.livelihood?.active?.actorId !== id && (s.life?.schemaVersion !== 2 || s.life.supply.task?.actorId !== id) && s.houseCare?.session?.personId !== id && (!s.construction?.project?.workerId || s.construction.project.workerId !== id) && (lifeHunger(s, id) ?? 100) < FOOD_POLICY_THRESHOLD_V1;
}
function atBed(s, id, target) {
    const pos = s.localSpace?.positions[id], agent = s.scheduler.agents[id];
    if (!pos?.tile || pos.goal || agent?.transit || agent?.activity !== 'WAIT' || s.people[id]?.contextId !== 'park') return false;
    return Math.max(Math.abs(pos.tile.x - target.x), Math.abs(pos.tile.y - target.y)) <= 1;
}
export function prepareCivicGreenAction(s, a) {
    const green = s.civicGreen ?? empty(), job = green.job;
    if (!s.garden || !s.construction) fail('CIVIC_GREEN_MISSING_FOUNDATION');
    if (a.type === 'CIVIC_GREEN_ASSIGN') {
        if (!exactly(a, [
            'type',
            'actorId',
            'structureId'
        ]) || job || !residentFree(s, a.actorId)) fail('CIVIC_GREEN_ASSIGN_UNAVAILABLE');
        const choice = civicGreenCandidates(s).find((c)=>c.structureId === a.structureId);
        if (!choice) return fail('CIVIC_GREEN_SITE_NOT_ELIGIBLE');
        return {
            type: 'CivicGreenAssignedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                job: {
                    structureId: a.structureId,
                    actorId: a.actorId,
                    phase: choice.phase,
                    assignedAt: s.simMinute,
                    workedMinutes: 0,
                    observedAt: null
                }
            }
        };
    }
    if (!exactly(a, [
        'type',
        'actorId'
    ]) || !job || job.actorId !== a.actorId) return fail('CIVIC_GREEN_JOB_NOT_OWNED');
    if (a.type === 'CIVIC_GREEN_RELEASE') {
        if (s.simMinute - job.assignedAt < 180 && (lifeHunger(s, a.actorId) ?? 0) < FOOD_POLICY_THRESHOLD_V1) fail('CIVIC_GREEN_RELEASE_TOO_EARLY');
        return {
            type: 'CivicGreenChangedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                kind: 'RELEASED',
                minute: s.simMinute
            }
        };
    }
    if (a.type !== 'CIVIC_GREEN_STEP') fail('CIVIC_GREEN_UNKNOWN_ACTION');
    const structure = s.construction.structures[job.structureId];
    const site = structure ? civicGreenSite(structure) : null;
    if (!site || !residentFree(s, a.actorId) || !atBed(s, a.actorId, site)) fail('CIVIC_GREEN_WORK_NOT_AT_SITE');
    if (job.observedAt === s.simMinute) fail('CIVIC_GREEN_DUPLICATE_MINUTE');
    const worked = job.workedMinutes + (job.observedAt === s.simMinute - 1 ? 1 : 0);
    if (worked < CIVIC_GREEN_WORK_MINUTES[job.phase]) {
        return {
            type: 'CivicGreenChangedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                kind: 'WORKED',
                minute: s.simMinute,
                increment: job.observedAt === s.simMinute - 1 ? 1 : 0
            }
        };
    }
    const candidate = civicGreenCandidates(s).find((c)=>c.structureId === job.structureId && c.phase === job.phase);
    if (!candidate) fail('CIVIC_GREEN_JOB_STALE');
    return {
        type: 'CivicGreenChangedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            action: clone(a),
            kind: job.phase,
            minute: s.simMinute,
            structureId: job.structureId,
            site
        }
    };
}
export function applyCivicGreenEvent(s, type, p) {
    const green = s.civicGreen ?? (s.civicGreen = empty());
    if (type === 'CivicGreenAssignedV1') {
        green.job = clone(p.job);
        return;
    }
    const job = green.job;
    if (p.kind === 'WORKED') {
        job.workedMinutes += p.increment;
        job.observedAt = p.minute;
        return;
    }
    if (p.kind === 'RELEASED') {
        green.job = null;
        return;
    }
    if (p.kind === 'PLANT' || p.kind === 'REPLANT') {
        s.garden.seeds--;
        const old = green.beds[job.structureId];
        green.beds[job.structureId] = {
            structureId: job.structureId,
            ...p.site,
            plantedAt: p.minute,
            tendedAt: null,
            plantingCount: (old?.plantingCount ?? 0) + 1,
            tendingCount: old?.tendingCount ?? 0,
            lastWorkerId: job.actorId
        };
        green.plantedTotal++;
        if (p.kind === 'REPLANT') green.replantedTotal++;
    } else if (p.kind === 'TEND') {
        const bed = green.beds[job.structureId];
        bed.tendedAt = p.minute;
        bed.tendingCount++;
        bed.lastWorkerId = job.actorId;
        green.tendedTotal++;
    }
    green.job = null;
}
export function validateCivicGreen(s) {
    const g = s.civicGreen;
    if (!g) return;
    if (!exactly(g, [
        'schemaVersion',
        'beds',
        'job',
        'plantedTotal',
        'tendedTotal',
        'replantedTotal'
    ]) || g.schemaVersion !== 1 || !g.beds || typeof g.beds !== 'object' || Array.isArray(g.beds) || !isInt(g.plantedTotal) || !isInt(g.tendedTotal) || !isInt(g.replantedTotal, 0, g.plantedTotal) || !s.garden || !s.construction) fail('CIVIC_GREEN_STATE_INVALID');
    let total = 0, tending = 0;
    for (const [id, bed] of Object.entries(g.beds)){
        const structure = s.construction.structures[id];
        const spot = structure ? civicGreenSite(structure) : null;
        if (!exactly(bed, [
            'structureId',
            'x',
            'y',
            'plantedAt',
            'tendedAt',
            'plantingCount',
            'tendingCount',
            'lastWorkerId'
        ]) || !spot || id !== bed.structureId || spot.x !== bed.x || spot.y !== bed.y || !isInt(bed.plantedAt, 0, s.simMinute) || bed.tendedAt !== null && !isInt(bed.tendedAt, bed.plantedAt, s.simMinute) || !isInt(bed.plantingCount, 1) || !isInt(bed.tendingCount) || !isKnownResident(s, bed.lastWorkerId)) fail('CIVIC_GREEN_BED_INVALID');
        total += bed.plantingCount;
        tending += bed.tendingCount;
    }
    if (total !== g.plantedTotal || tending !== g.tendedTotal) fail('CIVIC_GREEN_LEDGER_MISMATCH');
    if (g.job) {
        const j = g.job;
        if (!exactly(j, [
            'structureId',
            'actorId',
            'phase',
            'assignedAt',
            'workedMinutes',
            'observedAt'
        ]) || !s.people[j.actorId] || !civicGreenSite(s.construction.structures[j.structureId] ?? {
            id: 'missing',
            blueprintId: '',
            footprint: {
                x: 0,
                y: 0,
                w: 0,
                h: 0
            },
            wallTiles: []
        }) || ![
            'PLANT',
            'TEND',
            'REPLANT'
        ].includes(j.phase) || !isInt(j.assignedAt, 0, s.simMinute) || !isInt(j.workedMinutes, 0, CIVIC_GREEN_WORK_MINUTES[j.phase] - 1) || j.observedAt !== null && !isInt(j.observedAt, j.assignedAt, s.simMinute) || j.workedMinutes > 0 && j.observedAt === null) fail('CIVIC_GREEN_JOB_INVALID');
    }
}
