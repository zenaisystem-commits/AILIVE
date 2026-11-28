import { isKnownResident } from './domain-emigration.js';
import { toolReserved, toolTradeLocked } from './domain-tool-state.js';
import { careActivity } from './domain-house-care.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { assemblyRecipeById } from './workshop-recipes.js';
const HANDS = 3;
const CABINET = 'house-cabinet';
const fail = (code)=>{
    throw new WorldError(code, code);
};
const record = (x)=>!!x && typeof x === 'object' && !Array.isArray(x);
const exact = (v, k)=>record(v) && Object.keys(v).length === k.length && Object.keys(v).every((x)=>k.includes(x));
const integer = (v, min, max)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const receipt = (v)=>typeof v === 'string' && /^prop-[A-Za-z0-9_-]{6,72}$/.test(v);
const stable = (v)=>Array.isArray(v) ? `[${v.map(stable).join(',')}]` : record(v) ? `{${Object.keys(v).sort().map((k)=>`${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v);
const OWNERS = [
    'RESIDENT',
    'HOUSEHOLD',
    'COMMUNITY',
    'EXTERNAL',
    'ENTERPRISE',
    'MUNICIPAL'
], ACCESS = [
    'OWNER_ONLY',
    'HOUSEHOLD',
    'COMMUNITY'
], LOCS = [
    'STORAGE',
    'CARRIED',
    'GATE',
    'TRANSIT'
], VERBS = [
    'TAKE',
    'STORE',
    'HANDOVER',
    'GIFT',
    'RELEASE'
];
export function propertyProfile(s) {
    const c = s.localSpace?.config;
    const hp = c?.houseProfile;
    if (c?.schemaVersion !== 9 || !s.scheduler.enabled || !c.careBathroom && !hp?.careRooms || !Array.isArray(c.privateRooms) || !c.privateRooms.length || c.privateRooms.length !== Object.keys(s.people).length) return null;
    const pantry = (c.autonomy?.landmarks ?? []).find((p)=>p.id === 'house-pantry' && p.contextId === 'cafe' && (hp ? p.x === hp.pantry.x && p.y === hp.pantry.y : p.x === 44 && p.y === 8));
    if (!pantry) return null;
    const storages = {};
    storages[CABINET] = {
        id: CABINET,
        title: 'Vorratsschrank',
        contextId: hp?.cabinet.contextId ?? 'cafe',
        x: hp?.cabinet.x ?? 53,
        y: hp?.cabinet.y ?? 9,
        kind: 'CABINET',
        ownerKind: 'COMMUNITY',
        ownerId: null
    };
    const rooms = [
        ...c.privateRooms
    ].sort((a, b)=>String(a.personId).localeCompare(String(b.personId)));
    for (const r of rooms)storages[`wardrobe-${r.personId}`] = {
        id: `wardrobe-${r.personId}`,
        title: 'Kleiderschrank',
        contextId: s.cottage?.residentId === r.personId ? 'park' : 'home',
        x: hp?.wardrobes[r.personId].x ?? r.x + 1,
        y: hp?.wardrobes[r.personId].y ?? r.y + 2,
        kind: 'WARDROBE',
        ownerKind: 'RESIDENT',
        ownerId: r.personId
    };
    const item = (id, kind, title, quantity, unit, owner, locationId, access)=>({
            id,
            kind,
            title,
            quantity,
            unit,
            condition: 'GOOD',
            owner,
            location: {
                kind: 'STORAGE',
                id: locationId
            },
            access
        });
    const built = Object.values(s.construction?.structures ?? {});
    for (const structure of built)if (structure?.storage?.id) storages[structure.storage.id] = clone(structure.storage);
    const items = {};
    for (const r of rooms)items[`kit-${r.personId}`] = item(`kit-${r.personId}`, 'personal-kit', 'Persönliche Sachen', 1, 'Stück', {
        kind: 'RESIDENT',
        id: r.personId
    }, `wardrobe-${r.personId}`, 'OWNER_ONLY');
    const ids = rooms.map((r)=>String(r.personId));
    if (ids.includes('tim')) items['toolbox-tim'] = item('toolbox-tim', 'toolbox', 'Werkzeugkiste', 1, 'Stück', {
        kind: 'RESIDENT',
        id: 'tim'
    }, CABINET, 'OWNER_ONLY');
    if (ids.includes('sarah')) items['jam-sarah'] = item('jam-sarah', 'jar', 'Marmeladenglas', 1, 'Glas', {
        kind: 'RESIDENT',
        id: 'sarah'
    }, CABINET, 'OWNER_ONLY');
    items['candles'] = item('candles', 'candle', 'Kerzen', 6, 'Stück', {
        kind: 'COMMUNITY',
        id: null
    }, CABINET, 'COMMUNITY');
    items['soap'] = item('soap', 'soap', 'Seife', 3, 'Stück', {
        kind: 'COMMUNITY',
        id: null
    }, CABINET, 'COMMUNITY');
    items['first-aid'] = item('first-aid', 'first-aid', 'Verbandskasten', 1, 'Stück', {
        kind: 'HOUSEHOLD',
        id: null
    }, CABINET, 'HOUSEHOLD');
    if (Boolean(s.localSpace?.config?.houseProfile)) items['water-canister'] = item('water-canister', 'canister', 'Wasserkanister', 1, 'Stück', {
        kind: 'COMMUNITY',
        id: null
    }, CABINET, 'COMMUNITY');
    return {
        profileId: 'house-at-courtyard-property-v1',
        storages,
        items
    };
}
function person(s, id) {
    if (s.people[id]?.kind !== 'NPC') fail('PROPERTY_UNKNOWN_PERSON');
}
function atTile(s, id) {
    const p = s.localSpace?.positions[id];
    if (!p?.tile || p.goal || s.scheduler.agents[id]?.transit || careActivity(s, id)?.phase === 'IN_USE' || Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === id)) fail('PROPERTY_PERSON_UNAVAILABLE');
    return p.tile;
}
const near = (a, b)=>Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
function atStorage(s, id, st) {
    const t = atTile(s, id);
    const enclosed = st.kind === 'SHED' && Object.values(s.construction?.structures ?? {}).some((structure)=>structure.doorId && structure.storage.id === st.id);
    if (!(enclosed ? t.x === st.x && t.y === st.y : near(t, st)) || s.people[id].contextId !== st.contextId) fail('PROPERTY_NOT_AT_STORAGE');
}
function together(s, a, b) {
    if (a === b || !near(atTile(s, a), atTile(s, b))) fail('PROPERTY_PEOPLE_NOT_TOGETHER');
}
function item(s, id) {
    const it = typeof id === 'string' ? s.property.items[id] : null;
    if (!it) fail('PROPERTY_UNKNOWN_ITEM');
    return it;
}
function storage(s, id) {
    const st = typeof id === 'string' ? s.property.storages[id] : null;
    if (!st) fail('PROPERTY_UNKNOWN_STORAGE');
    return st;
}
function carried(s, actorId, it) {
    if (it.location.kind !== 'CARRIED' || it.location.id !== actorId) fail('PROPERTY_ITEM_NOT_CARRIED');
}
function handsFree(s, id) {
    if (Object.values(s.property.items).filter((i)=>i.location.kind === 'CARRIED' && i.location.id === id).length >= HANDS) fail('PROPERTY_HANDS_FULL');
}
const mayUse = (it, actorId)=>it.access !== 'OWNER_ONLY' || it.owner.kind === 'RESIDENT' && it.owner.id === actorId;
const isOwner = (it, actorId)=>it.owner.kind === 'RESIDENT' && it.owner.id === actorId;
const storageOpenFor = (st, actorId)=>st.kind !== 'WARDROBE' || st.ownerId === actorId;
function free(s, receiptId) {
    if (!s.property) fail('PROPERTY_NOT_OPEN');
    if (!receipt(receiptId)) fail('PROPERTY_INVALID_ACTION');
    if (s.property.history.some((x)=>x.id === receiptId)) fail('PROPERTY_RECEIPT_EXISTS');
}
function entry(r) {
    return {
        type: 'PropertyChangedV1',
        actorId: r.actorId,
        affectedIds: [
            r.actorId,
            ...r.otherId ? [
                r.otherId
            ] : []
        ],
        visibility: 'INTERNAL',
        payload: {
            entry: r
        }
    };
}
const rec = (base, reason)=>({
        ...base,
        kind: reason ? 'DENIED' : base.attempted,
        reason
    });
