import { isKnownResident } from './domain-emigration.js';
import { GARDEN_EXPORT_UNIT_CENTS_V1, gardenExportedUnits, gardenJobs, gardenActorJob, gardenPlotJob } from './domain-garden-state.js';
export { GARDEN_EXPORT_UNIT_CENTS_V1, gardenExportedUnits, gardenExportIncome, gardenJobs, gardenActorJob, gardenPlotJob } from './domain-garden-state.js';
import { gardenTool } from './domain-maintenance.js';
import { applyToolWear, toolBusy, equipmentAvailable, equipmentWear, equipmentState } from './domain-tool-state.js';
import { careNeeds } from './domain-house-care.js';
import { runningAction } from './domain-action-state.js';
import { contactBusy } from './domain-contact-activity.js';
import { workshopOnDuty } from './domain-workshop-state.js';
import { marketOnDuty } from './local-market-state.js';
import { cottageMember } from './domain-cottage-state.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { lifeHunger } from './domain-life-needs.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
import { evaluateSeasonWeather } from './domain-weather.js';
export const GARDEN_START_SEEDS = 6;
export const GARDEN_GROWTH_MINUTES = 2880;
export const GARDEN_TEND_DELAY_MINUTES = 30;
export const GARDEN_YIELD = 4;
export const GARDEN_FOOD_RELIEF = 28;
export const GARDEN_WORK_MINUTES = {
    PLANT: 10,
    TEND: 5,
    HARVEST: 12
};
export const GARDEN_CROPS = {
    lettuce: {
        name: 'Pflücksalat',
        growth: 1440,
        tendDelay: 20,
        yield: 3,
        work: {
            PLANT: 6,
            TEND: 4,
            HARVEST: 6
        }
    },
    radish: {
        name: 'Radieschen',
        growth: 1800,
        tendDelay: 30,
        yield: 4,
        work: {
            PLANT: 8,
            TEND: 4,
            HARVEST: 8
        }
    },
    carrot: {
        name: 'Karotten',
        growth: 2880,
        tendDelay: 60,
        yield: 5,
        work: {
            PLANT: 10,
            TEND: 6,
            HARVEST: 12
        }
    },
    tomato: {
        name: 'Tomaten',
        growth: 4320,
        tendDelay: 90,
        yield: 7,
        work: {
            PLANT: 12,
            TEND: 10,
            HARVEST: 15
        }
    },
    potato: {
        name: 'Kartoffeln',
        growth: 5760,
        tendDelay: 120,
        yield: 8,
        work: {
            PLANT: 14,
            TEND: 8,
            HARVEST: 18
        }
    },
    pepper: {
        name: 'Paprika',
        growth: 5040,
        tendDelay: 90,
        yield: 6,
        work: {
            PLANT: 12,
            TEND: 9,
            HARVEST: 14
        }
    },
    spinach: {
        name: 'Spinat',
        growth: 2160,
        tendDelay: 30,
        yield: 5,
        work: {
            PLANT: 7,
            TEND: 5,
            HARVEST: 8
        }
    },
    cucumber: {
        name: 'Gurken',
        growth: 3960,
        tendDelay: 90,
        yield: 8,
        work: {
            PLANT: 12,
            TEND: 11,
            HARVEST: 14
        }
    },
    onion: {
        name: 'Zwiebeln',
        growth: 3600,
        tendDelay: 60,
        yield: 6,
        work: {
            PLANT: 9,
            TEND: 5,
            HARVEST: 12
        }
    },
    zucchini: {
        name: 'Zucchini',
        growth: 4680,
        tendDelay: 120,
        yield: 9,
        work: {
            PLANT: 13,
            TEND: 12,
            HARVEST: 17
        }
    },
    peas: {
        name: 'Erbsen',
        growth: 3240,
        tendDelay: 60,
        yield: 6,
        work: {
            PLANT: 9,
            TEND: 8,
            HARVEST: 11
        }
    },
    strawberry: {
        name: 'Erdbeeren',
        growth: 5400,
        tendDelay: 90,
        yield: 7,
        work: {
            PLANT: 12,
            TEND: 10,
            HARVEST: 16
        }
    }
};
export const PRODUCE_RELIEF_V1 = Object.freeze({
    lettuce: 18,
    radish: 20,
    carrot: 26,
    tomato: 23,
    potato: 38,
    pepper: 23,
    spinach: 22,
    cucumber: 17,
    onion: 22,
    zucchini: 24,
    peas: 34,
    strawberry: 21
});
export const GARDEN_RECIPES_V1 = Object.freeze({
    salad: Object.freeze({
        name: 'Gemischter Salat',
        ingredients: Object.freeze([
            'lettuce',
            'tomato',
            'cucumber'
        ])
    }),
    vegetablePan: Object.freeze({
        name: 'Gemüsepfanne',
        ingredients: Object.freeze([
            'pepper',
            'zucchini',
            'onion'
        ])
    }),
    potatoSoup: Object.freeze({
        name: 'Kartoffelsuppe',
        ingredients: Object.freeze([
            'potato',
            'carrot',
            'onion'
        ])
    }),
    peaStew: Object.freeze({
        name: 'Erbseneintopf',
        ingredients: Object.freeze([
            'peas',
            'carrot'
        ])
    }),
    spinachPotato: Object.freeze({
        name: 'Spinat mit Kartoffeln',
        ingredients: Object.freeze([
            'spinach',
            'potato'
        ])
    }),
    radishSalad: Object.freeze({
        name: 'Radieschensalat',
        ingredients: Object.freeze([
            'radish',
            'lettuce'
        ])
    })
});
export const GARDEN_RECIPES = Object.freeze({
    ...GARDEN_RECIPES_V1,
    tomatoOnion: Object.freeze({
        name: 'Tomaten-Zwiebel-Salat',
        ingredients: Object.freeze([
            'tomato',
            'onion'
        ])
    }),
    cucumberRadish: Object.freeze({
        name: 'Gurken-Radieschen-Salat',
        ingredients: Object.freeze([
            'cucumber',
            'radish'
        ])
    }),
    strawberrySalad: Object.freeze({
        name: 'Erdbeer-Blattsalat',
        ingredients: Object.freeze([
            'strawberry',
            'lettuce'
        ])
    }),
    zucchiniTomato: Object.freeze({
        name: 'Zucchini-Tomaten-Pfanne',
        ingredients: Object.freeze([
            'zucchini',
            'tomato'
        ])
    }),
    peaSpinach: Object.freeze({
        name: 'Erbsen-Spinat-Bowl',
        ingredients: Object.freeze([
            'peas',
            'spinach'
        ])
    }),
    pepperOnion: Object.freeze({
        name: 'Paprika-Zwiebel-Pfanne',
        ingredients: Object.freeze([
            'pepper',
            'onion'
        ])
    })
});
export const GARDEN_COOK_TIMES = Object.freeze({
    salad: [
        6,
        0
    ],
    vegetablePan: [
        5,
        10
    ],
    potatoSoup: [
        6,
        15
    ],
    peaStew: [
        5,
        15
    ],
    spinachPotato: [
        5,
        12
    ],
    radishSalad: [
        4,
        0
    ],
    tomatoOnion: [
        4,
        0
    ],
    cucumberRadish: [
        4,
        0
    ],
    strawberrySalad: [
        5,
        0
    ],
    zucchiniTomato: [
        5,
        9
    ],
    peaSpinach: [
        4,
        8
    ],
    pepperOnion: [
        5,
        9
    ]
});
export const cookingPhase = (u)=>u.workedMinutes < GARDEN_COOK_TIMES[u.recipeId][0] ? 'PREPARE' : 'COOK';
export function unreservedProduce(g) {
    const produce = g.produce ? {
        ...g.produce
    } : undefined;
    let stored = g.stored;
    const u = g.cooking?.session;
    if (u && produce) for (const id of GARDEN_RECIPES[u.recipeId].ingredients){
        const n = (produce[id] ?? 0) - 1;
        if (n > 0) produce[id] = n;
        else delete produce[id];
        stored--;
    }
    return {
        produce,
        stored
    };
}
const validRecipe = (v)=>typeof v === 'string' && Object.hasOwn(GARDEN_RECIPES, v);
export const gardenRecipeRelief = (id)=>GARDEN_RECIPES[id].ingredients.reduce((n, c)=>n + PRODUCE_RELIEF_V1[c], 0);
export function availableGardenRecipes(g, hunger) {
    if (!g.produce || hunger < 65) return [];
    return Object.keys(GARDEN_RECIPES).filter((id)=>{
        const ingredients = GARDEN_RECIPES[id].ingredients;
        return g.stored - ingredients.length >= 2 && gardenRecipeRelief(id) <= hunger && ingredients.every((c)=>(g.produce[c] ?? 0) >= 1);
    }).sort((a, b)=>gardenRecipeRelief(b) - gardenRecipeRelief(a) || a.localeCompare(b, 'en'));
}
export function chooseGardenRecipe(g, hunger, actorId, canUse = ()=>true) {
    const recent = g.records.filter((r)=>r.type === 'ATE' && r.actorId === actorId).slice(-3);
    const score = (id)=>gardenRecipeRelief(id) - recent.filter((r)=>r.recipeId === id).length * 22;
    return availableGardenRecipes(g, hunger).filter(canUse).sort((a, b)=>score(b) - score(a) || a.localeCompare(b, 'en'))[0];
}
function updateProduce(stock, r) {
    if (![
        'STORED',
        'ATE',
        'SEED_SAVED',
        'EXPORTED'
    ].includes(r.type)) return;
    if (r.recipeId !== undefined) {
        if (r.type !== 'ATE' || !validRecipe(r.recipeId) || r.cropId !== undefined || r.quantity !== GARDEN_RECIPES[r.recipeId].ingredients.length) fail('GARDEN_RECIPE_RECEIPT_INVALID');
        for (const id of GARDEN_RECIPES[r.recipeId].ingredients){
            const next = (stock[id] ?? 0) - 1;
            if (!int(next)) fail('GARDEN_PRODUCE_BALANCE_INVALID');
            if (next === 0) delete stock[id];
            else stock[id] = next;
        }
        return;
    }
    if (!r.cropId) fail('GARDEN_PRODUCE_ID_MISSING');
    const id = r.cropId;
    const next = (stock[id] ?? 0) + (r.type === 'STORED' ? r.quantity : -r.quantity);
    if (!int(next)) fail('GARDEN_PRODUCE_BALANCE_INVALID');
    if (next === 0) delete stock[id];
    else stock[id] = next;
}
function chooseProduce(g, actorId, seed = false) {
    if (!g.produce) return undefined;
    const recent = g.records.filter((r)=>r.type === 'ATE' && r.actorId === actorId).slice(-3);
    return Object.keys(g.produce).filter((id)=>(g.produce[id] ?? 0) > 0).sort((a, b)=>{
        const score = (id)=>seed ? (g.produce[id] ?? 0) * 10 - PRODUCE_RELIEF_V1[id] : PRODUCE_RELIEF_V1[id] - recent.filter((r)=>r.cropId === id).length * 12;
        return score(b) - score(a) || a.localeCompare(b, 'en');
    })[0];
}
const LEGACY_CROP = {
    name: 'Gemüse',
    growth: GARDEN_GROWTH_MINUTES,
    tendDelay: GARDEN_TEND_DELAY_MINUTES,
    yield: GARDEN_YIELD,
    work: GARDEN_WORK_MINUTES
};
const ROTATIONS = {
    A: [
        'lettuce',
        'carrot',
        'pepper'
    ],
    B: [
        'radish',
        'tomato',
        'potato'
    ]
};
export const gardenCropId = (p, previous = false)=>p.cropCycle === 'adaptive' ? p.selectedCrop : p.cropCycle ? ROTATIONS[p.cropCycle][(p.harvested + (previous ? 2 : 0)) % 3] : undefined;
export const gardenCrop = (p, previous = false)=>{
    const id = gardenCropId(p, previous);
    return id ? GARDEN_CROPS[id] : LEGACY_CROP;
};
const validCrop = (v)=>typeof v === 'string' && Object.hasOwn(GARDEN_CROPS, v);
export function selectGardenCrop(p, plots, foodUnits, recent = [], allowed, stock) {
    const urgent = foodUnits < 12;
    const other = new Set(plots.filter((q)=>q.id !== p.id).map((q)=>gardenCropId(q)).filter(Boolean));
    const counts = new Map();
    for (const r of recent.filter((r)=>r.type === 'PLANTED').slice(-12))if (r.cropId) counts.set(r.cropId, (counts.get(r.cropId) ?? 0) + 1);
    const score = (id)=>{
        const c = GARDEN_CROPS[id];
        const labor = c.work.PLANT + c.work.TEND + c.work.HARVEST;
        return (urgent ? 160 - Math.floor(c.growth / 30) + c.yield * 3 : c.yield * 18 - Math.floor(c.growth / 240) - labor) - (id === p.selectedCrop ? 80 : 0) - (other.has(id) ? 80 : 0) - (counts.get(id) ?? 0) * 35 - (stock ? Math.min(6, stock[id] ?? 0) * 18 : 0);
    };
    return (allowed ?? Object.keys(GARDEN_CROPS)).filter((id)=>!urgent || GARDEN_CROPS[id].growth <= 2880 || !!allowed && !allowed.some((c)=>GARDEN_CROPS[c].growth <= 2880)).sort((a, b)=>score(b) - score(a) || a.localeCompare(b, 'en'))[0];
}
const MAX_YIELD = Math.max(GARDEN_YIELD, ...Object.values(GARDEN_CROPS).map((c)=>c.yield));
export const GARDEN_ARCHIVE_AT = 384;
export const GARDEN_ARCHIVE_BATCH = 256;
export const GARDEN_EXPORT_MAX_UNITS_V1 = 4;
export const GARDEN_DAILY_EXPORT_CAP_V1 = 8;
export const gardenRecordCount = (g)=>(g.archived?.count ?? 0) + g.records.length;
export const gardenFreeSeeds = (g)=>g.seeds - (g.advanced ? gardenJobs(g).filter((j)=>j.phase === 'PLANT').length : 0);
export function gardenGenericFree(g) {
    return g.seeds - Object.values(g.advanced?.seedStock ?? {}).reduce((a, b)=>a + b, 0) - gardenJobs(g).filter((j)=>j.seedKind === 'generic' && j.phase === 'PLANT').length;
}
export function gardenTypedFree(g, id) {
    return (g.advanced?.seedStock[id] ?? 0) - gardenJobs(g).filter((j)=>j.phase === 'PLANT' && j.seedKind === 'typed' && j.selectedCrop === id).length;
}
function putJob(g, j) {
    if (g.advanced) {
        g.advanced.jobs = g.advanced.jobs.filter((x)=>x.plotId !== j.plotId);
        g.advanced.jobs.push(j);
        g.advanced.jobs.sort((a, b)=>a.plotId.localeCompare(b.plotId));
    } else g.job = j;
}
function dropJob(g, id) {
    if (g.advanced) g.advanced.jobs = g.advanced.jobs.filter((j)=>j.plotId !== id);
    else g.job = null;
}
const fail = (code)=>{
    throw new WorldError(code, code);
};
const int = (v, min = 0, max = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const exact = (v, k)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === k.length && Object.keys(v).every((key)=>k.includes(key));
const near = (a, b)=>Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
export function effectiveGardenGrowthMinutes(p, opts) {
    const base = gardenCrop(p).growth;
    if (opts?.weatherRuleVersion === 1 && p.plantedAt !== null) {
        const factor = evaluateSeasonWeather(p.plantedAt, {
            seed: opts.seed ?? 17
        }).gardenGrowthFactor;
        return Math.max(360, Math.round(base / factor));
    }
    return base;
}
const ready = (p, minute, opts)=>p.plantedAt !== null && p.tendedAt !== null && minute >= p.plantedAt + effectiveGardenGrowthMinutes(p, opts);
export function gardenPlotPhase(p, minute, seeds, opts) {
    if (p.plantedAt === null) return seeds > 0 ? 'PLANT' : null;
    if (p.tendedAt === null) return minute >= p.plantedAt + gardenCrop(p).tendDelay ? 'TEND' : null;
    return ready(p, minute, opts) ? 'HARVEST' : null;
}
function eligible(s, id) {
    const p = s.localSpace?.positions[id], person = s.people[id];
    return !!person && person.kind === 'NPC' && !!p?.tile && !p.goal && !s.scheduler.agents[id]?.transit && s.water?.task?.actorId !== id && s.life?.schemaVersion === 2 && s.life.supply.task?.actorId !== id && s.livelihood?.active?.actorId !== id && s.houseCare?.session?.personId !== id;
}
function standing(s, id, target, contextId) {
    const p = s.localSpace?.positions[id];
    return eligible(s, id) && !!p?.tile && near(p.tile, target) && s.people[id].contextId === contextId;
}
function kitchenPresent(s, id) {
    const c = careNeeds(s, id), a = s.scheduler.agents[id], g = s.garden;
    return !!s.life && standing(s, id, s.life.fridge, s.life.fridge.contextId) && !cottageMember(s, id) && !gardenActorJob(g, id) && equipmentState(s)?.job?.actorId !== id && (!c || c.bladder < 85 && c.hygiene > 43) && (!a?.activity || a.activity === 'WAIT') && !runningAction(s, id) && !contactBusy(s, id) && !workshopOnDuty(s, id) && !marketOnDuty(s.localMarket, id, s.simMinute) && s.civicGreen?.job?.actorId !== id && s.construction?.project?.workerId !== id && !Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === id) && !Object.values(s.furnishings?.orders ?? {}).some((o)=>o.use?.actorId === id);
}
export function prepareGardenAction(s, a) {
    if (a.type === 'GARDEN_OPEN') {
        if (!exact(a, [
            'type',
            'actorId',
            'plots',
            ...a.trackProduce !== undefined ? [
                'trackProduce'
            ] : []
        ]) || a.trackProduce !== undefined && a.trackProduce !== true || a.actorId !== 'world' || s.garden || s.localSpace?.config.schemaVersion !== 9 || s.life?.schemaVersion !== 2 || !Array.isArray(a.plots) || a.plots.length !== 2) fail('GARDEN_OPEN_INVALID');
        const seen = new Set();
        for (const p of a.plots){
            if (!exact(p, [
                'id',
                'x',
                'y',
                'contextId',
                ...p.cropCycle !== undefined ? [
                    'cropCycle'
                ] : []
            ]) || p.cropCycle !== undefined && p.cropCycle !== 'adaptive' && p.cropCycle !== (p.id === 'y-garden-1' ? 'A' : 'B') || !/^y-garden-[12]$/.test(p.id) || seen.has(p.id) || !int(p.x, 1, 78) || !int(p.y, 34, 43) || p.contextId !== 'park' || s.localSpace.config.blocked.some((t)=>t.x === p.x && t.y === p.y) || !s.localSpace.config.zones.some((z)=>z.contextId === 'park' && p.x >= z.x && p.y >= z.y && p.x < z.x + z.w && p.y < z.y + z.h)) fail('GARDEN_PLOT_INVALID');
            seen.add(p.id);
        }
        if (a.trackProduce && a.plots.some((p)=>p.cropCycle !== 'adaptive')) fail('GARDEN_PRODUCE_REQUIRES_ADAPTIVE');
        const state = {
            schemaVersion: 1,
            openedAt: s.simMinute,
            initialSeeds: GARDEN_START_SEEDS,
            seeds: GARDEN_START_SEEDS,
            plots: a.plots.map((p)=>({
                    ...p,
                    plantedAt: null,
                    tendedAt: null,
                    harvested: 0
                })).sort((a, b)=>a.id.localeCompare(b.id)),
            job: null,
            harvested: 0,
            stored: 0,
            consumed: 0,
            records: [],
            ...a.trackProduce ? {
                produce: {}
            } : {}
        };
        return {
            type: 'GardenOpenedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                state
            }
        };
    }
    if (!s.garden) fail('GARDEN_NOT_OPEN');
    const g = s.garden;
    if (a.type === 'GARDEN_ADD_PLOT') {
        const l = s.localSpace.config, pl = a.plot;
        if (!exact(a, [
            'type',
            'actorId',
            'plot'
        ]) || a.actorId !== 'world' || !g.produce || g.plots.length >= 16 || !pl || !exact(pl, [
            'id',
            'x',
            'y',
            'contextId'
        ]) || pl.id !== `y-garden-${g.plots.length + 1}` || pl.contextId !== 'park' || !int(pl.x, 1, Math.max(78, l.width - 2)) || !int(pl.y, 1, Math.max(43, l.height - 2)) || g.plots.some((p)=>p.x === pl.x && p.y === pl.y) || l.blocked.some((t)=>t.x === pl.x && t.y === pl.y) || (l.privateRooms ?? []).some((r)=>pl.x >= r.x && pl.x < r.x + r.w && pl.y >= r.y && pl.y < r.y + r.h) || !l.zones.some((z)=>z.contextId === 'park' && pl.x >= z.x && pl.y >= z.y && pl.x < z.x + z.w && pl.y < z.y + z.h)) fail('GARDEN_PLOT_INVALID');
        return {
            type: 'GardenPlotAddedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                plot: {
                    id: pl.id,
                    x: pl.x,
                    y: pl.y,
                    contextId: 'park',
                    cropCycle: 'adaptive',
                    plantedAt: null,
                    tendedAt: null,
                    harvested: 0
                }
            }
        };
    }
    if (a.type === 'GARDEN_ADVANCED_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !g.produce || g.advanced || g.job) fail('GARDEN_ADVANCED_ENABLE_INVALID');
        const seedStock = {};
        const starter = [
            'lettuce',
            'radish',
            'carrot'
        ];
        for(let i = 0; i < Math.min(3, g.seeds); i++)seedStock[starter[i]] = 1;
        return {
            type: 'GardenAdvancedEnabledV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                seedStock
            }
        };
    }
    if (a.type === 'GARDEN_COOK_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !g.produce || g.cooking) fail('GARDEN_COOK_ENABLE_INVALID');
        return {
            type: 'GardenCookingEnabledV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {}
        };
    }
    if (a.type === 'GARDEN_WEATHER_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || g.weatherRuleVersion !== undefined) fail('GARDEN_WEATHER_ENABLE_INVALID');
        return {
            type: 'GardenWeatherEnabledV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                weatherRuleVersion: 1
            }
        };
    }
    if (a.type === 'GARDEN_ARCHIVE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || g.records.length < GARDEN_ARCHIVE_AT) fail('GARDEN_ARCHIVE_NOT_READY');
        const minPending = Math.min(...Object.values(s.cognition?.intentLedger?.pending ?? {}).filter((x)=>x.kind === 'GARDEN').map((x)=>x.gardenSeenAt));
        const n = Math.min(GARDEN_ARCHIVE_BATCH, Math.max(0, minPending - (g.archived?.count ?? 0)));
        if (n <= 0) fail('GARDEN_ARCHIVE_PENDING_INTENT');
        const removed = g.records.slice(0, n);
        const previous = g.archived ?? {
            count: 0,
            lastMinute: g.openedAt,
            planted: 0,
            picked: 0,
            stored: 0,
            ate: 0,
            saved: 0
        };
        const archived = {
            ...previous,
            count: previous.count + n,
            lastMinute: removed.at(-1).minute
        };
        if (g.produce) archived.produce = {
            ...previous.produce
        };
        for (const r of removed){
            if (archived.produce) updateProduce(archived.produce, r);
            if (r.type === 'PLANTED') archived.planted++;
            if (r.type === 'PICKED') {
                if (r.cropId || archived.harvestedUnits !== undefined) archived.harvestedUnits = (archived.harvestedUnits ?? archived.picked * GARDEN_YIELD) + r.quantity;
                archived.picked++;
            }
            if (r.type === 'STORED') archived.stored += r.quantity;
            if (r.type === 'ATE') {
                archived.ate += r.quantity;
                if (r.recipeId) archived.cookedExtra = (archived.cookedExtra ?? 0) + r.quantity - 1;
            }
            if (r.type === 'SEED_SAVED') archived.saved++;
            if (r.type === 'EXPORTED') archived.exported = (archived.exported ?? 0) + r.quantity;
        }
        return {
            type: 'GardenHistoryArchivedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                removeCount: n,
                archived
            }
        };
    }
    if (g.records.length >= 512) fail('GARDEN_HISTORY_FULL');
    if (!s.people[a.actorId] || s.people[a.actorId].kind !== 'NPC') fail('GARDEN_ACTOR_UNKNOWN');
    if (a.type === 'GARDEN_COOK_START' || a.type === 'GARDEN_COOK_STEP' || a.type === 'GARDEN_COOK_CANCEL') {
        if (!g.cooking) fail('GARDEN_COOK_UNAVAILABLE');
        const u = g.cooking.session, now = s.simMinute, id = a.actorId;
        const emit = (session, reason)=>({
                type: 'GardenCookingChangedV1',
                actorId: id,
                affectedIds: [
                    id
                ],
                visibility: 'INTERNAL',
                payload: {
                    action: clone(a),
                    session,
                    reason
                }
            });
        if (a.type === 'GARDEN_COOK_START') {
            if (!exact(a, [
                'type',
                'actorId',
                'recipeId'
            ]) || u || !validRecipe(a.recipeId) || equipmentState(s)?.job?.equipment === 'stove' || !equipmentAvailable(s, 'stove', GARDEN_COOK_TIMES[a.recipeId][1]) || !kitchenPresent(s, id) || !availableGardenRecipes(g, lifeHunger(s, id) ?? 0).includes(a.recipeId)) fail('GARDEN_COOK_UNAVAILABLE');
            return emit({
                actorId: id,
                recipeId: a.recipeId,
                tile: clone(s.localSpace.positions[id].tile),
                startedAt: now,
                lastAt: now,
                workedMinutes: 0
            }, 'STARTED');
        }
        if (!exact(a, [
            'type',
            'actorId'
        ]) || !u || u.actorId !== id) return fail('GARDEN_COOK_UNAVAILABLE');
        if (a.type === 'GARDEN_COOK_CANCEL') return emit(null, 'CANCELLED');
        if (now === u.lastAt) fail('GARDEN_COOK_DUPLICATE_MINUTE');
        const tile = s.localSpace?.positions[id]?.tile;
        if (now !== u.lastAt + 1 || !kitchenPresent(s, id) || tile?.x !== u.tile.x || tile?.y !== u.tile.y) return emit(null, 'INTERRUPTED');
        const workedMinutes = u.workedMinutes + 1;
        const [prep, cook] = GARDEN_COOK_TIMES[u.recipeId];
        if (workedMinutes > prep && !equipmentAvailable(s, 'stove', 1)) return emit(null, 'INTERRUPTED');
        if (workedMinutes < prep + cook) return emit({
            ...u,
            lastAt: now,
            workedMinutes
        }, 'WORKED');
        return {
            type: 'GardenChangedV1',
            actorId: id,
            affectedIds: [
                id
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                record: {
                    id: `garden-${s.version + 1}`,
                    type: 'ATE',
                    actorId: id,
                    plotId: null,
                    minute: now,
                    quantity: GARDEN_RECIPES[u.recipeId].ingredients.length,
                    recipeId: u.recipeId
                },
                hunger: Math.max(0, (lifeHunger(s, id) ?? 0) - gardenRecipeRelief(u.recipeId))
            }
        };
    }
    const free = unreservedProduce(g);
    const actorJob = gardenActorJob(g, a.actorId);
    if (a.type === 'GARDEN_EXPORT') {
        const f = s.founderAuthority;
        if (!f?.founderIds.includes(a.actorId)) fail('FOUNDER_REQUIRED');
        if ((f.mandates[a.actorId]?.EXTERNAL_WORK ?? -1) <= s.simMinute) fail('FOUNDER_MANDATE_REQUIRED');
        const today = Math.floor(s.simMinute / 1440);
        const exportedToday = g.records.filter((r)=>r.type === 'EXPORTED' && Math.floor(r.minute / 1440) === today).reduce((n, r)=>n + r.quantity, 0);
        if (!exact(a, [
            'type',
            'actorId',
            'cropId',
            'quantity'
        ]) || !validCrop(a.cropId) || !int(a.quantity, 1, GARDEN_EXPORT_MAX_UNITS_V1) || g.weatherRuleVersion === 1 && exportedToday + a.quantity > GARDEN_DAILY_EXPORT_CAP_V1 || !s.household || !g.produce || !kitchenPresent(s, a.actorId) || g.cooking?.session?.actorId === a.actorId || (free.produce?.[a.cropId] ?? 0) < a.quantity || free.stored < a.quantity) fail('GARDEN_EXPORT_UNAVAILABLE');
        return {
            type: 'GardenExportedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                record: {
                    id: `garden-${s.version + 1}`,
                    type: 'EXPORTED',
                    actorId: a.actorId,
                    plotId: null,
                    minute: s.simMinute,
                    quantity: a.quantity,
                    cropId: a.cropId
                },
                incomeCents: a.quantity * GARDEN_EXPORT_UNIT_CENTS_V1
            }
        };
    }
    if (a.type === 'GARDEN_ASSIGN') {
        if (toolBusy(s, a.actorId)) fail('GARDEN_ASSIGN_UNAVAILABLE');
        const found = g.plots.find((x)=>x.id === a.plotId);
        if (!found) fail('GARDEN_PLOT_UNKNOWN');
        const p = found;
        if (g.cooking?.session?.actorId === a.actorId || !exact(a, [
            'type',
            'actorId',
            'plotId'
        ]) || !eligible(s, a.actorId) || (lifeHunger(s, a.actorId) ?? 0) >= FOOD_POLICY_THRESHOLD_V1) fail('GARDEN_ASSIGN_UNAVAILABLE');
        if (actorJob || g.advanced && (runningAction(s, a.actorId) || contactBusy(s, a.actorId) || workshopOnDuty(s, a.actorId) || marketOnDuty(s.localMarket, a.actorId, s.simMinute) || s.civicGreen?.job?.actorId === a.actorId || s.construction?.project?.workerId === a.actorId || Object.values(s.furnishings?.orders ?? {}).some((o)=>o.use?.actorId === a.actorId))) fail('GARDEN_ASSIGN_UNAVAILABLE');
        const existing = g.advanced ? gardenPlotJob(g, p.id) : g.job;
        if (existing) {
            if (existing.plotId !== a.plotId || existing.phase !== 'DELIVER' || existing.actorId !== null) fail('GARDEN_ASSIGN_UNAVAILABLE');
            return {
                type: 'GardenAssignedV1',
                actorId: a.actorId,
                affectedIds: [
                    a.actorId
                ],
                visibility: 'INTERNAL',
                payload: {
                    job: {
                        actorId: a.actorId,
                        plotId: p.id,
                        phase: 'DELIVER',
                        assignedAt: s.simMinute,
                        carried: existing.carried,
                        workedMinutes: 0,
                        observedAt: null
                    }
                }
            };
        }
        const weatherOpts = g.weatherRuleVersion ? {
            weatherRuleVersion: g.weatherRuleVersion,
            seed: s.personalities.generationSeed
        } : undefined;
        const phase = gardenPlotPhase(p, s.simMinute, gardenFreeSeeds(g), weatherOpts);
        if (!phase) fail('GARDEN_WORK_NOT_READY');
        const typed = g.advanced ? Object.keys(g.advanced.seedStock).filter((id)=>gardenTypedFree(g, id) > 0) : [];
        const selectedCrop = phase === 'PLANT' && p.cropCycle === 'adaptive' ? selectGardenCrop(p, g.plots, g.stored + Object.values(s.life.fridge.stock ?? {}).reduce((n, v)=>n + v, 0), g.records, typed.length ? typed : undefined, g.advanced ? g.produce : undefined) : undefined;
        return {
            type: 'GardenAssignedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                job: {
                    actorId: a.actorId,
                    plotId: p.id,
                    phase,
                    assignedAt: s.simMinute,
                    carried: 0,
                    workedMinutes: 0,
                    observedAt: null,
                    ...selectedCrop ? {
                        selectedCrop
                    } : {},
                    ...g.advanced && phase === 'PLANT' ? {
                        seedKind: typed.length ? 'typed' : 'generic'
                    } : {}
                }
            }
        };
    }
    if (a.type === 'GARDEN_HANDOVER') {
        if (!exact(a, [
            'type',
            'actorId',
            'recipientId'
        ]) || !actorJob || actorJob.phase !== 'DELIVER' || a.recipientId === a.actorId || g.advanced && (!!gardenActorJob(g, a.recipientId) || g.cooking?.session?.actorId === a.recipientId) || !s.people[a.recipientId] || s.people[a.recipientId].kind !== 'NPC' || !eligible(s, a.recipientId) || (lifeHunger(s, a.recipientId) ?? 0) >= FOOD_POLICY_THRESHOLD_V1) fail('GARDEN_HANDOVER_UNAVAILABLE');
        const posA = s.localSpace?.positions[a.actorId], posB = s.localSpace?.positions[a.recipientId];
        if (!posA?.tile || !posB?.tile || s.people[a.actorId].contextId !== s.people[a.recipientId].contextId || !near(posA.tile, posB.tile)) fail('GARDEN_HANDOVER_NOT_TOGETHER');
        return {
            type: 'GardenChangedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId,
                a.recipientId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                recipientId: a.recipientId,
                record: {
                    id: `garden-${s.version + 1}`,
                    type: 'HANDOVER',
                    actorId: a.actorId,
                    plotId: actorJob.plotId,
                    minute: s.simMinute,
                    quantity: actorJob.carried
                }
            }
        };
    }
    if (a.type === 'GARDEN_SAVE_SEED') {
        if (g.cooking?.session?.actorId === a.actorId || !exact(a, [
            'type',
            'actorId'
        ]) || (g.advanced ? actorJob : g.job) || g.seeds >= GARDEN_START_SEEDS || free.stored < 2 || !s.life || !eligible(s, a.actorId) || !standing(s, a.actorId, s.life.fridge, s.life.fridge.contextId) || (lifeHunger(s, a.actorId) ?? 0) >= FOOD_POLICY_THRESHOLD_V1) fail('GARDEN_SEED_SAVING_UNAVAILABLE');
        const cropId = chooseProduce({
            ...g,
            ...free
        }, a.actorId, true);
        return {
            type: 'GardenChangedV2',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                record: {
                    id: `garden-${s.version + 1}`,
                    type: 'SEED_SAVED',
                    actorId: a.actorId,
                    plotId: null,
                    minute: s.simMinute,
                    quantity: 1,
                    ...cropId ? {
                        cropId
                    } : {}
                }
            }
        };
    }
    if (a.type === 'GARDEN_COOK_EAT') {
        const hunger = lifeHunger(s, a.actorId) ?? 0;
        if (g.cooking || !exact(a, [
            'type',
            'actorId',
            'recipeId'
        ]) || !validRecipe(a.recipeId) || cottageMember(s, a.actorId) || !!actorJob || !s.life || !standing(s, a.actorId, s.life.fridge, s.life.fridge.contextId) || !availableGardenRecipes(g, hunger).includes(a.recipeId)) fail('GARDEN_MEAL_UNAVAILABLE');
        return {
            type: 'GardenChangedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                record: {
                    id: `garden-${s.version + 1}`,
                    type: 'ATE',
                    actorId: a.actorId,
                    plotId: null,
                    minute: s.simMinute,
                    quantity: GARDEN_RECIPES[a.recipeId].ingredients.length,
                    recipeId: a.recipeId
                },
                hunger: hunger - gardenRecipeRelief(a.recipeId)
            }
        };
    }
    if (a.type === 'GARDEN_EAT') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || cottageMember(s, a.actorId) || free.stored < 1 || g.cooking?.session?.actorId === a.actorId || !s.life || !eligible(s, a.actorId) || !standing(s, a.actorId, s.life.fridge, s.life.fridge.contextId) || (lifeHunger(s, a.actorId) ?? 0) < 40) fail('GARDEN_MEAL_UNAVAILABLE');
        const cropId = chooseProduce({
            ...g,
            ...free
        }, a.actorId);
        const hunger = Math.max(0, (lifeHunger(s, a.actorId) ?? 0) - (cropId ? PRODUCE_RELIEF_V1[cropId] : GARDEN_FOOD_RELIEF));
        return {
            type: 'GardenChangedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                record: {
                    id: `garden-${s.version + 1}`,
                    type: 'ATE',
                    actorId: a.actorId,
                    plotId: null,
                    minute: s.simMinute,
                    quantity: 1,
                    ...cropId ? {
                        cropId
                    } : {}
                },
                hunger
            }
        };
    }
    if (!exact(a, [
        'type',
        'actorId'
    ]) || !actorJob) fail('GARDEN_JOB_UNAVAILABLE');
    const job = actorJob, p = g.plots.find((x)=>x.id === job.plotId);
    let type = 'RELEASED', quantity = 0;
    let wear = null;
    if (a.type === 'GARDEN_RELEASE') {
        if (s.simMinute - job.assignedAt < 180 && (lifeHunger(s, a.actorId) ?? 0) < FOOD_POLICY_THRESHOLD_V1) fail('GARDEN_RELEASE_NOT_DUE');
        type = 'RELEASED';
        quantity = job.carried;
    } else if (a.type === 'GARDEN_STEP') {
        if (job.phase === 'DELIVER') {
            if (!s.life || job.carried !== gardenCrop(p, true).yield || !standing(s, a.actorId, s.life.fridge, s.life.fridge.contextId)) fail('GARDEN_DELIVERY_NOT_AT_KITCHEN');
            type = 'STORED';
            quantity = job.carried;
        } else {
            if (!standing(s, a.actorId, p, 'park')) fail('GARDEN_NOT_AT_PLOT');
            if (job.observedAt === s.simMinute) fail('GARDEN_DUPLICATE_WORK_MINUTE');
            const credited = job.observedAt === s.simMinute - 1;
            wear = credited ? gardenTool(s, a.actorId, job.phase) : null;
            const increment = credited ? Math.min(wear ? 2 : 1, gardenCrop(p).work[job.phase] - job.workedMinutes) : 0;
            const total = job.workedMinutes + increment;
            if (total < gardenCrop(p).work[job.phase]) {
                return {
                    type: 'GardenChangedV1',
                    actorId: a.actorId,
                    affectedIds: [
                        a.actorId
                    ],
                    visibility: 'INTERNAL',
                    payload: {
                        action: clone(a),
                        record: {
                            id: `garden-${s.version + 1}`,
                            type: 'WORKED',
                            actorId: a.actorId,
                            plotId: job.plotId,
                            minute: s.simMinute,
                            quantity: increment
                        },
                        ...wear ? {
                            wear
                        } : {}
                    }
                };
            }
            if (job.phase === 'PLANT') {
                if (p.plantedAt !== null || g.seeds < 1) fail('GARDEN_NO_SEEDS');
                type = 'PLANTED';
                quantity = 1;
            } else if (job.phase === 'TEND') {
                if (gardenPlotPhase(p, s.simMinute, g.seeds, g.weatherRuleVersion ? {
                    weatherRuleVersion: g.weatherRuleVersion,
                    seed: s.personalities.generationSeed
                } : undefined) !== 'TEND') fail('GARDEN_NOT_READY_TO_TEND');
                type = 'TENDED';
            } else {
                if (!ready(p, s.simMinute, g.weatherRuleVersion ? {
                    weatherRuleVersion: g.weatherRuleVersion,
                    seed: s.personalities.generationSeed
                } : undefined)) fail('GARDEN_NOT_RIPE');
                type = 'PICKED';
                quantity = gardenCrop(p).yield;
            }
        }
    } else fail('GARDEN_INVALID_ACTION');
    const cropId = [
        'PLANTED',
        'TENDED',
        'PICKED',
        'STORED'
    ].includes(type) ? gardenCropId(p, type === 'STORED') : undefined;
    return {
        type: 'GardenChangedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'INTERNAL',
        payload: {
            action: clone(a),
            record: {
                id: `garden-${s.version + 1}`,
                type,
                actorId: a.actorId,
                plotId: job.plotId,
                minute: s.simMinute,
                quantity,
                ...cropId ? {
                    cropId
                } : {}
            },
            ...wear ? {
                wear
            } : {}
        }
    };
}
export function applyGardenEvent(s, type, p) {
    if (type === 'GardenOpenedV1') {
        s.garden = clone(p.state);
        return;
    }
    const g = s.garden;
    if (type === 'GardenAdvancedEnabledV1') {
        g.advanced = {
            jobs: [],
            seedStock: clone(p.seedStock)
        };
        return;
    }
    if (type === 'GardenCookingEnabledV1') {
        g.cooking = {
            session: null
        };
        return;
    }
    if (type === 'GardenWeatherEnabledV1') {
        g.weatherRuleVersion = 1;
        return;
    }
    if (type === 'GardenPlotAddedV1') {
        g.plots.push(clone(p.plot));
        return;
    }
    if (type === 'GardenCookingChangedV1') {
        const u = g.cooking.session;
        if (p.reason === 'WORKED' && u && u.workedMinutes >= GARDEN_COOK_TIMES[u.recipeId][0]) equipmentWear(s, 'stove');
        g.cooking.session = clone(p.session);
        return;
    }
    if (type === 'GardenAssignedV1') {
        const j = clone(p.job);
        putJob(g, j);
        if (j.selectedCrop) g.plots.find((x)=>x.id === j.plotId).selectedCrop = j.selectedCrop;
        return;
    }
    if (type === 'GardenHistoryArchivedV1') {
        g.records.splice(0, p.removeCount);
        g.archived = clone(p.archived);
        return;
    }
    if (p.wear) applyToolWear(s, p.wear);
    const r = p.record, plot = g.plots.find((x)=>x.id === r.plotId), job = r.plotId ? gardenPlotJob(g, r.plotId) : undefined;
    if (r.type === 'WORKED') {
        job.workedMinutes += r.quantity;
        job.observedAt = r.minute;
    } else if (r.type === 'PLANTED') {
        g.seeds--;
        if (g.advanced && job.seedKind === 'typed') {
            const id = job.selectedCrop;
            const n = g.advanced.seedStock[id] - 1;
            if (n) g.advanced.seedStock[id] = n;
            else delete g.advanced.seedStock[id];
        }
        plot.plantedAt = r.minute;
        plot.tendedAt = null;
        dropJob(g, r.plotId);
    } else if (r.type === 'TENDED') {
        plot.tendedAt = r.minute;
        dropJob(g, r.plotId);
    } else if (r.type === 'PICKED') {
        plot.plantedAt = null;
        plot.tendedAt = null;
        plot.harvested++;
        g.harvested += r.quantity;
        job.phase = 'DELIVER';
        job.carried = r.quantity;
        job.workedMinutes = 0;
        job.observedAt = null;
    } else if (r.type === 'STORED') {
        g.stored += r.quantity;
        dropJob(g, r.plotId);
    } else if (r.type === 'RELEASED') {
        if (job?.phase === 'DELIVER') {
            job.actorId = null;
            job.observedAt = null;
        } else dropJob(g, r.plotId);
    } else if (r.type === 'HANDOVER') {
        job.actorId = p.recipientId;
        job.assignedAt = r.minute;
        job.observedAt = null;
    } else if (r.type === 'SEED_SAVED') {
        g.stored--;
        g.seeds++;
        if (g.advanced && r.cropId) g.advanced.seedStock[r.cropId] = (g.advanced.seedStock[r.cropId] ?? 0) + 1;
    } else if (r.type === 'EXPORTED') {
        g.stored -= r.quantity;
        s.household.balanceCents += p.incomeCents;
    } else if (r.type === 'ATE') {
        if (p.action?.type === 'GARDEN_COOK_STEP') {
            const u = g.cooking.session;
            if (u && u.workedMinutes >= GARDEN_COOK_TIMES[u.recipeId][0]) equipmentWear(s, 'stove');
            g.cooking.session = null;
        }
        g.stored -= r.quantity;
        g.consumed += r.quantity;
        s.life.residents[r.actorId].hungerBase = p.hunger;
        s.life.residents[r.actorId].atMinute = r.minute;
    }
    if (g.produce) updateProduce(g.produce, r);
    g.records.push(clone(r));
}
export function validateGarden(s) {
    const g = s.garden;
    if (!g) return;
    if (!s.life || s.life.schemaVersion !== 2 || s.localSpace?.config.schemaVersion !== 9 || !exact(g, [
        'schemaVersion',
        'openedAt',
        'initialSeeds',
        'seeds',
        'plots',
        'job',
        'harvested',
        'stored',
        'consumed',
        'records',
        ...g.archived ? [
            'archived'
        ] : [],
        ...g.produce !== undefined ? [
            'produce'
        ] : [],
        ...g.cooking !== undefined ? [
            'cooking'
        ] : [],
        ...g.advanced !== undefined ? [
            'advanced'
        ] : [],
        ...g.weatherRuleVersion !== undefined ? [
            'weatherRuleVersion'
        ] : []
    ]) || g.schemaVersion !== 1 || g.weatherRuleVersion !== undefined && g.weatherRuleVersion !== 1 || !int(g.openedAt, 0, s.simMinute) || g.initialSeeds !== GARDEN_START_SEEDS || !int(g.seeds, 0, GARDEN_START_SEEDS) || !Array.isArray(g.plots) || g.plots.length < 2 || g.plots.length > 16 || !Array.isArray(g.records) || g.records.length > 512 || !int(g.harvested) || !int(g.stored) || !int(g.consumed)) fail('GARDEN_STATE_INVALID');
    if (g.cooking !== undefined) {
        if (!g.produce || !exact(g.cooking, [
            'session'
        ])) fail('GARDEN_COOK_STATE_INVALID');
        const u = g.cooking.session;
        if (u !== null && (!exact(u, [
            'actorId',
            'recipeId',
            'tile',
            'startedAt',
            'lastAt',
            'workedMinutes'
        ]) || s.people[u.actorId]?.kind !== 'NPC' || !validRecipe(u.recipeId) || !exact(u.tile, [
            'x',
            'y'
        ]) || !int(u.tile.x) || !int(u.tile.y) || !near(u.tile, s.life.fridge) || !int(u.startedAt, g.openedAt, s.simMinute) || !int(u.lastAt, u.startedAt, s.simMinute) || !int(u.workedMinutes, 0, GARDEN_COOK_TIMES[u.recipeId][0] + GARDEN_COOK_TIMES[u.recipeId][1] - 1) || u.lastAt - u.startedAt !== u.workedMinutes || !GARDEN_RECIPES[u.recipeId].ingredients.every((id)=>(g.produce[id] ?? 0) > 0))) fail('GARDEN_COOK_STATE_INVALID');
    }
    const archived = g.archived;
    if (archived && (!exact(archived, [
        'count',
        'lastMinute',
        'planted',
        'picked',
        'stored',
        'ate',
        'saved',
        ...archived.harvestedUnits !== undefined ? [
            'harvestedUnits'
        ] : [],
        ...archived.produce !== undefined ? [
            'produce'
        ] : [],
        ...archived.cookedExtra !== undefined ? [
            'cookedExtra'
        ] : [],
        ...archived.exported !== undefined ? [
            'exported'
        ] : []
    ]) || !int(archived.count, 1) || !int(archived.lastMinute, g.openedAt, s.simMinute) || archived.harvestedUnits !== undefined && !int(archived.harvestedUnits, archived.picked * 3, archived.picked * MAX_YIELD) || !int(archived.planted) || !int(archived.picked) || !int(archived.stored) || !int(archived.ate) || !int(archived.saved) || archived.cookedExtra !== undefined && (!g.produce || !int(archived.cookedExtra, 1, Math.floor(archived.ate * 2 / 3))) || archived.exported !== undefined && (!g.produce || !int(archived.exported, 1, archived.stored)) || archived.planted + archived.picked + archived.ate - (archived.cookedExtra ?? 0) + archived.saved + Math.ceil((archived.exported ?? 0) / GARDEN_EXPORT_MAX_UNITS_V1) > archived.count)) fail('GARDEN_ARCHIVE_INVALID');
    for (const j of gardenJobs(g))if (!exact(j, [
        'actorId',
        'plotId',
        'phase',
        'assignedAt',
        'carried',
        'workedMinutes',
        'observedAt',
        ...j.selectedCrop !== undefined ? [
            'selectedCrop'
        ] : [],
        ...j.seedKind !== undefined ? [
            'seedKind'
        ] : []
    ]) || j.selectedCrop !== undefined && (!validCrop(j.selectedCrop) || g.plots.find((p)=>p.id === j.plotId)?.selectedCrop !== j.selectedCrop || j.phase !== 'PLANT') || j.actorId !== null && !s.people[j.actorId] || !g.plots.some((p)=>p.id === j.plotId) || ![
        'PLANT',
        'TEND',
        'HARVEST',
        'DELIVER'
    ].includes(j.phase) || !int(j.assignedAt, g.openedAt, s.simMinute) || !int(j.carried, 0, MAX_YIELD) || j.carried !== (j.phase === 'DELIVER' ? gardenCrop(g.plots.find((p)=>p.id === j.plotId), true).yield : 0) || !int(j.workedMinutes, 0, j.phase === 'DELIVER' ? 0 : gardenCrop(g.plots.find((p)=>p.id === j.plotId)).work[j.phase] - 1) || j.observedAt !== null && !int(j.observedAt, j.assignedAt, s.simMinute) || j.workedMinutes > 0 && j.observedAt === null) fail('GARDEN_JOB_INVALID');
    const validStock = (v)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([id, n])=>validCrop(id) && int(n, 1));
    if (g.advanced) {
        const jobs = g.advanced.jobs;
        if (!g.produce || g.job !== null || !exact(g.advanced, [
            'jobs',
            'seedStock'
        ]) || !Array.isArray(jobs) || !validStock(g.advanced.seedStock) || jobs.length > g.plots.length || new Set(jobs.map((j)=>j.plotId)).size !== jobs.length || new Set(jobs.filter((j)=>j.actorId !== null).map((j)=>j.actorId)).size !== jobs.filter((j)=>j.actorId !== null).length || gardenGenericFree(g) < 0 || gardenFreeSeeds(g) < 0 || Object.keys(g.advanced.seedStock).some((id)=>gardenTypedFree(g, id) < 0) || jobs.some((j)=>j.phase === 'PLANT' ? !j.selectedCrop || ![
                'typed',
                'generic'
            ].includes(j.seedKind ?? '') || j.seedKind === 'typed' && gardenTypedFree(g, j.selectedCrop) < 0 : j.seedKind !== undefined) || jobs.some((j)=>j.actorId === g.cooking?.session?.actorId)) fail('GARDEN_ADVANCED_INVALID');
    } else if (g.job?.seedKind !== undefined) fail('GARDEN_JOB_INVALID');
    if (g.produce !== undefined && (!validStock(g.produce) || g.plots.some((p)=>p.cropCycle !== 'adaptive') || !!archived && !validStock(archived.produce))) fail('GARDEN_PRODUCE_INVALID');
    if (g.produce === undefined && archived?.produce !== undefined) fail('GARDEN_PRODUCE_INVALID');
    const balance = {
        ...archived?.produce
    };
    const ids = new Set();
    let planted = 0, harvests = 0, ate = archived?.ate ?? 0, stored = archived?.stored ?? 0, saved = archived?.saved ?? 0, last = archived?.lastMinute ?? g.openedAt;
    for (const p of g.plots){
        if (!exact(p, [
            'id',
            'x',
            'y',
            'contextId',
            'plantedAt',
            'tendedAt',
            'harvested',
            ...p.cropCycle !== undefined ? [
                'cropCycle'
            ] : [],
            ...p.selectedCrop !== undefined ? [
                'selectedCrop'
            ] : []
        ]) || p.selectedCrop !== undefined && (!validCrop(p.selectedCrop) || p.cropCycle !== 'adaptive') || p.cropCycle === 'adaptive' && (p.plantedAt !== null || p.harvested > 0) && !validCrop(p.selectedCrop) || ids.has(p.id) || p.cropCycle !== undefined && p.cropCycle !== 'adaptive' && p.cropCycle !== (p.id === 'y-garden-1' ? 'A' : 'B') || !/^y-garden-[12]$/.test(p.id) && p.cropCycle !== 'adaptive' || !/^y-garden-([1-9]|1[0-6])$/.test(p.id) || !int(p.x, 1, /^y-garden-[12]$/.test(p.id) ? 78 : Math.max(78, s.localSpace.config.width - 2)) || !int(p.y, /^y-garden-[12]$/.test(p.id) ? 34 : 1, /^y-garden-[12]$/.test(p.id) ? 43 : Math.max(43, s.localSpace.config.height - 2)) || p.contextId !== 'park' || g.plots.some((q)=>q !== p && q.x === p.x && q.y === p.y) || !int(p.harvested) || p.plantedAt !== null && !int(p.plantedAt, g.openedAt, s.simMinute) || p.tendedAt !== null && (p.plantedAt === null || !int(p.tendedAt, p.plantedAt, s.simMinute))) fail('GARDEN_PLOT_INVALID');
        ids.add(p.id);
        planted += p.harvested + (p.plantedAt !== null ? 1 : 0);
        harvests += p.harvested;
    }
    for (const r of g.records){
        if (!exact(r, [
            'id',
            'type',
            'actorId',
            'plotId',
            'minute',
            'quantity',
            ...r.cropId !== undefined ? [
                'cropId'
            ] : [],
            ...r.recipeId !== undefined ? [
                'recipeId'
            ] : []
        ]) || !/^garden-\d+$/.test(r.id) || !isKnownResident(s, r.actorId) || ![
            'WORKED',
            'PLANTED',
            'TENDED',
            'PICKED',
            'STORED',
            'ATE',
            'SEED_SAVED',
            'RELEASED',
            'HANDOVER',
            'EXPORTED'
        ].includes(r.type) || !int(r.minute, last, s.simMinute) || !int(r.quantity, 0, MAX_YIELD) || r.cropId !== undefined && (!validCrop(r.cropId) || ![
            'PLANTED',
            'TENDED',
            'PICKED',
            'STORED',
            ...g.produce ? [
                'ATE',
                'SEED_SAVED',
                'EXPORTED'
            ] : []
        ].includes(r.type)) || r.type === 'PICKED' && r.quantity !== (r.cropId ? GARDEN_CROPS[r.cropId].yield : GARDEN_YIELD)) fail('GARDEN_HISTORY_INVALID');
        if (r.recipeId !== undefined && (!g.produce || r.type !== 'ATE' || !validRecipe(r.recipeId) || r.cropId !== undefined || r.quantity !== GARDEN_RECIPES[r.recipeId].ingredients.length)) fail('GARDEN_RECIPE_RECEIPT_INVALID');
        if (g.produce) {
            if ([
                'ATE',
                'SEED_SAVED'
            ].includes(r.type) && (r.recipeId === undefined && r.quantity !== 1 || r.plotId !== null)) fail('GARDEN_PRODUCE_RECEIPT_INVALID');
            updateProduce(balance, r);
        }
        if (r.type === 'EXPORTED' && (!g.produce || !s.founderAuthority?.founderIds.includes(r.actorId) || r.plotId !== null || !validCrop(r.cropId) || !int(r.quantity, 1, GARDEN_EXPORT_MAX_UNITS_V1))) fail('GARDEN_EXPORT_RECEIPT_INVALID');
        if (r.type === 'SEED_SAVED' && (r.plotId !== null || r.quantity !== 1)) fail('GARDEN_SEED_RECORD_INVALID');
        last = r.minute;
        if (r.type === 'SEED_SAVED') saved++;
        if (r.type === 'PLANTED') planted++;
        if (r.type === 'PICKED') harvests++;
        if (r.type === 'ATE') ate += r.quantity;
        if (r.type === 'STORED') stored += r.quantity;
    }
    if (g.produce && (Object.values(g.produce).reduce((a, b)=>a + b, 0) !== g.stored || Object.keys({
        ...balance,
        ...g.produce
    }).some((id)=>balance[id] !== g.produce[id]))) fail('GARDEN_PRODUCE_CONSERVATION_INVALID');
    const plantedReceipts = (archived?.planted ?? 0) + g.records.filter((r)=>r.type === 'PLANTED').length;
    const pickedReceipts = (archived?.picked ?? 0) + g.records.filter((r)=>r.type === 'PICKED').length;
    if (g.seeds + plantedReceipts + (s.civicGreen?.plantedTotal ?? 0) - saved !== g.initialSeeds || g.harvested !== (archived?.harvestedUnits ?? (archived?.picked ?? 0) * GARDEN_YIELD) + g.records.filter((r)=>r.type === 'PICKED').reduce((n, r)=>n + r.quantity, 0) || g.stored + g.consumed + saved + gardenExportedUnits(g) + gardenJobs(g).filter((j)=>j.phase === 'DELIVER').reduce((n, j)=>n + j.carried, 0) !== g.harvested || g.consumed !== ate || g.plots.reduce((n, p)=>n + p.harvested, 0) !== pickedReceipts || g.plots.filter((p)=>p.plantedAt !== null).length !== plantedReceipts - pickedReceipts || stored - saved !== g.stored + g.consumed + gardenExportedUnits(g)) fail('GARDEN_CONSERVATION_INVALID');
}
