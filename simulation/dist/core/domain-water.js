import { isKnownResident } from './domain-emigration.js';
import { WATER_CATCHMENT_SUMMARY, waterFlow } from './domain-water-rules.js';
export { WATER_CATCHMENT_SUMMARY, waterFlow } from './domain-water-rules.js';
import { waterStationPresent } from './domain-water-state.js';
export { workingOnWaterCatchment, waterStationPresent } from './domain-water-state.js';
import { equipmentAvailable, equipmentWear, equipmentState } from './domain-tool-state.js';
import { gardenActorJob } from './domain-garden-state.js';
import { careActivity } from './domain-house-care.js';
import { WorldError } from './types.js';
import { clone, canonical } from './canonical.js';
import { careNeeds } from './domain-house-care.js';
import { lifeHunger } from './domain-life-needs.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
import { evaluateSeasonWeather } from './domain-weather.js';
export const WATER_CATCHMENT_PRICE_CENTS = 9000;
export const WATER_CATCHMENT_RESERVE_CENTS = 9000;
export const WATER_CATCHMENT_DELIVERY_MINUTES = 90;
export const WATER_CATCHMENT_WORK_MINUTES = 12;
const WATER_DAY_MINUTES = 1440;
const fail = (c)=>{
    throw new WorldError(c, c);
};
const int = (v, min = 0, max = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const keys = (v, ks)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join('|') === [
        ...ks
    ].sort().join('|');
export const canister = (s)=>s.property?.items['water-canister'];
const held = (s, id)=>canister(s)?.location.kind === 'CARRIED' && canister(s)?.location.id === id;
export function waterUrgency(s, id) {
    const energy = s.scheduler.agents[id]?.needs.energy ?? 0, n = careNeeds(s, id);
    if (energy < ((s.houseCare?.waterRemaining ?? 80) < 5 ? 18 : 35)) return 'EXHAUSTED';
    if (n && n.bladder >= 90 && (s.houseCare?.waterRemaining ?? 0) >= 1) return 'URGENT_TOILET';
    if (careActivity(s, id)) return 'BATH_BUSY';
    const life = s.life, r = life?.residents[id];
    if (r && Math.min(100, r.hungerBase + Math.floor((s.simMinute - r.atMinute) / 30)) >= 90 && (Object.values(r.inventory).some((v)=>v > 0) || Object.values(life.fridge.stock).some((v)=>v > 0))) return 'URGENT_FOOD';
    return null;
}
export function waterBlock(s) {
    const w = s.water;
    if (!w) return 'NOT_OPEN';
    if (w.canisterWater > 0) return null;
    if (!equipmentAvailable(s, 'pump', w.config.pumpMinutes)) return 'PUMP_UNAVAILABLE';
    if (w.waterAvailable === 0) return 'WELL_EMPTY';
    if (w.extractionDay === Math.floor(s.simMinute / WATER_DAY_MINUTES) && w.extractedToday >= waterFlow(w).maxExtractionPerDay) return 'DAILY_LIMIT';
    return null;
}
function readyForWaterWork(s, id) {
    const p = s.localSpace?.positions[id], a = s.scheduler.agents[id];
    return !!p?.tile && !p.goal && !a?.transit && a?.activity === 'WAIT' && !waterUrgency(s, id) && !(equipmentState(s)?.job?.equipment === 'pump' && equipmentState(s)?.job?.actorId === id) && !(s.life?.schemaVersion === 2 && s.life.supply.task?.actorId === id);
}
const hasFreeHands = (s, id)=>Object.values(s.property.items).filter((i)=>i.location.kind === 'CARRIED' && i.location.id === id).length < 3;
export function waterCandidate(s, id) {
    const it = canister(s);
    if (!readyForWaterWork(s, id)) return false;
    if (it?.location.kind === 'CARRIED') return it.location.id === id;
    if (it?.location.kind !== 'STORAGE' || it.location.id !== 'house-cabinet') return false;
    return hasFreeHands(s, id);
}
export function waterRelayCandidates(s, { allowEmpty = false } = {}) {
    const it = canister(s);
    const holder = it?.location.kind === 'CARRIED' ? it.location.id : null;
    if (!s.water || !allowEmpty && !s.water.canisterWater || s.water.task || !holder || waterCandidate(s, holder)) return [];
    return Object.keys(s.people).filter((id)=>id !== holder && s.livelihood?.active?.actorId !== id && !gardenActorJob(s.garden, id) && readyForWaterWork(s, id) && hasFreeHands(s, id));
}
function validateConfig(s, c) {
    if (!keys(c, [
        'well',
        'tank',
        'capacity',
        'openingWater',
        'rechargePerDay',
        'maxExtractionPerDay',
        'canisterCapacity',
        'pumpMinutes',
        'pourMinutes',
        'refillBelow',
        'energyCost',
        'quality'
    ]) || !int(c.capacity, 1, 10000) || !int(c.openingWater, 0, c.capacity) || !int(c.rechargePerDay, 0, c.capacity) || !int(c.maxExtractionPerDay, 1, c.capacity) || !int(c.canisterCapacity, 1, 80) || !int(c.pumpMinutes, 1, 30) || !int(c.pourMinutes, 1, 10) || !int(c.refillBelow, 0, 79) || !int(c.energyCost, 1, 15) || c.quality !== 'UTILITY_ONLY') fail('WATER_CONFIG_INVALID');
    for (const tile of [
        c.well,
        c.tank
    ])if (!keys(tile, [
        'x',
        'y'
    ]) || !int(tile.x, 0, Math.max(79, (s.localSpace?.config.width ?? 80) - 1)) || !int(tile.y, 0, Math.max(44, (s.localSpace?.config.height ?? 45) - 1)) || s.localSpace?.config.blocked.some((o)=>o.x === tile.x && o.y === tile.y)) fail('WATER_STATION_INVALID');
}
function prepareCatchment(s, w, a) {
    const { simMinute: minute } = s, project = w.catchment;
    if (a.type === 'WATER_CATCHMENT_ORDER') {
        const approval = s.communityConsent?.proposals[a.proposalId];
        if (!keys(a, [
            'type',
            'actorId',
            'proposalId'
        ]) || project || !s.household || !s.people[a.actorId] || !approval || approval.summary !== WATER_CATCHMENT_SUMMARY || approval.status !== 'APPROVED' || approval.electorate.some((id)=>approval.votes[id] !== 'YES') || !approval.electorate.includes(a.actorId)) fail('WATER_CATCHMENT_ORDER_UNAVAILABLE');
        if (s.household.balanceCents < WATER_CATCHMENT_PRICE_CENTS + WATER_CATCHMENT_RESERVE_CENTS) fail('WATER_CATCHMENT_FUNDS');
    } else if (a.type === 'WATER_CATCHMENT_DELIVER') {
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !project || project.deliveredAt !== null || minute < project.orderedAt + WATER_CATCHMENT_DELIVERY_MINUTES) fail('WATER_CATCHMENT_DELIVERY_NOT_DUE');
    } else {
        const id = a.actorId;
        if (!keys(a, [
            'type',
            'actorId'
        ]) || !project || project.deliveredAt === null || project.installedAt !== null || minute <= (project.lastWorkedAt ?? project.deliveredAt) || s.people[id]?.kind !== 'NPC' || !waterStationPresent(s, id, w.config.well) || careActivity(s, id) || w.task?.actorId === id || s.life?.schemaVersion === 2 && s.life.supply.task?.actorId === id || !!gardenActorJob(s.garden, id) || s.livelihood?.active?.actorId === id || (lifeHunger(s, id) ?? 0) >= FOOD_POLICY_THRESHOLD_V1) fail('WATER_CATCHMENT_WORK_UNAVAILABLE');
    }
    const actorId = a.type === 'WATER_CATCHMENT_DELIVER' ? null : a.actorId;
    return {
        type: 'WaterCatchmentChangedV1',
        actorId,
        affectedIds: actorId ? [
            actorId
        ] : [],
        visibility: 'PUBLIC',
        payload: {
            action: clone(a),
            minute,
            installed: a.type === 'WATER_CATCHMENT_WORK' && project.workedMinutes + 1 === WATER_CATCHMENT_WORK_MINUTES
        }
    };
}
export function prepareWaterAction(s, a) {
    if (a.type === 'WATER_OPEN') {
        if (!keys(a, [
            'type',
            'actorId',
            'config'
        ]) || a.actorId !== 'world' || s.water || !s.houseCare || !s.property || !Boolean(s.localSpace?.config?.houseProfile) || !canister(s)) fail('WATER_CANNOT_OPEN');
        validateConfig(s, a.config);
        const state = {
            schemaVersion: 1,
            config: clone(a.config),
            openedAt: s.simMinute,
            rechargeAt: s.simMinute,
            waterAvailable: a.config.openingWater,
            recharged: 0,
            extracted: 0,
            deposited: 0,
            canisterWater: 0,
            extractionDay: Math.floor(s.simMinute / 1440),
            extractedToday: 0,
            task: null,
            history: []
        };
        return {
            type: 'WaterOpenedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                state
            }
        };
    }
    if (!s.water) fail('WATER_INVALID_ACTION');
    if (a.type === 'WATER_WEATHER_ENABLE') {
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || s.water.weatherRuleVersion !== undefined) fail('WATER_WEATHER_ENABLE_INVALID');
        return {
            type: 'WaterWeatherEnabledV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                weatherRuleVersion: 1
            }
        };
    }
    if (a.type === 'WATER_CATCHMENT_ORDER' || a.type === 'WATER_CATCHMENT_DELIVER' || a.type === 'WATER_CATCHMENT_WORK') return prepareCatchment(s, s.water, a);
    const reasonedCancel = a.type === 'WATER_CANCEL' && keys(a, [
        'type',
        'actorId',
        'reason'
    ]) && (a.reason === 'WELL_EMPTY' || a.reason === 'DAILY_LIMIT' || a.reason === 'PUMP_UNAVAILABLE') && s.water.task?.phase === 'SOURCE' && waterBlock(s) === a.reason;
    if (!keys(a, [
        'type',
        'actorId'
    ]) && !reasonedCancel) fail('WATER_INVALID_ACTION');
    const w = s.water, c = w.config, task = w.task, minute = s.simMinute;
    const trusted = [
        'WATER_OBSERVE',
        'WATER_RECHARGE',
        'WATER_WAIT'
    ].includes(a.type);
    if (trusted ? a.actorId !== 'world' : !s.people[a.actorId]) fail('WATER_INVALID_ACTOR');
    const r = {
        id: `water-${s.version + 1}`,
        kind: '',
        actorId: trusted ? a.type === 'WATER_OBSERVE' ? task?.actorId ?? null : null : a.actorId,
        minute,
        quantity: 0,
        reason: null,
        phase: null
    };
    if (a.type === 'WATER_RECHARGE') {
        const days = Math.floor((minute - w.rechargeAt) / WATER_DAY_MINUTES);
        if (days < 1) fail('WATER_NOT_DUE');
        const installedAt = w.catchment?.installedAt;
        const lastDue = w.rechargeAt + days * WATER_DAY_MINUTES;
        const upgradedDays = installedAt == null ? 0 : Math.min(days, Math.max(0, Math.ceil((lastDue - installedAt) / WATER_DAY_MINUTES)));
        const replenished = (days - upgradedDays) * c.rechargePerDay + upgradedDays * waterFlow(w).rechargePerDay;
        let adjusted = replenished;
        if (w.weatherRuleVersion === 1) {
            const wx = evaluateSeasonWeather(minute, {
                seed: s.personalities.generationSeed
            });
            if (upgradedDays > 0 && wx.waterCatchmentBonus > 0) adjusted += upgradedDays * wx.waterCatchmentBonus;
            else if (upgradedDays === 0 && wx.season === 'SUMMER' && wx.weather === 'CLEAR') adjusted = Math.max(1, replenished - 2 * days);
        }
        r.kind = 'RECHARGED';
        r.quantity = Math.min(c.capacity - w.waterAvailable, adjusted);
    } else if (a.type === 'WATER_WAIT') {
        if (task || s.houseCare.waterRemaining > c.refillBelow) fail('WATER_NO_NEED');
        r.kind = 'WAITING';
        r.reason = waterBlock(s) ?? 'NO_READY_RESIDENT';
        if (r.reason === 'NO_READY_RESIDENT' && Object.keys(s.people).some((id)=>waterCandidate(s, id))) fail('WATER_RESIDENT_AVAILABLE');
        const last = [
            ...w.history
        ].reverse().find((e)=>e.kind === 'WAITING');
        if (last && last.reason === r.reason && minute - last.minute < 60) fail('WATER_COOLDOWN');
    } else if (a.type === 'WATER_PLAN') {
        if (task || !waterCandidate(s, a.actorId)) fail('WATER_PERSON_UNAVAILABLE');
        const recovering = canister(s)?.location.kind === 'CARRIED' || w.canisterWater > 0;
        if (!recovering && (s.houseCare.waterRemaining > c.refillBelow || waterBlock(s))) fail('WATER_NO_NEED');
        r.kind = 'PLANNED';
        r.phase = held(s, a.actorId) ? w.canisterWater > 0 ? 'TANK' : waterBlock(s) ? 'STORE' : 'SOURCE' : 'COLLECT';
        r.reason = recovering ? 'RESUME' : s.houseCare.waterRemaining < 5 ? 'WATER_EMERGENCY' : 'LOW_TANK';
        r.facts = {
            tank: s.houseCare.waterRemaining,
            well: w.waterAvailable,
            carried: w.canisterWater,
            energy: s.scheduler.agents[a.actorId].needs.energy
        };
        r.alternatives = [
            {
                option: 'FETCH',
                available: !waterBlock(s),
                reason: waterBlock(s) ?? 'WELL_AVAILABLE'
            },
            {
                option: 'WAIT',
                available: true,
                reason: 'NO_ADDED_STOCK'
            },
            {
                option: 'BUY',
                available: false,
                reason: 'P3_NOT_IMPLEMENTED'
            }
        ];
    } else {
        if (!task || !trusted && task.actorId !== a.actorId) fail('WATER_NOT_OWNER');
        const t = task;
        r.phase = t.phase;
        if (a.type === 'WATER_CANCEL') {
            r.kind = 'PAUSED';
            r.reason = a.type === 'WATER_CANCEL' && a.reason ? a.reason : waterUrgency(s, t.actorId) ?? (minute - t.startedAt >= 180 ? 'ROUTE_TIMEOUT' : 'INTERRUPTED');
        } else if (a.type === 'WATER_OBSERVE') {
            if (![
                'PUMP',
                'POUR'
            ].includes(t.phase) || minute <= t.observedAt) fail('WATER_NOT_OBSERVABLE');
            const point = t.phase === 'PUMP' ? c.well : c.tank, duration = t.phase === 'PUMP' ? c.pumpMinutes : c.pourMinutes;
            const present = minute === t.observedAt + 1 && t.minutes < duration && held(s, t.actorId) && waterStationPresent(s, t.actorId, point) && !waterUrgency(s, t.actorId);
            r.kind = present ? 'MINUTE_CONFIRMED' : 'INTERRUPTED';
            r.quantity = present ? t.minutes + 1 : 0;
        } else if (a.type === 'WATER_STEP') {
            if (waterUrgency(s, t.actorId)) fail('WATER_PERSON_UNAVAILABLE');
            if (t.phase === 'COLLECT') {
                if (!held(s, t.actorId)) fail('WATER_NO_CANISTER');
                r.kind = 'COLLECTED';
                r.phase = w.canisterWater > 0 ? 'TANK' : waterBlock(s) === 'PUMP_UNAVAILABLE' ? 'STORE' : 'SOURCE';
            } else if (t.phase === 'SOURCE' || t.phase === 'TANK') {
                if (!held(s, t.actorId) || !waterStationPresent(s, t.actorId, t.phase === 'SOURCE' ? c.well : c.tank)) fail('WATER_NOT_AT_STATION');
                if (t.phase === 'SOURCE' && waterBlock(s)) fail('WATER_SOURCE_UNAVAILABLE');
                r.kind = t.phase === 'SOURCE' ? 'PUMP_STARTED' : 'POUR_STARTED';
                r.phase = t.phase === 'SOURCE' ? 'PUMP' : 'POUR';
            } else if (t.phase === 'PUMP' || t.phase === 'POUR') {
                const pump = t.phase === 'PUMP';
                if (!held(s, t.actorId) || !waterStationPresent(s, t.actorId, pump ? c.well : c.tank) || t.observedAt !== minute || t.minutes < (pump ? c.pumpMinutes : c.pourMinutes)) fail('WATER_NOT_COMPLETE');
                r.kind = pump ? 'EXTRACTED' : 'DEPOSITED';
                r.phase = pump ? 'TANK' : 'STORE';
                r.quantity = pump ? Math.min(c.canisterCapacity - w.canisterWater, w.waterAvailable, waterFlow(w).maxExtractionPerDay - (w.extractionDay === Math.floor(minute / WATER_DAY_MINUTES) ? w.extractedToday : 0)) : Math.min(w.canisterWater, 80 - s.houseCare.waterRemaining);
                if (pump && r.quantity < 1) fail('WATER_SOURCE_UNAVAILABLE');
            } else {
                if (canister(s)?.location.kind !== 'STORAGE' || canister(s)?.location.id !== 'house-cabinet') fail('WATER_CANISTER_NOT_STORED');
                r.kind = 'COMPLETED';
                r.phase = null;
            }
        } else fail('WATER_INVALID_ACTION');
    }
    return {
        type: 'WaterChangedV1',
        actorId: trusted ? null : a.actorId,
        affectedIds: r.actorId ? [
            r.actorId
        ] : [],
        visibility: 'INTERNAL',
        payload: {
            action: clone(a),
            entry: r
        }
    };
}
export function applyWaterEvent(s, type, p) {
    if (type === 'WaterOpenedV1') {
        s.water = clone(p.state);
        return;
    }
    if (type === 'WaterWeatherEnabledV1') {
        s.water.weatherRuleVersion = 1;
        return;
    }
    if (type === 'WaterCatchmentChangedV1') {
        const w = s.water, action = p.action;
        if (action.type === 'WATER_CATCHMENT_ORDER') {
            w.catchment = {
                proposalId: action.proposalId,
                costCents: WATER_CATCHMENT_PRICE_CENTS,
                orderedAt: p.minute,
                deliveredAt: null,
                workedMinutes: 0,
                lastWorkedAt: null,
                lastWorkerId: null,
                installedAt: null
            };
            s.household.balanceCents -= WATER_CATCHMENT_PRICE_CENTS;
        } else if (action.type === 'WATER_CATCHMENT_DELIVER') w.catchment.deliveredAt = p.minute;
        else {
            const project = w.catchment;
            project.workedMinutes++;
            project.lastWorkedAt = p.minute;
            project.lastWorkerId = action.actorId;
            if (p.installed) project.installedAt = p.minute;
        }
        return;
    }
    const w = s.water, r = p.entry, c = w.config;
    if (r.kind === 'RECHARGED') {
        w.waterAvailable += r.quantity;
        w.recharged += r.quantity;
        w.rechargeAt += Math.floor((r.minute - w.rechargeAt) / 1440) * 1440;
    } else if (r.kind === 'PLANNED') w.task = {
        id: r.id,
        actorId: r.actorId,
        phase: r.phase,
        startedAt: r.minute,
        observedAt: r.minute,
        minutes: 0
    };
    else if ([
        'COMPLETED',
        'PAUSED',
        'INTERRUPTED'
    ].includes(r.kind)) w.task = null;
    else if (r.kind === 'MINUTE_CONFIRMED') {
        if (w.task.phase === 'PUMP') equipmentWear(s, 'pump');
        w.task.observedAt = r.minute;
        w.task.minutes = r.quantity;
    } else if (r.kind !== 'WAITING') {
        if (r.kind === 'EXTRACTED') {
            const day = Math.floor(r.minute / 1440);
            if (day !== w.extractionDay) {
                w.extractionDay = day;
                w.extractedToday = 0;
            }
            w.waterAvailable -= r.quantity;
            w.extracted += r.quantity;
            w.extractedToday += r.quantity;
            w.canisterWater += r.quantity;
            s.scheduler.agents[r.actorId].needs.energy = Math.max(0, s.scheduler.agents[r.actorId].needs.energy - c.energyCost);
        }
        if (r.kind === 'DEPOSITED') {
            w.canisterWater -= r.quantity;
            w.deposited += r.quantity;
            s.houseCare.waterRemaining += r.quantity;
        }
        w.task.phase = r.phase;
        w.task.observedAt = r.minute;
        w.task.minutes = 0;
    }
    w.history.push(clone(r));
}
export function validateWater(s) {
    const w = s.water;
    if (!w) return;
    if (!s.houseCare || !canister(s) || !keys(w, [
        'schemaVersion',
        'config',
        'openedAt',
        'rechargeAt',
        'waterAvailable',
        'recharged',
        'extracted',
        'deposited',
        'canisterWater',
        'extractionDay',
        'extractedToday',
        'task',
        'history',
        ...w.catchment ? [
            'catchment'
        ] : [],
        ...w.weatherRuleVersion !== undefined ? [
            'weatherRuleVersion'
        ] : []
    ]) || w.schemaVersion !== 1 || w.weatherRuleVersion !== undefined && w.weatherRuleVersion !== 1) fail('WATER_STATE_INVALID');
    validateConfig(s, w.config);
    const project = w.catchment;
    if (project) {
        const consent = s.communityConsent?.proposals[project.proposalId];
        if (!s.household || !consent || consent.summary !== WATER_CATCHMENT_SUMMARY || consent.status !== 'APPROVED' || !keys(project, [
            'proposalId',
            'costCents',
            'orderedAt',
            'deliveredAt',
            'workedMinutes',
            'lastWorkedAt',
            'lastWorkerId',
            'installedAt'
        ]) || project.costCents !== WATER_CATCHMENT_PRICE_CENTS || !int(project.orderedAt, consent.createdAt, s.simMinute) || project.deliveredAt !== null && !int(project.deliveredAt, project.orderedAt + WATER_CATCHMENT_DELIVERY_MINUTES, s.simMinute) || !int(project.workedMinutes, 0, WATER_CATCHMENT_WORK_MINUTES) || (project.workedMinutes === 0 ? project.lastWorkedAt !== null || project.lastWorkerId !== null : project.deliveredAt === null || !project.lastWorkerId || !isKnownResident(s, project.lastWorkerId) || !int(project.lastWorkedAt, project.deliveredAt + project.workedMinutes, s.simMinute)) || project.installedAt !== (project.workedMinutes === WATER_CATCHMENT_WORK_MINUTES ? project.lastWorkedAt : null)) fail('WATER_CATCHMENT_STATE_INVALID');
    }
    if (!int(w.waterAvailable, 0, w.config.capacity) || !int(w.canisterWater, 0, w.config.canisterCapacity) || !int(w.recharged) || !int(w.extracted) || !int(w.deposited) || !int(w.extractedToday, 0, waterFlow(w).maxExtractionPerDay) || !int(w.extractionDay, 0, Math.floor(s.simMinute / WATER_DAY_MINUTES)) || !int(w.openedAt, 0, s.simMinute) || !int(w.rechargeAt, w.openedAt, s.simMinute) || w.config.openingWater + w.recharged !== w.waterAvailable + w.canisterWater + w.deposited || w.extracted !== w.canisterWater + w.deposited) fail('WATER_CONSERVATION');
    if (w.task && (!keys(w.task, [
        'id',
        'actorId',
        'phase',
        'startedAt',
        'observedAt',
        'minutes'
    ]) || !s.people[w.task.actorId] || ![
        'COLLECT',
        'SOURCE',
        'PUMP',
        'TANK',
        'POUR',
        'STORE'
    ].includes(w.task.phase) || !int(w.task.startedAt, 0, s.simMinute) || !int(w.task.observedAt, w.task.startedAt, s.simMinute) || !int(w.task.minutes, 0, 30))) fail('WATER_TASK_INVALID');
    const totals = {
        RECHARGED: 0,
        EXTRACTED: 0,
        DEPOSITED: 0
    }, ids = new Set();
    let last = w.openedAt;
    const days = {};
    for (const r of w.history){
        if (!int(r.minute, last, s.simMinute) || !int(r.quantity) || ids.has(r.id) || r.actorId !== null && !isKnownResident(s, r.actorId)) fail('WATER_HISTORY_INVALID');
        ids.add(r.id);
        last = r.minute;
        if (r.kind in totals) totals[r.kind] += r.quantity;
        if (r.kind === 'EXTRACTED') {
            const day = Math.floor(r.minute / 1440);
            days[day] = (days[day] ?? 0) + r.quantity;
        }
    }
    if (canonical(totals) !== canonical({
        RECHARGED: w.recharged,
        EXTRACTED: w.extracted,
        DEPOSITED: w.deposited
    }) || Object.entries(days).some(([day, q])=>q > waterFlow(w, project?.installedAt != null && Number(day) >= Math.floor(project.installedAt / WATER_DAY_MINUTES)).maxExtractionPerDay)) fail('WATER_HISTORY_BALANCE');
}