export function prepareOpenProperty(s, a) {
    const profile = propertyProfile(s);
    if (!exact(a, [
        'type',
        'actorId'
    ]) || a.actorId !== 'world' || !profile) fail('PROPERTY_UNAVAILABLE');
    if (s.property) fail('PROPERTY_ALREADY_OPEN');
    return {
        type: 'PropertyOpenedV1',
        actorId: null,
        affectedIds: [],
        visibility: 'INTERNAL',
        payload: {
            schemaVersion: 1,
            profileId: profile.profileId,
            storages: profile.storages,
            items: profile.items,
            history: []
        }
    };
}
export function preparePropertyAction(s, a) {
    if (a.type === 'PROPERTY_RELOCATE_CABINET') {
        const local = s.localSpace?.config, storage = s.property?.storages[CABINET];
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || local?.houseProfile?.layoutRevision !== 'ALW_MAIN_LAYOUT' || storage?.x !== 29 || storage.y !== 4 || storage.contextId !== 'cafe') fail('PROPERTY_CABINET_RELOCATION_UNAVAILABLE');
        return {
            type: 'PropertyCabinetRelocatedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                storage: {
                    ...storage,
                    x: 39
                }
            }
        };
    }
    const change = preparePropertyChange(s, a);
    if (a.type === 'PROPERTY_OPEN' || !s.worldId.startsWith('house-am-hof-h3_') && !s.worldId.startsWith('house-am-hof-h4_') && ![
        'h5',
        'h6',
        'h7'
    ].some((rev)=>s.worldId.startsWith(`house-am-hof-${rev}_`)) && !(a.type === 'PROPERTY_TAKE' && a.quantity !== undefined)) return change;
    const r = change.payload.entry, before = clone(s.property.items[r.itemId]);
    const quantity = a.type === 'PROPERTY_TAKE' ? a.quantity ?? before.quantity : before.quantity;
    const split = r.kind === 'TAKE' && quantity < before.quantity;
    const resultItemId = split ? `split-${r.id}` : before.id;
    const after = clone(before);
    if (r.kind !== 'DENIED') {
        after.quantity = quantity;
        after.id = resultItemId;
        if (split) {
            after.parentId = before.id;
            after.rootId = before.rootId ?? before.id;
        }
        if (r.kind === 'TAKE') after.location = {
            kind: 'CARRIED',
            id: r.actorId
        };
        if (r.kind === 'STORE' || r.kind === 'RELEASE') after.location = {
            kind: 'STORAGE',
            id: r.storageId
        };
        if (r.kind === 'HANDOVER' || r.kind === 'GIFT') after.location = {
            kind: 'CARRIED',
            id: r.otherId
        };
        if (r.kind === 'GIFT') after.owner = {
            kind: 'RESIDENT',
            id: r.otherId
        };
        if (r.kind === 'RELEASE') {
            after.owner = {
                kind: 'COMMUNITY',
                id: null
            };
            after.access = 'COMMUNITY';
        }
    }
    return entry({
        ...r,
        quantity,
        resultItemId,
        before,
        after,
        ...a.type === 'PROPERTY_TAKE' && a.quantity !== undefined ? {
            requestedQuantity: a.quantity
        } : {}
    });
}
function preparePropertyChange(s, a) {
    if (a.type === 'PROPERTY_OPEN') return prepareOpenProperty(s, a);
    free(s, a.receiptId);
    const m = s.simMinute;
    if (toolReserved(s, a.itemId) || toolTradeLocked(s, a.itemId)) fail('PROPERTY_RESERVED');
    if (a.itemId === 'water-canister' && s.water?.task && a.type !== 'PROPERTY_TAKE' && !(a.type === 'PROPERTY_STORE' && s.water.task.phase === 'STORE' && s.water.task.actorId === a.actorId)) fail('PROPERTY_RESERVED');
    if (a.type === 'PROPERTY_TAKE') {
        if (!exact(a, [
            'type',
            'actorId',
            'itemId',
            'receiptId',
            ...a.quantity !== undefined ? [
                'quantity'
            ] : []
        ])) fail('PROPERTY_INVALID_ACTION');
        person(s, a.actorId);
        const it = item(s, a.itemId);
        if (it.quantity === 0) fail('PROPERTY_EMPTY_ITEM');
        if (a.quantity !== undefined && !integer(a.quantity, 1, it.quantity)) fail('PROPERTY_INVALID_QUANTITY');
        if (s.water?.task && it.id === 'water-canister' && s.water.task.actorId !== a.actorId) fail('PROPERTY_RESERVED');
        if (it.location.kind !== 'STORAGE') fail('PROPERTY_ITEM_NOT_STORED');
        const st = storage(s, it.location.id);
        atStorage(s, a.actorId, st);
        const base = {
            id: a.receiptId,
            attempted: 'TAKE',
            actorId: a.actorId,
            otherId: null,
            itemId: it.id,
            storageId: st.id,
            minute: m
        };
        if (!storageOpenFor(st, a.actorId)) return entry(rec(base, 'STORAGE_PRIVATE'));
        if (!mayUse(it, a.actorId)) return entry(rec(base, 'OWNER_ONLY'));
        if (Object.values(s.property.workshop?.jobs ?? {}).some((job)=>{
            const workshop = s.construction?.structures[job.structureId];
            return st.id === workshop?.storage.id && !!assemblyRecipeById(job.recipeId)?.inputs[it.kind];
        })) fail('PROPERTY_RESERVED_FOR_WORKSHOP');
        handsFree(s, a.actorId);
        return entry(rec(base, null));
    }
    if (a.type === 'PROPERTY_STORE') {
        if (!exact(a, [
            'type',
            'actorId',
            'itemId',
            'storageId',
            'receiptId'
        ])) fail('PROPERTY_INVALID_ACTION');
        person(s, a.actorId);
        const it = item(s, a.itemId);
        carried(s, a.actorId, it);
        const st = storage(s, a.storageId);
        atStorage(s, a.actorId, st);
        const base = {
            id: a.receiptId,
            attempted: 'STORE',
            actorId: a.actorId,
            otherId: null,
            itemId: it.id,
            storageId: st.id,
            minute: m
        };
        if (!storageOpenFor(st, a.actorId)) return entry(rec(base, 'STORAGE_PRIVATE'));
        return entry(rec(base, null));
    }
    if (a.type === 'PROPERTY_HANDOVER' || a.type === 'PROPERTY_GIFT') {
        if (!exact(a, [
            'type',
            'actorId',
            'recipientId',
            'itemId',
            'receiptId'
        ])) fail('PROPERTY_INVALID_ACTION');
        person(s, a.actorId);
        person(s, a.recipientId);
        const it = item(s, a.itemId);
        carried(s, a.actorId, it);
        together(s, a.actorId, a.recipientId);
        const verb = a.type === 'PROPERTY_GIFT' ? 'GIFT' : 'HANDOVER';
        const base = {
            id: a.receiptId,
            attempted: verb,
            actorId: a.actorId,
            otherId: a.recipientId,
            itemId: it.id,
            storageId: null,
            minute: m
        };
        if (verb === 'GIFT' && !isOwner(it, a.actorId)) return entry(rec(base, 'NOT_OWNER'));
        handsFree(s, a.recipientId);
        return entry(rec(base, null));
    }
    if (a.type === 'PROPERTY_RELEASE') {
        if (!exact(a, [
            'type',
            'actorId',
            'itemId',
            'receiptId'
        ])) fail('PROPERTY_INVALID_ACTION');
        person(s, a.actorId);
        const it = item(s, a.itemId);
        carried(s, a.actorId, it);
        const st = storage(s, CABINET);
        atStorage(s, a.actorId, st);
        const base = {
            id: a.receiptId,
            attempted: 'RELEASE',
            actorId: a.actorId,
            otherId: null,
            itemId: it.id,
            storageId: st.id,
            minute: m
        };
        if (!isOwner(it, a.actorId)) return entry(rec(base, 'NOT_OWNER'));
        return entry(rec(base, null));
    }
    return fail('PROPERTY_INVALID_ACTION');
}
export function applyPropertyEvent(s, type, p) {
    if (type === 'PropertyOpenedV1') {
        s.property = clone(p);
        return;
    }
    if (type === 'PropertyCabinetRelocatedV1') {
        const storage = clone(p.storage);
        s.localSpace.config.houseProfile.cabinet = {
            x: storage.x,
            y: storage.y,
            contextId: storage.contextId
        };
        s.property.storages[CABINET] = storage;
        return;
    }
    const r = p.entry, st = s.property, it = st.items[r.itemId];
    if (r.after) {
        if (r.kind !== 'DENIED') {
            if (r.resultItemId !== it.id) it.quantity -= r.quantity;
            st.items[r.resultItemId] = clone(r.after);
        }
        st.history.push(clone(r));
        return;
    }
    if (r.kind === 'TAKE') it.location = {
        kind: 'CARRIED',
        id: r.actorId
    };
    else if (r.kind === 'STORE') it.location = {
        kind: 'STORAGE',
        id: r.storageId
    };
    else if (r.kind === 'HANDOVER') it.location = {
        kind: 'CARRIED',
        id: r.otherId
    };
    else if (r.kind === 'GIFT') {
        it.owner = {
            kind: 'RESIDENT',
            id: r.otherId
        };
        it.location = {
            kind: 'CARRIED',
            id: r.otherId
        };
    } else if (r.kind === 'RELEASE') {
        it.owner = {
            kind: 'COMMUNITY',
            id: null
        };
        it.access = 'COMMUNITY';
        it.location = {
            kind: 'STORAGE',
            id: r.storageId
        };
    }
    st.history.push(clone(r));
}
export function actionFromPropertyRecord(r) {
    if (r.attempted === 'TAKE') return {
        type: 'PROPERTY_TAKE',
        actorId: r.actorId,
        itemId: r.itemId,
        receiptId: r.id,
        ...r.requestedQuantity !== undefined ? {
            quantity: r.requestedQuantity
        } : {}
    };
    if (r.attempted === 'STORE') return {
        type: 'PROPERTY_STORE',
        actorId: r.actorId,
        itemId: r.itemId,
        storageId: r.storageId,
        receiptId: r.id
    };
    if (r.attempted === 'HANDOVER') return {
        type: 'PROPERTY_HANDOVER',
        actorId: r.actorId,
        recipientId: r.otherId,
        itemId: r.itemId,
        receiptId: r.id
    };
    if (r.attempted === 'GIFT') return {
        type: 'PROPERTY_GIFT',
        actorId: r.actorId,
        recipientId: r.otherId,
        itemId: r.itemId,
        receiptId: r.id
    };
    return {
        type: 'PROPERTY_RELEASE',
        actorId: r.actorId,
        itemId: r.itemId,
        receiptId: r.id
    };
}
export function validateProperty(s) {
    const st = s.property;
    if (!st) return;
    const profile = propertyProfile(s);
    if (!profile) fail('PROPERTY_STATE_INVALID');
    if (!exact(st, [
        'schemaVersion',
        'profileId',
        'storages',
        'items',
        'history',
        ...st.workshop ? [
            'workshop'
        ] : [],
        ...st.maintenance ? [
            'maintenance'
        ] : []
    ]) || st.schemaVersion !== 1 || st.profileId !== profile.profileId || !record(st.storages) || !record(st.items) || !Array.isArray(st.history)) fail('PROPERTY_STATE_INVALID');
    if (stable(st.storages) !== stable(profile.storages)) fail('PROPERTY_STORAGES_INVALID');
    if (Object.keys(profile.items).some((id)=>!st.items[id])) fail('PROPERTY_ITEMS_INVALID');
    const outputRefs = {};
    const consumedByRoot = {};
    for (const receipt of st.workshop?.receipts ?? []){
        const recipe = assemblyRecipeById(receipt.recipeId);
        if (!recipe) fail('PROPERTY_UNKNOWN_CRAFT_RECIPE');
        outputRefs[receipt.outputId] = {
            id: receipt.outputId,
            kind: recipe.output.kind,
            title: recipe.output.title,
            quantity: recipe.output.quantity,
            unit: recipe.output.unit,
            condition: 'GOOD',
            owner: {
                kind: 'COMMUNITY',
                id: null
            },
            location: {
                kind: 'STORAGE',
                id: null
            },
            access: 'COMMUNITY'
        };
        for (const line of receipt.consumed){
            const source = st.items[line.itemId];
            if (!source) fail('PROPERTY_CRAFT_INPUT_MISSING');
            const root = source.rootId ?? source.id;
            consumedByRoot[root] = (consumedByRoot[root] ?? 0) + line.quantity;
        }
    }
    for (const r of st.maintenance?.receipts ?? [])for (const id of r.inputs)consumedByRoot[id] = (consumedByRoot[id] ?? 0) + 1;
    for (const r of st.maintenance?.infrastructure?.equipment?.doorRepairs ?? [])consumedByRoot[r.materialId] = (consumedByRoot[r.materialId] ?? 0) + 1;
    const references = {
        ...profile.items,
        ...outputRefs,
        ...st.maintenance?.roots
    };
    for (const [id, ref] of Object.entries(references)){
        const total = Object.values(st.items).filter((it)=>(it.rootId ?? it.id) === id).reduce((sum, it)=>sum + it.quantity, 0);
        if (total !== ref.quantity - (consumedByRoot[id] ?? 0)) fail('PROPERTY_QUANTITY_CONSERVATION');
    }
    const hands = {};
    for (const [id, it] of Object.entries(st.items)){
        const ref = references[it.rootId ?? id];
        if (!ref || it.parentId && (!st.items[it.parentId] || !it.rootId || !id.startsWith('split-prop-'))) fail('PROPERTY_LINEAGE_INVALID');
        if (!exact(it, [
            'id',
            'kind',
            'title',
            'quantity',
            'unit',
            'condition',
            'owner',
            'location',
            'access',
            ...it.parentId ? [
                'parentId',
                'rootId'
            ] : []
        ]) || it.id !== id || it.kind !== ref.kind || it.title !== ref.title || !integer(it.quantity, 0, ref.quantity) || it.quantity === 0 && !(consumedByRoot[it.rootId ?? id] > 0) || it.unit !== ref.unit || ![
            'GOOD',
            'WORN',
            'DAMAGED'
        ].includes(it.condition) || !exact(it.owner, [
            'kind',
            'id'
        ]) || !exact(it.location, [
            'kind',
            'id'
        ]) || !OWNERS.includes(it.owner.kind) || !ACCESS.includes(it.access) || !LOCS.includes(it.location.kind)) fail('PROPERTY_ITEM_INVALID');
        if (it.owner.kind === 'RESIDENT' ? !(it.owner.id && s.people[it.owner.id]) : it.owner.id !== null) fail('PROPERTY_OWNER_INVALID');
        if (it.access === 'OWNER_ONLY' && it.owner.kind !== 'RESIDENT') fail('PROPERTY_ACCESS_INVALID');
        if (it.location.kind === 'STORAGE') {
            if (!it.location.id || !st.storages[it.location.id]) fail('PROPERTY_LOCATION_INVALID');
        } else if (it.location.kind === 'CARRIED') {
            const h = it.location.id;
            if (!h || !s.people[h] || it.quantity === 0) fail('PROPERTY_LOCATION_INVALID');
            hands[h] = (hands[h] ?? 0) + 1;
        } else if (it.location.id !== null) fail('PROPERTY_LOCATION_INVALID');
    }
    if (Object.values(hands).some((n)=>n > HANDS)) fail('PROPERTY_HANDS_INVALID');
    const seen = new Set();
    let last = 0;
    for (const r of st.history){
        if (!exact(r, [
            'id',
            'kind',
            'attempted',
            'actorId',
            'otherId',
            'itemId',
            'storageId',
            'reason',
            'minute',
            ...r.after ? [
                'quantity',
                'resultItemId',
                'before',
                'after'
            ] : [],
            ...r.requestedQuantity !== undefined ? [
                'requestedQuantity'
            ] : []
        ]) || !receipt(r.id) || seen.has(r.id) || !VERBS.includes(r.attempted) || r.kind !== 'DENIED' && r.kind !== r.attempted || r.kind === 'DENIED' !== (r.reason !== null) || !s.people[r.actorId] || r.otherId !== null && !s.people[r.otherId] || !st.items[r.itemId] || r.storageId !== null && !st.storages[r.storageId] || !integer(r.minute, last, s.simMinute)) fail('PROPERTY_RECORD_INVALID');
        seen.add(r.id);
        last = r.minute;
    }
}
