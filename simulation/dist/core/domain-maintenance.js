import { isKnownResident } from './domain-emigration.js';
import { TOOL_CATALOG, toolCapacity, EQUIPMENT_MAX, own, accessible, condition, hands, toolBusy, maintenanceReserved, toolReserved, activeToolContract, serviceOpen, serviceItems, activeToolService, toolTradeLocked, equipmentState, doorKey, registerMaintenanceDoor, equipmentAvailable, equipmentWear, applyToolWear } from './domain-tool-state.js';
export { TOOL_CATALOG, toolCapacity, EQUIPMENT_MAX, toolSpent, toolBusy, toolReserved, supplyBasketWear, toolTradeNet, activeToolContract, activeToolService, toolServiceNet, toolServiceEscrow, toolTradeLocked, equipmentState, registerMaintenanceDoor, doorCanClose, doorWear, equipmentAvailable, equipmentWear, applyToolWear, furnishingHammer } from './domain-tool-state.js';
import { waterStationPresent } from './domain-water-state.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { contactBusy } from './domain-contact-activity.js';
import { runningAction } from './domain-action-state.js';
import { marketOnDuty } from './local-market-state.js';
import { gardenActorJob } from './domain-garden-state.js';
import { careActivity, careNeeds, careClosedRects } from './domain-house-care.js';
import { lifeHunger } from './domain-life-needs.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
import { atPhysicalDesk, atSharedComputer, workDeskForRevision } from './domain-workplace-state.js';
import { cottageMember } from './domain-cottage-state.js';
import { earnedAllowance, communityReserve } from './domain-furnishing-finance.js';
export const MANUFACTURING_RECIPES = {
    handle: {
        inputs: [
            'woodblank'
        ],
        output: 'handle',
        minutes: 7
    },
    blade: {
        inputs: [
            'steelblank'
        ],
        output: 'blade',
        minutes: 10
    },
    prunerblade: {
        inputs: [
            'steelblank'
        ],
        output: 'prunerblade',
        minutes: 13
    },
    hammerhead: {
        inputs: [
            'steelblank'
        ],
        output: 'hammerhead',
        minutes: 11
    },
    drivershaft: {
        inputs: [
            'steelblank'
        ],
        output: 'drivershaft',
        minutes: 9
    },
    trowel: {
        inputs: [
            'handle',
            'blade'
        ],
        output: 'trowel',
        minutes: 12
    },
    hammer: {
        inputs: [
            'handle',
            'hammerhead'
        ],
        output: 'hammer',
        minutes: 14
    },
    pruners: {
        inputs: [
            'handle',
            'prunerblade'
        ],
        output: 'pruners',
        minutes: 16
    },
    screwdriver: {
        inputs: [
            'handle',
            'drivershaft'
        ],
        output: 'screwdriver',
        minutes: 10
    },
    basket: {
        inputs: [
            'fiber',
            'handle'
        ],
        output: 'basket',
        minutes: 15
    }
};
export const SALVAGE_OUTPUTS = {
    trowel: 'handle',
    pruners: 'handle',
    hammer: 'hammerhead',
    screwdriver: 'handle',
    basket: 'handle'
};
const NEW_MATERIALS = [
    'woodblank',
    'steelblank',
    'hammerhead',
    'drivershaft',
    'fiber'
];
const isRecipe = (k)=>typeof k === 'string' && Object.hasOwn(MANUFACTURING_RECIPES, k);
export function repairProcedure(kind, remaining, cap) {
    if (cap <= 0 || remaining >= cap || remaining < 0) return null;
    if (remaining === 0) {
        switch(kind){
            case 'trowel':
                return {
                    code: 'REPLACE_BLADE',
                    material: 'blade',
                    minutes: 12,
                    structural: true
                };
            case 'hammer':
                return {
                    code: 'REPLACE_HANDLE',
                    material: 'handle',
                    minutes: 12,
                    structural: true
                };
            case 'pruners':
                return {
                    code: 'REPLACE_PRUNER_BLADE',
                    material: 'prunerblade',
                    minutes: 14,
                    structural: true
                };
            case 'basket':
                return {
                    code: 'PATCH',
                    material: 'repairkit',
                    minutes: 10,
                    structural: true
                };
            default:
                return null;
        }
    }
    if (kind === 'pruners') return remaining <= Math.floor(cap / 3) ? {
        code: 'SHARPEN',
        material: 'abrasive',
        minutes: 6,
        structural: false
    } : {
        code: 'LUBRICATE',
        material: 'oil',
        minutes: 4,
        structural: false
    };
    return {
        code: kind === 'hammer' ? 'TIGHTEN' : kind === 'basket' ? 'PATCH' : 'CLEAN',
        material: 'repairkit',
        minutes: 5,
        structural: false
    };
}
export function toolJobDuration(j) {
    return j.kind === 'RECYCLE' ? 8 : j.recipe ? MANUFACTURING_RECIPES[j.recipe].minutes : j.kind === 'DIAGNOSE' ? 3 : j.kind === 'REPAIR' ? j.procedure?.minutes ?? 8 : 12;
}
const fail = (c)=>{
    throw new WorldError(c, c);
};
const kindOf = (k)=>typeof k === 'string' && own(TOOL_CATALOG, k);
const spec = (i)=>kindOf(i.kind) ? TOOL_CATALOG[i.kind] : null;
const make = (id, kind, owner)=>({
        id,
        kind,
        title: TOOL_CATALOG[kind].title,
        quantity: 1,
        unit: 'Stück',
        condition: 'GOOD',
        owner: {
            kind: owner ? 'RESIDENT' : 'COMMUNITY',
            id: owner
        },
        access: owner ? 'OWNER_ONLY' : 'COMMUNITY',
        location: {
            kind: 'STORAGE',
            id: 'house-cabinet'
        }
    });
const exact = (a, fields)=>Object.keys(a).length === fields.length && fields.every((k)=>own(a, k));
function tradeTogether(s, a, b) {
    const x = s.localSpace?.positions[a], y = s.localSpace?.positions[b];
    return a !== b && !!x?.tile && !!y?.tile && !x.goal && !y.goal && !s.scheduler.agents[a]?.transit && !s.scheduler.agents[b]?.transit && s.people[a]?.contextId === s.people[b]?.contextId && Math.max(Math.abs(x.tile.x - y.tile.x), Math.abs(x.tile.y - y.tile.y)) <= 1;
}
function add(s, i) {
    const m = s.property.maintenance;
    m.roots[i.id] = clone(i);
    s.property.items[i.id] = clone(i);
    const max = spec(i).max;
    if (max) m.durability[i.id] = max;
}
function station(s) {
    return s.localSpace?.config?.autonomy?.landmarks.find((p)=>p.id === 'house-workbench' && p.contextId === 'work');
}
function present(s, id) {
    const p = station(s), a = s.localSpace?.positions[id];
    return !!p && !!a?.tile && !a.goal && !s.scheduler.agents[id]?.transit && s.people[id]?.contextId === p.contextId && a.tile.x === p.x && a.tile.y === p.y;
}
function eligible(s, id, pump = false) {
    const c = careNeeds(s, id);
    return s.people[id]?.kind === 'NPC' && !runningAction(s, id) && !contactBusy(s, id) && !marketOnDuty(s.localMarket, id, s.simMinute) && (!s.scheduler.agents[id]?.activity || s.scheduler.agents[id].activity === 'WAIT') && !careActivity(s, id) && (lifeHunger(s, id) ?? 0) < FOOD_POLICY_THRESHOLD_V1 && ((c?.bladder ?? 0) < 85 || pump && (s.houseCare?.waterRemaining ?? 80) < 1) && ((c?.hygiene ?? 100) > 43 || pump && (s.houseCare?.waterRemaining ?? 80) < 5) && !gardenActorJob(s.garden, id) && s.garden?.cooking?.session?.actorId !== id && s.livelihood?.active?.actorId !== id && s.water?.task?.actorId !== id && (s.life?.schemaVersion !== 2 || s.life.supply?.task?.actorId !== id) && s.civicGreen?.job?.actorId !== id && !Object.values(s.property?.workshop?.jobs ?? {}).some((j)=>j.actorId === id || j.structureId === 'house-workbench') && !Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === id) && !s.furnishings?.orders.some((o)=>o.use?.actorId === id) && s.construction?.project?.workerId !== id;
}
const isDoor = (id)=>id.startsWith('door:');
function doorOwner(s, id) {
    return s.localSpace?.config.privateRooms?.find((r)=>r.doorId === id)?.personId ?? null;
}
function doorMaterial(s, id, e, materialId) {
    if (!isDoor(e)) return null;
    const owner = doorOwner(s, e.slice(5)), m = s.property.maintenance;
    return hands(s, id).filter((i)=>i.kind === 'repairkit' && i.quantity === 1 && own(m.roots, i.id) && i.owner.kind === (owner ? 'RESIDENT' : 'COMMUNITY') && i.owner.id === owner && !toolTradeLocked(s, i.id) && (materialId ? i.id === materialId : !toolReserved(s, i.id))).sort((a, b)=>a.id.localeCompare(b.id))[0]?.id ?? null;
}
function knownEquipment(s, id) {
    return [
        'workbench',
        'stove',
        'pump',
        'computer'
    ].includes(id) || typeof id === 'string' && isDoor(id) && !!s.localSpace?.config.doors.some((d)=>d.id === id.slice(5));
}
export const equipmentDuration = (j)=>j.toolId ? 6 : 12;
function equipmentPresent(s, id, e) {
    if (isDoor(e)) {
        const d = s.localSpace?.config.doors.find((d)=>d.id === e.slice(5)), p = s.localSpace?.positions[id], owner = doorOwner(s, e.slice(5));
        return !!d && !!p?.tile && !p.goal && !s.scheduler.agents[id]?.transit && (!owner || owner === id) && !careClosedRects(s, id).some((r)=>r.doorId === d.id) && Math.abs(p.tile.x - d.x) + Math.abs(p.tile.y - d.y) === 1;
    }
    if (e === 'workbench') return present(s, id);
    if (e === 'computer') return atSharedComputer(s, id);
    if (e === 'pump') return !!s.water && waterStationPresent(s, id, s.water.config.well);
    const f = s.life?.fridge, p = s.localSpace?.positions[id];
    return !!f && !!p?.tile && !p.goal && !s.scheduler.agents[id]?.transit && s.people[id]?.contextId === f.contextId && Math.max(Math.abs(p.tile.x - f.x), Math.abs(p.tile.y - f.y)) <= 1;
}
function equipmentInUse(s, id) {
    return id === 'computer' || isDoor(id) ? false : id === 'workbench' ? !!s.property?.maintenance?.job || Object.values(s.property?.workshop?.jobs ?? {}).some((j)=>j.structureId === 'house-workbench') : id === 'pump' ? !!s.water?.task && [
        'SOURCE',
        'PUMP'
    ].includes(s.water.task.phase) : !!s.garden?.cooking?.session;
}
function equipmentTool(s, id, e, toolId) {
    const m = s.property.maintenance;
    return hands(s, id).filter((i)=>i.kind === (e === 'workbench' ? 'hammer' : 'screwdriver') && own(m.roots, i.id) && accessible(i, id) && !toolTradeLocked(s, i.id) && (m.durability[i.id] ?? 0) >= (toolId ? 1 : 6) && (toolId ? i.id === toolId : !toolReserved(s, i.id))).sort((a, b)=>a.id.localeCompare(b.id))[0]?.id ?? null;
}
export const COMMUNITY_REPAIR_SUMMARY = 'Wartungsmaterial|v1|repairkit|1';
export function communityRepairDemand(s) {
    const m = s.property?.maintenance, e = equipmentState(s);
    return !!m && !!e?.doorRepairs && Object.entries(e.condition).some(([id, n])=>isDoor(id) && n !== undefined && n <= 60 && !doorOwner(s, id.slice(5))) && !Object.values(s.property.items).some((i)=>i.kind === 'repairkit' && i.owner.kind === 'COMMUNITY' && i.quantity > 0) && !m.orders.some((o)=>o.fund === 'COMMUNITY' && !o.delivered);
}
export function prepareToolAction(s, a) {
    const m = s.property?.maintenance, now = s.simMinute;
    const emit = (extra = {})=>({
            type: 'ToolMaintenanceV1',
            actorId: a.actorId === 'world' ? null : a.actorId,
            affectedIds: a.actorId === 'world' ? [] : [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                ...extra
            }
        });
    if (a.type === 'TOOL_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || m || !s.property || !s.garden?.advanced || !station(s) || !s.household) fail('TOOL_ENABLE_INVALID');
        return emit();
    }
    if (!m) return fail('TOOL_DISABLED');
    if (a.type === 'TOOL_DIAGNOSTICS_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || m.diagnostics || m.job) fail('TOOL_DIAGNOSTICS_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_MANUFACTURING_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !m.diagnostics || m.manufacturing || m.job) fail('TOOL_MANUFACTURING_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_TRADE_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !m.manufacturing || m.trade || m.job) fail('TOOL_TRADE_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_SERVICES_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !m.trade || m.services || m.job) fail('TOOL_SERVICES_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_INFRASTRUCTURE_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !m.services || m.infrastructure || m.job) fail('TOOL_INFRASTRUCTURE_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_EQUIPMENT_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !m.infrastructure || m.infrastructure.equipment || !s.garden?.cooking || equipmentInUse(s, 'workbench') || equipmentInUse(s, 'stove')) fail('TOOL_EQUIPMENT_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_PUMP_ENABLE') {
        const e = equipmentState(s);
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !e || e.condition.pump !== undefined || !s.water || e.job || s.water.task) fail('TOOL_EQUIPMENT_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_COMPUTER_ENABLE') {
        const e = equipmentState(s);
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !e || e.condition.computer !== undefined || e.job || s.livelihood?.active || !workDeskForRevision(s.localSpace?.config.houseProfile?.layoutRevision ?? '')) fail('TOOL_EQUIPMENT_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_DOORS_ENABLE') {
        const e = equipmentState(s);
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !e || e.doorRepairs || e.job || !s.localSpace?.config.doors.length) fail('TOOL_EQUIPMENT_INVALID');
        return emit();
    }
    if (a.type === 'TOOL_DELIVER') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world') fail('TOOL_DELIVERY_INVALID');
        const o = m.orders.find((o)=>!o.delivered && o.due <= now);
        if (!o) return fail('TOOL_DELIVERY_NOT_DUE');
        return emit({
            orderId: o.id
        });
    }
    const id = a.actorId;
    if (s.people[id]?.kind !== 'NPC') fail('TOOL_ACTOR_INVALID');
    if (a.type === 'TOOL_EQUIPMENT_START' || a.type === 'TOOL_EQUIPMENT_STEP' || a.type === 'TOOL_EQUIPMENT_CANCEL') {
        const e = equipmentState(s);
        if (!e) return fail('TOOL_EQUIPMENT_INVALID');
        if (a.type === 'TOOL_EQUIPMENT_START') {
            if (!exact(a, [
                'type',
                'actorId',
                'equipment'
            ]) || !knownEquipment(s, a.equipment) || e.condition[a.equipment] === undefined || e.job || m.job || toolBusy(s, id) || cottageMember(s, id) || !eligible(s, id, a.equipment === 'pump') || equipmentInUse(s, a.equipment) || e.condition[a.equipment] > 60 || !equipmentPresent(s, id, a.equipment)) fail('TOOL_EQUIPMENT_UNAVAILABLE');
            const material = doorMaterial(s, id, a.equipment);
            if (isDoor(a.equipment) && !material) fail('TOOL_EQUIPMENT_UNAVAILABLE');
            const job = {
                actorId: id,
                equipment: a.equipment,
                toolId: equipmentTool(s, id, a.equipment),
                worked: 0,
                last: now,
                startedAt: now,
                ...material ? {
                    materialId: material
                } : {}
            };
            return emit({
                job
            });
        }
        const j = e.job;
        if (!exact(a, [
            'type',
            'actorId'
        ]) || !j || j.actorId !== id) return fail('TOOL_EQUIPMENT_UNAVAILABLE');
        if (a.type === 'TOOL_EQUIPMENT_CANCEL') return emit();
        if (!eligible(s, id, j.equipment === 'pump') || !equipmentPresent(s, id, j.equipment) || equipmentInUse(s, j.equipment) || now !== j.last + 1 || j.toolId && equipmentTool(s, id, j.equipment, j.toolId) !== j.toolId || j.materialId && doorMaterial(s, id, j.equipment, j.materialId) !== j.materialId) fail('TOOL_EQUIPMENT_UNAVAILABLE');
        return emit({
            worked: j.worked + 1,
            complete: j.worked + 1 === equipmentDuration(j)
        });
    }
    if (a.type === 'TOOL_SERVICE_OFFER') {
        if (!m.services || !exact(a, [
            'type',
            'actorId',
            'workerId',
            'kind',
            'target',
            'inputs',
            'price'
        ]) || ![
            'REPAIR',
            'CRAFT'
        ].includes(a.kind) || !Array.isArray(a.inputs) || a.inputs.length < 1 || a.inputs.length > 2 || new Set(a.inputs).size !== a.inputs.length || !Number.isSafeInteger(a.price) || a.price < 0 || a.price > 1000 || !eligible(s, id) || !eligible(s, a.workerId) || toolBusy(s, id) || toolBusy(s, a.workerId) || !tradeTogether(s, id, a.workerId) || m.services.contracts.some((c)=>serviceOpen(c, now) && [
                c.clientId,
                c.workerId
            ].some((x)=>x === id || x === a.workerId))) fail('TOOL_SERVICE_OFFER_INVALID');
        const ids = [
            ...a.inputs,
            ...a.kind === 'REPAIR' ? [
                a.target
            ] : []
        ];
        if (new Set(ids).size !== ids.length || ids.some((key)=>{
            const i = s.property.items[key];
            return !i || !own(m.roots, key) || i.quantity !== 1 || i.owner.kind !== 'RESIDENT' || i.owner.id !== id || i.location.kind !== 'CARRIED' || i.location.id !== id || toolReserved(s, key) || toolTradeLocked(s, key);
        })) fail('TOOL_SERVICE_ITEMS');
        if (a.kind === 'REPAIR') {
            const t = s.property.items[a.target], r = m.diagnostics.reports[t.id], cap = toolCapacity(m, t.id, t.kind), plan = repairProcedure(t.kind, m.durability[t.id], cap);
            if (!r || r.code === 'IRREPARABLE' || !plan || a.inputs.length !== 1 || s.property.items[a.inputs[0]].kind !== plan.material) fail('TOOL_SERVICE_RECIPE');
        } else {
            if (!isRecipe(a.target)) return fail('TOOL_SERVICE_RECIPE');
            const recipe = MANUFACTURING_RECIPES[a.target];
            if (a.inputs.length !== recipe.inputs.length || a.inputs.some((key, n)=>s.property.items[key].kind !== recipe.inputs[n])) fail('TOOL_SERVICE_RECIPE');
        }
        const contract = {
            id: `tool-service-${s.version + 1}`,
            clientId: id,
            workerId: a.workerId,
            kind: a.kind,
            target: a.target,
            inputs: clone(a.inputs),
            price: a.price,
            offeredAt: now,
            expires: now + 15,
            status: 'OFFERED'
        };
        return emit({
            contract
        });
    }
    if (a.type === 'TOOL_SERVICE_ACCEPT' || a.type === 'TOOL_SERVICE_DECLINE' || a.type === 'TOOL_SERVICE_START' || a.type === 'TOOL_SERVICE_ABORT' || a.type === 'TOOL_SERVICE_RETURN') {
        const c = m.services?.contracts.find((c)=>c.id === a.contractId);
        if (!c || !exact(a, [
            'type',
            'actorId',
            'contractId'
        ])) return fail('TOOL_SERVICE_INVALID');
        const ids = serviceItems(c), both = ()=>eligible(s, c.clientId) && eligible(s, c.workerId) && !toolBusy(s, c.clientId) && !toolBusy(s, c.workerId) && tradeTogether(s, c.clientId, c.workerId);
        if (a.type === 'TOOL_SERVICE_DECLINE') {
            if (c.status !== 'OFFERED' || now >= c.expires || ![
                c.clientId,
                c.workerId
            ].includes(id)) fail('TOOL_SERVICE_INVALID');
            return emit();
        }
        if (a.type === 'TOOL_SERVICE_ACCEPT') {
            if (c.status !== 'OFFERED' || now >= c.expires || id !== c.workerId || !both() || hands(s, id).length + ids.length > 3) fail('TOOL_SERVICE_UNAVAILABLE');
            const fund = s.localMarket ? 'PERSONAL' : 'EARNED';
            if (c.price > 0 && (cottageMember(s, c.clientId) || cottageMember(s, id) || (fund === 'PERSONAL' ? !s.localMarket.wallets[id] || (s.localMarket.wallets[c.clientId]?.balanceCents ?? 0) < c.price : earnedAllowance(s, c.clientId) < c.price))) fail('TOOL_FUNDS');
            return emit({
                fund
            });
        }
        if (id !== c.workerId) return fail('TOOL_SERVICE_INVALID');
        if (a.type === 'TOOL_SERVICE_ABORT') {
            if (c.status !== 'ACTIVE' || m.job?.serviceId === c.id) fail('TOOL_SERVICE_INVALID');
            return emit();
        }
        if (a.type === 'TOOL_SERVICE_RETURN') {
            if (![
                'READY',
                'RETURN_DUE'
            ].includes(c.status) || !both() || hands(s, c.clientId).length + ids.length > 3) fail('TOOL_SERVICE_UNAVAILABLE');
            return emit();
        }
        if (c.status !== 'ACTIVE' || m.job || equipmentState(s)?.job || toolBusy(s, id) || !eligible(s, id) || !present(s, id)) fail('TOOL_SERVICE_UNAVAILABLE');
        const job = {
            actorId: id,
            kind: c.kind,
            target: c.kind === 'REPAIR' ? c.target : null,
            inputs: clone(c.inputs),
            at: now,
            last: now,
            worked: 0,
            serviceId: c.id
        };
        if (c.kind === 'CRAFT') job.recipe = c.target;
        else {
            const t = s.property.items[c.target], plan = repairProcedure(t.kind, m.durability[t.id], toolCapacity(m, t.id, t.kind));
            if (!plan || m.diagnostics.reports[t.id]?.code !== plan.code || s.property.items[c.inputs[0]].kind !== plan.material) return fail('TOOL_SERVICE_RECIPE');
            job.procedure = plan;
        }
        if (!equipmentAvailable(s, 'workbench', toolJobDuration(job))) fail('TOOL_SERVICE_UNAVAILABLE');
        return emit({
            job
        });
    }
    if (a.type === 'TOOL_OFFER') {
        const t = s.property.items[a.itemId], recipient = a.recipientId;
        if (!m.trade || !exact(a, [
            'type',
            'actorId',
            'itemId',
            'recipientId',
            'kind',
            'price',
            'duration'
        ]) || !t || !own(m.roots, t.id) || t.quantity !== 1 || t.owner.kind !== 'RESIDENT' || t.owner.id !== id || t.location.kind !== 'CARRIED' || t.location.id !== id || ![
            'SALE',
            'LOAN'
        ].includes(a.kind) || !Number.isSafeInteger(a.price) || !Number.isSafeInteger(a.duration) || toolBusy(s, id) || toolBusy(s, recipient) || !eligible(s, id) || !eligible(s, recipient) || !tradeTogether(s, id, recipient) || toolReserved(s, t.id) || toolTradeLocked(s, t.id) || m.trade.contracts.some((c)=>c.status === 'OFFERED' && c.expires > now && c.recipientId === recipient)) fail('TOOL_OFFER_INVALID');
        if (a.kind === 'SALE' ? a.price < 1 || a.price > TOOL_CATALOG[t.kind].price || a.duration !== 0 : !spec(t)?.max || m.durability[t.id] <= 0 || a.price !== 0 || a.duration < 15 || a.duration > 240) fail('TOOL_TERMS_INVALID');
        const contract = {
            id: `tool-trade-${s.version + 1}`,
            itemId: t.id,
            ownerId: id,
            recipientId: recipient,
            kind: a.kind,
            price: a.price,
            duration: a.duration,
            offeredAt: now,
            expires: now + 15,
            status: 'OFFERED'
        };
        return emit({
            contract
        });
    }
    if (a.type === 'TOOL_ACCEPT' || a.type === 'TOOL_DECLINE' || a.type === 'TOOL_WITHDRAW' || a.type === 'TOOL_RETURN') {
        const c = m.trade?.contracts.find((c)=>c.id === a.contractId);
        if (!c || !exact(a, [
            'type',
            'actorId',
            'contractId'
        ])) return fail('TOOL_CONTRACT_INVALID');
        const t = s.property.items[c.itemId];
        if (a.type === 'TOOL_RETURN') {
            if (c.status !== 'BORROWED' || id !== c.recipientId || t.location.kind !== 'CARRIED' || t.location.id !== id || toolReserved(s, t.id) || toolBusy(s, id) || toolBusy(s, c.ownerId) || !eligible(s, id) || !eligible(s, c.ownerId) || !tradeTogether(s, id, c.ownerId) || hands(s, c.ownerId).length >= 3) fail('TOOL_RETURN_UNAVAILABLE');
            return emit();
        }
        if (c.status !== 'OFFERED' || now >= c.expires || id !== (a.type === 'TOOL_WITHDRAW' ? c.ownerId : c.recipientId)) fail('TOOL_CONTRACT_INVALID');
        if (a.type !== 'TOOL_ACCEPT') return emit();
        if (toolBusy(s, id) || toolBusy(s, c.ownerId) || !eligible(s, id) || !eligible(s, c.ownerId) || !tradeTogether(s, id, c.ownerId) || t.quantity !== 1 || t.owner.id !== c.ownerId || t.location.kind !== 'CARRIED' || t.location.id !== c.ownerId || toolReserved(s, t.id) || hands(s, id).length >= 3) fail('TOOL_ACCEPT_UNAVAILABLE');
        if (c.kind === 'SALE') {
            const fund = s.localMarket ? 'PERSONAL' : 'EARNED';
            if (cottageMember(s, id) || cottageMember(s, c.ownerId) || (fund === 'PERSONAL' ? !s.localMarket.wallets[c.ownerId] || (s.localMarket.wallets[id]?.balanceCents ?? 0) < c.price : earnedAllowance(s, id) < c.price)) fail('TOOL_FUNDS');
            return emit({
                fund
            });
        }
        return emit();
    }
    if (a.type === 'TOOL_COMMUNITY_ORDER') {
        const proposal = s.communityConsent?.proposals[a.proposalId];
        if (!exact(a, [
            'type',
            'actorId',
            'proposalId'
        ]) || !s.household || cottageMember(s, id) || !communityRepairDemand(s)) fail('TOOL_COMMUNITY_NO_DEMAND');
        if (!proposal || proposal.summary !== COMMUNITY_REPAIR_SUMMARY || proposal.status !== 'APPROVED' || proposal.proposerId !== id || proposal.electorate.length < 2 || !Object.keys(s.people).every((k)=>proposal.electorate.includes(k) && proposal.votes[k] === 'YES') || m.orders.some((o)=>o.proposalId === proposal.id)) fail('TOOL_COMMUNITY_CONSENT');
        if (!atPhysicalDesk(s, id) || !eligible(s, id) || toolBusy(s, id) || atSharedComputer(s, id) && !equipmentAvailable(s, 'computer', 1)) fail('TOOL_ORDER_NOT_AT_COMPUTER');
        if (m.orders.some((o)=>o.actorId === id && !o.delivered) || m.orders.filter((o)=>o.kind === 'repairkit' && Math.floor(o.at / 1440) === Math.floor(now / 1440)).length >= 3) fail('TOOL_ORDER_STOCK');
        const price = TOOL_CATALOG.repairkit.price;
        if (s.household.balanceCents - price < communityReserve(s)) fail('TOOL_FUNDS');
        const order = {
            id: `tool-order-${s.version + 1}`,
            actorId: id,
            kind: 'repairkit',
            price,
            fund: 'COMMUNITY',
            proposalId: a.proposalId,
            at: now,
            due: now + 90,
            delivered: false
        };
        return emit({
            order
        });
    }
    if (a.type === 'TOOL_ORDER') {
        if (!exact(a, [
            'type',
            'actorId',
            'kind'
        ]) || !kindOf(a.kind) || !m.diagnostics && [
            'oil',
            'abrasive',
            'prunerblade'
        ].includes(a.kind) || !m.manufacturing && NEW_MATERIALS.includes(a.kind) || !s.household) fail('TOOL_ORDER_INVALID');
        if (!atPhysicalDesk(s, id) || !eligible(s, id) || atSharedComputer(s, id) && !equipmentAvailable(s, 'computer', 1)) fail('TOOL_ORDER_NOT_AT_COMPUTER');
        if (m.orders.some((o)=>o.actorId === id && !o.delivered) || m.orders.filter((o)=>o.kind === a.kind && Math.floor(o.at / 1440) === Math.floor(now / 1440)).length >= 3) fail('TOOL_ORDER_STOCK');
        const price = TOOL_CATALOG[a.kind].price, fund = s.localMarket ? 'PERSONAL' : 'EARNED';
        const balance = fund === 'PERSONAL' ? s.localMarket?.wallets[id]?.balanceCents ?? 0 : earnedAllowance(s, id);
        if (balance < price) fail('TOOL_FUNDS');
        const order = {
            id: `tool-order-${s.version + 1}`,
            actorId: id,
            kind: a.kind,
            price,
            fund,
            at: now,
            due: now + 90,
            delivered: false
        };
        return emit({
            order
        });
    }
    if (a.type === 'TOOL_COLLECT') {
        if (!exact(a, [
            'type',
            'actorId',
            'itemId'
        ])) fail('TOOL_COLLECT_INVALID');
        const i = s.property.items[a.itemId], o = m.orders.find((o)=>o.id === a.itemId), p = s.localSpace?.positions[id], depot = s.localSpace?.config.houseProfile?.foodDepot;
        if (!i || !o?.delivered || (o.fund === 'COMMUNITY' ? cottageMember(s, id) : o.actorId !== id) || i.location.kind !== 'GATE' || !depot || !p?.tile || p.goal || s.scheduler.agents[id]?.transit || s.people[id].contextId !== 'park' || Math.max(Math.abs(p.tile.x - depot.x), Math.abs(p.tile.y - depot.y)) > 1 || hands(s, id).length >= 3 || !eligible(s, id)) fail('TOOL_COLLECT_UNAVAILABLE');
        return emit();
    }
    if (a.type === 'TOOL_START') {
        if (equipmentState(s)?.job || toolBusy(s, id) || !exact(a, [
            'type',
            'actorId',
            'kind',
            'target'
        ]) || ![
            'REPAIR',
            'CRAFT',
            ...m.diagnostics ? [
                'DIAGNOSE'
            ] : [],
            ...m.manufacturing ? [
                'RECYCLE'
            ] : []
        ].includes(a.kind) || m.job || !eligible(s, id) || !present(s, id)) fail('TOOL_START_UNAVAILABLE');
        const carried = hands(s, id).filter((i)=>accessible(i, id) && own(m.roots, i.id) && !toolTradeLocked(s, i.id));
        let inputs = [];
        let target = null;
        let procedure;
        let recipe;
        if (a.kind === 'REPAIR' || a.kind === 'DIAGNOSE') {
            const t = carried.find((i)=>i.id === a.target), max = t ? spec(t)?.max ?? 0 : 0;
            if (!t || !max) return fail('TOOL_REPAIR_TARGET');
            const cap = toolCapacity(m, t.id, t.kind), remaining = m.durability[t.id];
            if (remaining >= cap) return fail('TOOL_REPAIR_TARGET');
            target = t.id;
            const report = m.diagnostics?.reports[t.id];
            if (a.kind === 'DIAGNOSE') {
                if (report && report.remaining === remaining && report.cap === cap) fail('TOOL_ALREADY_DIAGNOSED');
            } else {
                if (m.diagnostics) {
                    if (!report || report.remaining !== remaining || report.cap !== cap) fail('TOOL_DIAGNOSIS_REQUIRED');
                    const plan = repairProcedure(t.kind, remaining, cap);
                    if (!plan || cap <= Math.ceil(max / 2) && plan.structural) return fail('TOOL_IRREPARABLE');
                    procedure = plan;
                }
                const kit = carried.find((i)=>i.kind === (procedure?.material ?? 'repairkit') && i.owner.kind === t.owner.kind && i.owner.id === t.owner.id);
                if (!kit) return fail('TOOL_MATERIALS_MISSING');
                inputs = [
                    kit.id
                ];
            }
        } else if (a.kind === 'RECYCLE') {
            const t = carried.find((i)=>i.id === a.target);
            if (!t || !SALVAGE_OUTPUTS[t.kind] || m.durability[t.id] !== 0 || m.diagnostics?.reports[t.id]?.code !== 'IRREPARABLE') return fail('TOOL_RECYCLE_TARGET');
            target = t.id;
            inputs = [
                t.id
            ];
        } else if (a.target !== null) {
            if (!m.manufacturing || !isRecipe(a.target)) return fail('TOOL_INVALID_TARGET');
            recipe = a.target;
            const r = MANUFACTURING_RECIPES[recipe];
            for (const first of carried.filter((i)=>i.kind === r.inputs[0])){
                const selected = [];
                for (const k of r.inputs){
                    const part = carried.find((i)=>i.kind === k && i.owner.kind === first.owner.kind && i.owner.id === first.owner.id && !selected.includes(i.id));
                    if (part) selected.push(part.id);
                }
                if (selected.length === r.inputs.length) {
                    inputs = selected;
                    break;
                }
            }
            if (!inputs.length) return fail('TOOL_MATERIALS_MISSING');
        } else {
            const h = carried.find((i)=>i.kind === 'handle'), b = carried.find((i)=>i.kind === 'blade' && i.owner.kind === h?.owner.kind && i.owner.id === h?.owner.id);
            if (!h || !b) return fail('TOOL_MATERIALS_MISSING');
            inputs = [
                h.id,
                b.id
            ];
        }
        const job = {
            actorId: id,
            kind: a.kind,
            target,
            inputs,
            at: now,
            last: now,
            worked: 0,
            ...procedure ? {
                procedure
            } : {},
            ...recipe ? {
                recipe
            } : {}
        };
        if (!equipmentAvailable(s, 'workbench', toolJobDuration(job))) fail('TOOL_START_UNAVAILABLE');
        return emit({
            job
        });
    }
    if (!exact(a, [
        'type',
        'actorId'
    ])) fail('TOOL_ACTION_INVALID');
    const j = m.job;
    if (!j || j.actorId !== id) return fail('TOOL_JOB_NOT_FOUND');
    if (a.type === 'TOOL_CANCEL') return emit();
    if (a.type !== 'TOOL_STEP' || !equipmentAvailable(s, 'workbench', 1) || !present(s, id) || !eligible(s, id) || now !== j.last + 1) fail('TOOL_STEP_UNAVAILABLE');
    const worked = j.worked + 1, duration = toolJobDuration(j);
    return emit({
        worked,
        complete: worked === duration
    });
}
export function applyToolEvent(s, p) {
    const a = p.action;
    const st = s.property;
    if (a.type === 'TOOL_ENABLE') {
        st.maintenance = {
            schemaVersion: 1,
            roots: {},
            durability: {},
            orders: [],
            job: null,
            receipts: []
        };
        for (const [n, k] of [
            'trowel',
            'pruners',
            'basket',
            'hammer',
            'screwdriver',
            'handle',
            'blade',
            'repairkit',
            'repairkit'
        ].entries())add(s, make(`tool-start-${n}`, k, null));
        return;
    }
    const m = st.maintenance;
    if (a.type === 'TOOL_DIAGNOSTICS_ENABLE') {
        m.diagnostics = {
            reports: {},
            fatigue: {}
        };
        return;
    }
    if (a.type === 'TOOL_MANUFACTURING_ENABLE') {
        m.manufacturing = {
            schemaVersion: 1
        };
        return;
    }
    if (a.type === 'TOOL_TRADE_ENABLE') {
        m.trade = {
            schemaVersion: 1,
            contracts: []
        };
        return;
    }
    if (a.type === 'TOOL_SERVICES_ENABLE') {
        m.services = {
            schemaVersion: 1,
            contracts: []
        };
        return;
    }
    if (a.type === 'TOOL_INFRASTRUCTURE_ENABLE') {
        m.infrastructure = {
            schemaVersion: 1
        };
        return;
    }
    if (a.type === 'TOOL_EQUIPMENT_ENABLE') {
        m.infrastructure.equipment = {
            schemaVersion: 1,
            condition: {
                workbench: EQUIPMENT_MAX,
                stove: EQUIPMENT_MAX
            },
            job: null,
            completed: 0
        };
        return;
    }
    if (a.type === 'TOOL_PUMP_ENABLE') {
        equipmentState(s).condition.pump = EQUIPMENT_MAX;
        return;
    }
    if (a.type === 'TOOL_COMPUTER_ENABLE') {
        equipmentState(s).condition.computer = EQUIPMENT_MAX;
        return;
    }
    if (a.type === 'TOOL_DOORS_ENABLE') {
        const e = equipmentState(s);
        e.doorRepairs = [];
        for (const d of s.localSpace.config.doors)registerMaintenanceDoor(s, d.id);
        return;
    }
    if (a.type === 'TOOL_EQUIPMENT_START') {
        equipmentState(s).job = clone(p.job);
        return;
    }
    if (a.type === 'TOOL_EQUIPMENT_CANCEL') {
        equipmentState(s).job = null;
        return;
    }
    if (a.type === 'TOOL_EQUIPMENT_STEP') {
        const e = equipmentState(s), j = e.job;
        if (j.toolId) applyToolWear(s, {
            id: j.toolId,
            remaining: m.durability[j.toolId] - 1
        });
        j.worked = p.worked;
        j.last = s.simMinute;
        if (p.complete) {
            if (j.materialId) {
                const item = st.items[j.materialId];
                item.quantity = 0;
                item.location = {
                    kind: 'STORAGE',
                    id: 'house-cabinet'
                };
                e.doorRepairs.push({
                    doorId: j.equipment.slice(5),
                    actorId: j.actorId,
                    materialId: j.materialId,
                    minute: s.simMinute
                });
            }
            e.condition[j.equipment] = Math.min(EQUIPMENT_MAX, e.condition[j.equipment] + 60);
            e.completed++;
            e.job = null;
        }
        return;
    }
    if (a.type === 'TOOL_SERVICE_OFFER') {
        m.services.contracts.push(clone(p.contract));
        return;
    }
    if (a.type === 'TOOL_SERVICE_ACCEPT' || a.type === 'TOOL_SERVICE_DECLINE' || a.type === 'TOOL_SERVICE_START' || a.type === 'TOOL_SERVICE_ABORT' || a.type === 'TOOL_SERVICE_RETURN') {
        const c = m.services.contracts.find((c)=>c.id === a.contractId);
        if (a.type === 'TOOL_SERVICE_DECLINE') {
            c.status = 'CANCELLED';
            c.closedAt = s.simMinute;
            return;
        }
        if (a.type === 'TOOL_SERVICE_ACCEPT') {
            c.status = 'ACTIVE';
            c.acceptedAt = s.simMinute;
            c.fund = p.fund;
            for (const id of serviceItems(c))st.items[id].location = {
                kind: 'CARRIED',
                id: c.workerId
            };
            if (c.price && c.fund === 'PERSONAL') s.localMarket.wallets[c.clientId].balanceCents -= c.price;
            return;
        }
        if (a.type === 'TOOL_SERVICE_START') {
            m.job = clone(p.job);
            return;
        }
        if (a.type === 'TOOL_SERVICE_ABORT') {
            c.status = 'RETURN_DUE';
            return;
        }
        const success = c.status === 'READY';
        for (const id of serviceItems(c))st.items[id].location = {
            kind: 'CARRIED',
            id: c.clientId
        };
        c.status = success ? 'COMPLETED' : 'CANCELLED';
        c.closedAt = s.simMinute;
        if (c.price && c.fund === 'PERSONAL') s.localMarket.wallets[success ? c.workerId : c.clientId].balanceCents += c.price;
        return;
    }
    if (a.type === 'TOOL_OFFER') {
        m.trade.contracts.push(clone(p.contract));
        return;
    }
    if (a.type === 'TOOL_ACCEPT' || a.type === 'TOOL_DECLINE' || a.type === 'TOOL_WITHDRAW' || a.type === 'TOOL_RETURN') {
        const c = m.trade.contracts.find((c)=>c.id === a.contractId), i = st.items[c.itemId];
        if (a.type === 'TOOL_DECLINE' || a.type === 'TOOL_WITHDRAW') {
            c.status = 'CANCELLED';
            c.closedAt = s.simMinute;
            return;
        }
        if (a.type === 'TOOL_RETURN') {
            i.location = {
                kind: 'CARRIED',
                id: c.ownerId
            };
            c.status = 'RETURNED';
            c.closedAt = s.simMinute;
            return;
        }
        c.acceptedAt = s.simMinute;
        i.location = {
            kind: 'CARRIED',
            id: c.recipientId
        };
        if (c.kind === 'LOAN') {
            c.status = 'BORROWED';
            return;
        }
        c.status = 'SOLD';
        c.closedAt = s.simMinute;
        c.fund = p.fund;
        i.owner = {
            kind: 'RESIDENT',
            id: c.recipientId
        };
        i.access = 'OWNER_ONLY';
        if (c.fund === 'PERSONAL') {
            s.localMarket.wallets[c.recipientId].balanceCents -= c.price;
            s.localMarket.wallets[c.ownerId].balanceCents += c.price;
        }
        return;
    }
    if (a.type === 'TOOL_ORDER' || a.type === 'TOOL_COMMUNITY_ORDER') {
        if (atSharedComputer(s, a.actorId)) equipmentWear(s, 'computer');
        const o = clone(p.order);
        m.orders.push(o);
        if (o.fund === 'PERSONAL') s.localMarket.wallets[o.actorId].balanceCents -= o.price;
        else s.household.balanceCents -= o.price;
        return;
    }
    if (a.type === 'TOOL_DELIVER') {
        const o = m.orders.find((o)=>o.id === p.orderId);
        o.delivered = true;
        const i = make(o.id, o.kind, o.fund === 'COMMUNITY' ? null : o.actorId);
        i.location = {
            kind: 'GATE',
            id: null
        };
        add(s, i);
        return;
    }
    if (a.type === 'TOOL_COLLECT') {
        st.items[a.itemId].location = {
            kind: 'CARRIED',
            id: a.actorId
        };
        return;
    }
    if (a.type === 'TOOL_START') {
        m.job = clone(p.job);
        return;
    }
    if (a.type === 'TOOL_CANCEL') {
        if (m.job?.serviceId) m.services.contracts.find((c)=>c.id === m.job.serviceId).status = 'RETURN_DUE';
        m.job = null;
        return;
    }
    equipmentWear(s, 'workbench');
    const j = m.job;
    j.worked = p.worked;
    j.last = s.simMinute;
    if (!p.complete) return;
    if (j.kind === 'DIAGNOSE') {
        const t = st.items[j.target], remaining = m.durability[t.id], cap = toolCapacity(m, t.id, t.kind), plan = repairProcedure(t.kind, remaining, cap);
        m.diagnostics.reports[t.id] = {
            remaining,
            cap,
            minute: s.simMinute,
            code: !plan || plan.structural && cap <= Math.ceil(spec(t).max / 2) ? 'IRREPARABLE' : plan.code
        };
        m.job = null;
        return;
    }
    let target = j.target;
    const material = st.items[j.inputs[0]];
    if (j.kind === 'CRAFT' || j.kind === 'RECYCLE') {
        target = `tool-made-${s.version + 1}`;
        const output = j.kind === 'RECYCLE' ? SALVAGE_OUTPUTS[material.kind] : j.recipe ? MANUFACTURING_RECIPES[j.recipe].output : 'trowel';
        const i = make(target, output, material.owner.kind === 'RESIDENT' ? material.owner.id : null);
        i.location = {
            kind: 'CARRIED',
            id: j.actorId
        };
        add(s, i);
        if (j.kind === 'RECYCLE') delete m.diagnostics.reports[material.id];
    } else {
        const t = st.items[target];
        if (m.diagnostics && j.procedure) {
            if (j.procedure.structural) m.diagnostics.fatigue[t.id] = (m.diagnostics.fatigue[t.id] ?? 0) + 2;
            const cap = toolCapacity(m, t.id, t.kind);
            m.durability[t.id] = j.procedure.structural ? cap : Math.min(cap, m.durability[t.id] + Math.ceil(cap / 2));
            t.condition = condition(m.durability[t.id], cap);
            delete m.diagnostics.reports[t.id];
        } else {
            m.durability[t.id] = spec(t).max;
            t.condition = 'GOOD';
        }
    }
    for (const id of j.inputs){
        const i = st.items[id];
        i.quantity = 0;
        i.location = {
            kind: 'STORAGE',
            id: 'house-cabinet'
        };
    }
    m.receipts.push({
        id: `tool-receipt-${s.version + 1}`,
        actorId: j.actorId,
        kind: j.kind,
        target: target,
        inputs: clone(j.inputs),
        minute: s.simMinute,
        ...j.recipe ? {
            recipe: j.recipe
        } : {}
    });
    if (j.serviceId) {
        const c = m.services.contracts.find((c)=>c.id === j.serviceId);
        c.output = target;
        c.status = 'READY';
    }
    m.job = null;
}
export function gardenTool(s, id, phase) {
    const m = s.property?.maintenance;
    if (!m) return null;
    const i = hands(s, id).filter((i)=>(accessible(i, id) || activeToolContract(s, i.id)?.status === 'BORROWED' && activeToolContract(s, i.id)?.recipientId === id && s.simMinute < activeToolContract(s, i.id).acceptedAt + activeToolContract(s, i.id).duration) && !activeToolService(s, i.id) && activeToolContract(s, i.id)?.status !== 'OFFERED' && spec(i)?.phase === phase && (m.durability[i.id] ?? 0) > 0 && !toolReserved(s, i.id)).sort((a, b)=>a.id.localeCompare(b.id))[0];
    return i ? {
        id: i.id,
        remaining: m.durability[i.id] - 1
    } : null;
}
export function validateMaintenance(s) {
    const m = s.property?.maintenance;
    if (!m) return;
    const st = s.property;
    if (m.schemaVersion !== 1 || !m.roots || !m.durability || !Array.isArray(m.orders) || !Array.isArray(m.receipts)) fail('TOOL_STATE_INVALID');
    if (m.infrastructure && (!m.services || m.infrastructure.schemaVersion !== 1)) fail('TOOL_INFRASTRUCTURE_INVALID');
    const e = equipmentState(s);
    if (e) {
        if (e.schemaVersion !== 1 || e.doorRepairs !== undefined && !Array.isArray(e.doorRepairs) || !exact(e.condition, [
            'workbench',
            'stove',
            ...e.condition.pump !== undefined ? [
                'pump'
            ] : [],
            ...e.condition.computer !== undefined ? [
                'computer'
            ] : [],
            ...e.doorRepairs ? (s.localSpace?.config.doors ?? []).map((d)=>doorKey(d.id)) : []
        ]) || e.condition.pump !== undefined && !s.water || Object.values(e.condition).some((n)=>typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > EQUIPMENT_MAX) || !Number.isSafeInteger(e.completed) || e.completed < 0) fail('TOOL_EQUIPMENT_INVALID');
        const j = e.job;
        if (j && (!s.people[j.actorId] || !knownEquipment(s, j.equipment) || e.condition[j.equipment] === undefined || e.condition[j.equipment] > 60 || equipmentInUse(s, j.equipment) || !Number.isSafeInteger(j.worked) || j.worked < 0 || j.worked >= equipmentDuration(j) || j.last !== j.startedAt + j.worked || j.last > s.simMinute || (isDoor(j.equipment) ? !j.materialId || doorMaterial(s, j.actorId, j.equipment, j.materialId) !== j.materialId : j.materialId !== undefined) || j.toolId !== null && (!m.roots[j.toolId] || st.items[j.toolId]?.location.kind !== 'CARRIED' || st.items[j.toolId]?.location.id !== j.actorId || st.items[j.toolId]?.kind !== (j.equipment === 'workbench' ? 'hammer' : 'screwdriver')))) fail('TOOL_EQUIPMENT_INVALID');
    }
    const consumed = new Set();
    const outputs = new Set();
    if (m.manufacturing && (!m.diagnostics || m.manufacturing.schemaVersion !== 1)) fail('TOOL_MANUFACTURING_INVALID');
    for (const r of m.receipts){
        if (!st.items[r.target] || !s.people[r.actorId] || r.minute > s.simMinute) fail('TOOL_RECEIPT_INVALID');
        if (r.recipe || r.kind === 'RECYCLE') {
            const output = m.roots[r.target], sources = r.inputs.map((id)=>m.roots[id]);
            if (!m.manufacturing || !output || outputs.has(r.target) || r.inputs.includes(r.target) || !sources.every(Boolean)) fail('TOOL_MANUFACTURING_RECEIPT');
            if (r.recipe) {
                if (r.kind !== 'CRAFT' || !isRecipe(r.recipe)) fail('TOOL_MANUFACTURING_RECEIPT');
                const recipe = MANUFACTURING_RECIPES[r.recipe];
                if (output.kind !== recipe.output || sources.length !== recipe.inputs.length || sources.some((i, n)=>i.kind !== recipe.inputs[n])) fail('TOOL_MANUFACTURING_RECEIPT');
            } else if (sources.length !== 1 || SALVAGE_OUTPUTS[sources[0].kind] !== output.kind || m.durability[sources[0].id] !== 0) fail('TOOL_MANUFACTURING_RECEIPT');
            if (r.inputs.some((id)=>st.items[id]?.owner.kind !== output.owner.kind || st.items[id]?.owner.id !== output.owner.id)) fail('TOOL_MANUFACTURING_OWNER');
            outputs.add(r.target);
        }
        for (const id of r.inputs){
            if (consumed.has(id) || !m.roots[id] || st.items[id]?.quantity !== 0) fail('TOOL_CONSUMPTION_INVALID');
            consumed.add(id);
        }
    }
    for (const r of e?.doorRepairs ?? []){
        if (!s.localSpace?.config.doors.some((d)=>d.id === r.doorId) || !isKnownResident(s, r.actorId) || !Number.isSafeInteger(r.minute) || r.minute > s.simMinute || consumed.has(r.materialId) || m.roots[r.materialId]?.kind !== 'repairkit' || st.items[r.materialId]?.quantity !== 0) fail('TOOL_CONSUMPTION_INVALID');
        consumed.add(r.materialId);
    }
    const orderIds = new Set();
    for (const o of m.orders){
        if (orderIds.has(o.id) || !isKnownResident(s, o.actorId) || !kindOf(o.kind) || o.price !== TOOL_CATALOG[o.kind].price || o.due !== o.at + 90 || o.at > s.simMinute || ![
            'EARNED',
            'PERSONAL',
            'COMMUNITY'
        ].includes(o.fund) || o.fund === 'COMMUNITY' && (o.kind !== 'repairkit' || typeof o.proposalId !== 'string' || !s.communityConsent?.proposals[o.proposalId] || s.communityConsent.proposals[o.proposalId].summary !== COMMUNITY_REPAIR_SUMMARY || s.communityConsent.proposals[o.proposalId].status !== 'APPROVED' || s.communityConsent.proposals[o.proposalId].proposerId !== o.actorId || m.orders.filter((x)=>x.proposalId === o.proposalId).length !== 1 || o.delivered && m.roots[o.id]?.owner.kind !== 'COMMUNITY') || o.fund !== 'COMMUNITY' && o.proposalId !== undefined || o.delivered !== !!m.roots[o.id]) fail('TOOL_ORDER_INVALID');
        orderIds.add(o.id);
    }
    for (const [id, r] of Object.entries(m.roots)){
        const i = st.items[id], k = spec(r);
        if (!k || !i || r.quantity !== 1 || i.kind !== r.kind || i.quantity !== (consumed.has(id) ? 0 : 1)) fail('TOOL_ROOT_INVALID');
        const n = m.durability[id], cap = toolCapacity(m, id, i.kind);
        if (k.max ? !Number.isSafeInteger(n) || n < 0 || n > cap || i.condition !== condition(n, cap) : n !== undefined) fail('TOOL_DURABILITY_INVALID');
    }
    if (Object.keys(m.durability).some((id)=>!m.roots[id])) fail('TOOL_DURABILITY_INVALID');
    if (m.diagnostics) {
        const d = m.diagnostics;
        if (!d.reports || !d.fatigue) fail('TOOL_DIAGNOSTICS_INVALID');
        for (const [id, f] of Object.entries(d.fatigue)){
            const k = m.roots[id] && spec(m.roots[id]);
            if (!k?.max || !Number.isSafeInteger(f) || f < 0 || f % 2 || f > Math.floor(k.max / 2) + 1) fail('TOOL_FATIGUE_INVALID');
        }
        for (const [id, r] of Object.entries(d.reports)){
            const i = m.roots[id];
            if (!i || !spec(i)?.max || r.remaining !== m.durability[id] || r.cap !== toolCapacity(m, id, i.kind) || !Number.isSafeInteger(r.minute) || r.minute > s.simMinute || r.remaining >= r.cap) fail('TOOL_DIAGNOSIS_INVALID');
            const plan = repairProcedure(i.kind, r.remaining, r.cap);
            if (r.code !== (!plan || plan.structural && r.cap <= Math.ceil(spec(i).max / 2) ? 'IRREPARABLE' : plan.code)) fail('TOOL_DIAGNOSIS_INVALID');
        }
    }
    if (m.trade) {
        if (!m.manufacturing || m.trade.schemaVersion !== 1 || !Array.isArray(m.trade.contracts)) fail('TOOL_TRADE_INVALID');
        const ids = new Set(), active = new Set();
        for (const c of m.trade.contracts){
            const i = st.items[c.itemId];
            if (ids.has(c.id) || !i || !m.roots[c.itemId] || !s.people[c.ownerId] || !s.people[c.recipientId] || c.ownerId === c.recipientId || ![
                'SALE',
                'LOAN'
            ].includes(c.kind) || ![
                'OFFERED',
                'CANCELLED',
                'SOLD',
                'BORROWED',
                'RETURNED'
            ].includes(c.status) || !Number.isSafeInteger(c.offeredAt) || c.offeredAt > s.simMinute || c.expires !== c.offeredAt + 15 || !Number.isSafeInteger(c.price) || !Number.isSafeInteger(c.duration) || (c.kind === 'SALE' ? c.price < 1 || c.price > TOOL_CATALOG[i.kind].price || c.duration !== 0 || [
                'BORROWED',
                'RETURNED'
            ].includes(c.status) : c.price !== 0 || c.duration < 15 || c.duration > 240 || !spec(i)?.max || c.status === 'SOLD')) fail('TOOL_TRADE_RECORD');
            ids.add(c.id);
            if ([
                'SOLD',
                'BORROWED',
                'RETURNED'
            ].includes(c.status) ? !Number.isSafeInteger(c.acceptedAt) || c.acceptedAt < c.offeredAt || c.acceptedAt >= c.expires || c.acceptedAt > s.simMinute : c.acceptedAt !== undefined) fail('TOOL_TRADE_TIME');
            if ([
                'SOLD',
                'CANCELLED',
                'RETURNED'
            ].includes(c.status) ? !Number.isSafeInteger(c.closedAt) || c.closedAt < (c.acceptedAt ?? c.offeredAt) || c.closedAt > s.simMinute : c.closedAt !== undefined) fail('TOOL_TRADE_TIME');
            if (c.status === 'SOLD' ? ![
                'EARNED',
                'PERSONAL'
            ].includes(c.fund) : c.fund !== undefined) fail('TOOL_TRADE_FUND');
            if (c.status === 'BORROWED' || c.status === 'OFFERED' && s.simMinute < c.expires) {
                if (active.has(i.id) || i.quantity !== 1 || i.owner.kind !== 'RESIDENT' || i.owner.id !== c.ownerId || i.location.kind !== 'CARRIED' || i.location.id !== (c.status === 'BORROWED' ? c.recipientId : c.ownerId) || maintenanceReserved(s, i.id)) fail('TOOL_TRADE_ACTIVE');
                active.add(i.id);
            }
        }
    }
    if (m.services) {
        if (!m.trade || m.services.schemaVersion !== 1 || !Array.isArray(m.services.contracts)) fail('TOOL_SERVICES_INVALID');
        const seen = new Set(), busy = new Set();
        for (const c of m.services.contracts){
            if (seen.has(c.id) || !s.people[c.clientId] || !s.people[c.workerId] || c.clientId === c.workerId || ![
                'REPAIR',
                'CRAFT'
            ].includes(c.kind) || ![
                'OFFERED',
                'ACTIVE',
                'READY',
                'RETURN_DUE',
                'COMPLETED',
                'CANCELLED'
            ].includes(c.status) || !Number.isSafeInteger(c.price) || c.price < 0 || c.price > 1000 || !Number.isSafeInteger(c.offeredAt) || c.offeredAt > s.simMinute || c.expires !== c.offeredAt + 15 || !Array.isArray(c.inputs) || c.inputs.length < 1 || c.inputs.length > 2 || new Set(c.inputs).size !== c.inputs.length || c.inputs.some((id)=>!m.roots[id])) fail('TOOL_SERVICE_RECORD');
            seen.add(c.id);
            if (c.kind === 'CRAFT' ? !isRecipe(c.target) || MANUFACTURING_RECIPES[c.target].inputs.length !== c.inputs.length || c.inputs.some((id, n)=>m.roots[id].kind !== MANUFACTURING_RECIPES[c.target].inputs[n]) : !m.roots[c.target] || c.inputs.includes(c.target)) fail('TOOL_SERVICE_RECORD');
            if (c.acceptedAt !== undefined ? !Number.isSafeInteger(c.acceptedAt) || c.acceptedAt < c.offeredAt || c.acceptedAt >= c.expires || c.acceptedAt > s.simMinute || ![
                'PERSONAL',
                'EARNED'
            ].includes(c.fund) : c.fund !== undefined || ![
                'OFFERED',
                'CANCELLED'
            ].includes(c.status)) fail('TOOL_SERVICE_TIME');
            if ([
                'COMPLETED',
                'CANCELLED'
            ].includes(c.status) ? !Number.isSafeInteger(c.closedAt) || c.closedAt < (c.acceptedAt ?? c.offeredAt) || c.closedAt > s.simMinute : c.closedAt !== undefined) fail('TOOL_SERVICE_TIME');
            if ([
                'READY',
                'COMPLETED'
            ].includes(c.status)) {
                const r = m.receipts.find((r)=>r.target === c.output && r.actorId === c.workerId && r.kind === c.kind && r.inputs.length === c.inputs.length && r.inputs.every((id, n)=>id === c.inputs[n]) && r.minute >= c.acceptedAt);
                if (!r || c.kind === 'REPAIR' && c.output !== c.target || c.kind === 'CRAFT' && r.recipe !== c.target) fail('TOOL_SERVICE_OUTPUT');
            } else if (c.output !== undefined) fail('TOOL_SERVICE_OUTPUT');
            if (serviceOpen(c, s.simMinute)) {
                if (busy.has(c.clientId) || busy.has(c.workerId)) fail('TOOL_SERVICE_CONFLICT');
                busy.add(c.clientId);
                busy.add(c.workerId);
                for (const id of serviceItems(c)){
                    const i = st.items[id];
                    if (!i || i.quantity !== 1 || i.owner.kind !== 'RESIDENT' || i.owner.id !== c.clientId || i.location.kind !== 'CARRIED' || i.location.id !== (c.status === 'OFFERED' ? c.clientId : c.workerId) || activeToolContract(s, id)) fail('TOOL_SERVICE_CUSTODY');
                }
            }
        }
    }
    const j = m.job;
    if (j) {
        const service = j.serviceId ? m.services?.contracts.find((c)=>c.id === j.serviceId) : undefined;
        if (j.serviceId && (!service || service.status !== 'ACTIVE' || service.workerId !== j.actorId || service.kind !== j.kind || service.inputs.join() !== j.inputs.join() || (j.kind === 'REPAIR' ? service.target !== j.target : service.target !== j.recipe))) fail('TOOL_SERVICE_JOB');
        if (j.recipe && (!m.manufacturing || j.kind !== 'CRAFT' || !isRecipe(j.recipe))) fail('TOOL_JOB_INVALID');
        if (!s.people[j.actorId] || ![
            'REPAIR',
            'CRAFT',
            ...m.diagnostics ? [
                'DIAGNOSE'
            ] : [],
            ...m.manufacturing ? [
                'RECYCLE'
            ] : []
        ].includes(j.kind) || !Number.isSafeInteger(j.worked) || j.worked < 0 || j.worked >= toolJobDuration(j) || j.last !== j.at + j.worked || j.last > s.simMinute || new Set(j.inputs).size !== j.inputs.length || [
            ...j.inputs,
            ...j.target ? [
                j.target
            ] : []
        ].some((id)=>!hands(s, j.actorId).some((i)=>i.id === id && (accessible(i, j.actorId) || !!service && i.owner.id === service.clientId && serviceItems(service).includes(id))))) fail('TOOL_JOB_INVALID');
    }
}
