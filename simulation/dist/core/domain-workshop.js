import { isKnownResident } from './domain-emigration.js';
import { workshopOnDuty } from './domain-workshop-state.js';
export { workshopOnDuty } from './domain-workshop-state.js';
import { toolBusy, equipmentAvailable, equipmentWear, equipmentState } from './domain-tool-state.js';
import { gardenActorJob } from './domain-garden-state.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { buildingProductionStations } from './construction-catalog.js';
import { assemblyRecipeById, practiceProgress } from './workshop-recipes.js';
import { practiceStudyEvidence } from './study-capabilities.js';
import { careActivity, careNeeds } from './domain-house-care.js';
import { marketOnDuty } from './local-market-state.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
import { lifeHunger } from './domain-life-needs.js';
const fail = (code)=>{
    throw new WorldError(code, code);
};
const id = (s)=>typeof s === 'string' && /^craft-[A-Za-z0-9_-]{8,64}$/.test(s);
const own = (v, key)=>Object.prototype.hasOwnProperty.call(v, key);
const exact = (a, fields)=>!!a && typeof a === 'object' && !Array.isArray(a) && Object.keys(a).length === fields.length && Object.keys(a).every((k)=>fields.includes(k));
const initial = ()=>({
        schemaVersion: 1,
        jobs: {},
        receipts: []
    });
const byId = (a, b)=>a.id.localeCompare(b.id, 'en');
export const HOUSE_PRACTICE_STATION = 'house-workbench';
export function housePracticeStation(s) {
    const mark = s.localSpace?.config?.autonomy?.landmarks.find((p)=>p.id === HOUSE_PRACTICE_STATION && p.contextId === 'work');
    const cabinet = s.property?.storages['house-cabinet'];
    return s.memory?.config.ruleVersion === 4 && mark && cabinet?.ownerKind === 'COMMUNITY' && cabinet.kind === 'CABINET' ? {
        structureId: HOUSE_PRACTICE_STATION,
        storageId: cabinet.id,
        contextId: mark.contextId,
        x: mark.x,
        y: mark.y,
        recipeIds: [
            'assembly:candle-set'
        ]
    } : undefined;
}
const stationFor = (s, structureId)=>structureId === HOUSE_PRACTICE_STATION ? housePracticeStation(s) : buildingProductionStations(Object.values(s.construction?.structures ?? {})).find((p)=>p.structureId === structureId);
function present(s, actorId, structureId) {
    if (s.people[actorId]?.kind !== 'NPC') fail('WORKSHOP_ACTOR_INVALID');
    const station = stationFor(s, structureId);
    if (!station) fail('WORKSHOP_NOT_BUILT');
    const pos = s.localSpace?.positions[actorId];
    if (s.people[actorId].contextId !== station.contextId || !pos?.tile || pos.goal || pos.tile.x !== station.x || pos.tile.y !== station.y || s.scheduler.agents[actorId]?.transit) fail('WORKSHOP_NOT_AT_STATION');
    return station;
}
function jobFor(s, jobId, actorId) {
    const job = s.property?.workshop?.jobs[jobId];
    if (!job || job.actorId !== actorId) fail('WORKSHOP_JOB_NOT_FOUND');
    return job;
}
function available(s, storageId, recipeId, houseActorId) {
    const recipe = assemblyRecipeById(recipeId);
    if (!recipe || !s.property) fail('WORKSHOP_RECIPE_UNAVAILABLE');
    const items = Object.values(s.property.items).filter((item)=>(houseActorId ? item.location.kind === 'CARRIED' && item.location.id === houseActorId : item.location.kind === 'STORAGE' && item.location.id === storageId) && item.quantity > 0 && item.access === 'COMMUNITY' && item.owner.kind === 'COMMUNITY').sort(byId);
    if (houseActorId) {
        const batch = items.find((i)=>i.kind === 'candle' && i.quantity === 2);
        if (recipeId !== 'assembly:candle-set' || !batch) fail('WORKSHOP_MATERIALS_MISSING');
        return [
            {
                itemId: batch.id,
                quantity: 2
            }
        ];
    }
    const selected = [];
    for (const [kind, required] of Object.entries(recipe.inputs)){
        let left = required;
        for (const item of items.filter((i)=>i.kind === kind)){
            const qty = Math.min(item.quantity, left);
            if (qty) {
                selected.push({
                    itemId: item.id,
                    quantity: qty
                });
                left -= qty;
            }
            if (!left) break;
        }
        if (left) fail('WORKSHOP_MATERIALS_MISSING');
    }
    return selected;
}
function practiceAvailable(s, actorId) {
    const care = careNeeds(s, actorId);
    if ((lifeHunger(s, actorId) ?? 0) >= FOOD_POLICY_THRESHOLD_V1 || (care?.bladder ?? 0) >= 85 || (care?.hygiene ?? 100) <= 43 || careActivity(s, actorId) || s.water?.task?.actorId === actorId || marketOnDuty(s.localMarket, actorId, s.simMinute) || s.civicGreen?.job?.actorId === actorId || s.livelihood?.active?.actorId === actorId || !!gardenActorJob(s.garden, actorId) || s.life?.schemaVersion === 2 && s.life.supply?.task?.actorId === actorId || s.construction?.project?.workerId === actorId && [
        'ASSIGNED',
        'WORKING'
    ].includes(s.construction.project.status) || s.cognition?.intentLedger?.pending?.[actorId] || Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === actorId)) fail('WORKSHOP_PRACTICE_UNAVAILABLE');
}
export function prepareWorkshopAction(s, a) {
    if (!s.property || !s.construction && !housePracticeStation(s)) fail('WORKSHOP_UNAVAILABLE');
    if (a.type === 'WORKSHOP_START') {
        if (toolBusy(s, a.actorId) || (s.property?.maintenance?.job || equipmentState(s)?.job) && a.structureId === HOUSE_PRACTICE_STATION) fail('WORKSHOP_BUSY');
        if (!exact(a, a.purpose === undefined ? [
            'type',
            'actorId',
            'structureId',
            'recipeId',
            'jobId'
        ] : [
            'type',
            'actorId',
            'structureId',
            'recipeId',
            'jobId',
            'purpose',
            ...a.practiceVersion !== undefined ? [
                'practiceVersion'
            ] : []
        ]) || a.purpose !== undefined && a.purpose !== 'PRACTICE' || a.practiceVersion !== undefined && (a.practiceVersion !== 2 || a.purpose !== 'PRACTICE') || !id(a.jobId)) fail('WORKSHOP_INVALID_ACTION');
        if (a.structureId === HOUSE_PRACTICE_STATION && (a.purpose !== 'PRACTICE' || a.practiceVersion !== 2)) fail('WORKSHOP_RECIPE_UNAVAILABLE');
        const station = present(s, a.actorId, a.structureId);
        if (!station.recipeIds.includes(a.recipeId) || !assemblyRecipeById(a.recipeId)) fail('WORKSHOP_RECIPE_UNAVAILABLE');
        const ledger = s.property.workshop ?? initial();
        if (s.livelihood?.active?.actorId === a.actorId || !!gardenActorJob(s.garden, a.actorId) || s.life?.schemaVersion === 2 && s.life.supply?.task?.actorId === a.actorId || s.construction?.project?.workerId === a.actorId && [
            'ASSIGNED',
            'WORKING'
        ].includes(s.construction.project.status)) fail('WORKSHOP_ACTOR_BUSY');
        if (own(ledger.jobs, a.jobId) || ledger.receipts.some((r)=>r.id === a.jobId) || Object.values(ledger.jobs).some((j)=>j.structureId === a.structureId)) fail('WORKSHOP_BUSY');
        if (Object.values(ledger.jobs).some((j)=>j.actorId === a.actorId)) fail('WORKSHOP_ACTOR_BUSY');
        let studyEventId;
        let requiredMinutes;
        if (a.purpose === 'PRACTICE') {
            practiceAvailable(s, a.actorId);
            const studyObjectId = assemblyRecipeById(a.recipeId)?.practiceStudyObjectId;
            const evidence = studyObjectId ? practiceStudyEvidence(s.memory?.byNpc[a.actorId]?.records ?? [], a.actorId, s.simMinute, studyObjectId) : undefined;
            if (s.memory?.config.ruleVersion !== 4 || !evidence) fail('WORKSHOP_PRACTICE_EVIDENCE_REQUIRED');
            if (a.practiceVersion === 2) {
                const progress = practiceProgress(ledger.receipts, a.actorId, a.recipeId, s.simMinute);
                if (!progress.eligible) fail('WORKSHOP_PRACTICE_LIMIT');
                requiredMinutes = progress.requiredMinutes;
            } else if (ledger.receipts.some((r)=>r.actorId === a.actorId && r.recipeId === a.recipeId && r.purpose === 'PRACTICE')) fail('WORKSHOP_PRACTICE_ALREADY_COMPLETED');
            studyEventId = evidence.sourceEventId;
        }
        if (a.structureId === HOUSE_PRACTICE_STATION && !equipmentAvailable(s, 'workbench', requiredMinutes ?? assemblyRecipeById(a.recipeId).workMinutes)) fail('WORKSHOP_BUSY');
        available(s, station.storageId, a.recipeId, a.structureId === HOUSE_PRACTICE_STATION ? a.actorId : undefined);
        const job = {
            id: a.jobId,
            actorId: a.actorId,
            structureId: a.structureId,
            recipeId: a.recipeId,
            startedAt: s.simMinute,
            workedMinutes: 0,
            lastWorkedAt: null,
            ...studyEventId ? {
                purpose: 'PRACTICE',
                studyEventId
            } : {},
            ...a.practiceVersion === 2 ? {
                practiceVersion: 2,
                requiredMinutes
            } : {}
        };
        return {
            type: 'WorkshopStartedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                job
            }
        };
    }
    if (!exact(a, [
        'type',
        'actorId',
        'jobId'
    ]) || !id(a.jobId)) fail('WORKSHOP_INVALID_ACTION');
    const job = jobFor(s, a.jobId, a.actorId);
    if (a.type === 'WORKSHOP_CANCEL') return {
        type: 'WorkshopCancelledV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'INTERNAL',
        payload: {
            jobId: job.id,
            ...job.purpose === 'PRACTICE' ? {
                purpose: job.purpose,
                studyEventId: job.studyEventId,
                recipeId: job.recipeId,
                workedMinutes: job.workedMinutes
            } : {}
        }
    };
    if (job.purpose === 'PRACTICE') practiceAvailable(s, a.actorId);
    const station = present(s, a.actorId, job.structureId);
    const recipe = assemblyRecipeById(job.recipeId);
    if (!recipe || !station.recipeIds.includes(recipe.id)) fail('WORKSHOP_RECIPE_UNAVAILABLE');
    if (a.type === 'WORKSHOP_WORK_MINUTE') {
        if (job.workedMinutes >= (job.requiredMinutes ?? recipe.workMinutes) || job.lastWorkedAt === s.simMinute || s.simMinute <= job.startedAt) fail('WORKSHOP_MINUTE_UNAVAILABLE');
        available(s, station.storageId, job.recipeId, job.structureId === HOUSE_PRACTICE_STATION ? a.actorId : undefined);
        return {
            type: 'WorkshopMinuteConfirmedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                jobId: job.id,
                minute: s.simMinute
            }
        };
    }
    if (a.type === 'WORKSHOP_COMPLETE') {
        if (job.workedMinutes !== (job.requiredMinutes ?? recipe.workMinutes)) fail('WORKSHOP_NOT_FINISHED');
        const consumed = available(s, station.storageId, job.recipeId, job.structureId === HOUSE_PRACTICE_STATION ? a.actorId : undefined);
        const outputId = `made-${job.id}`;
        if (s.property.items[outputId]) fail('WORKSHOP_DUPLICATE_OUTPUT');
        const output = {
            id: outputId,
            kind: recipe.output.kind,
            title: recipe.output.title,
            quantity: recipe.output.quantity,
            unit: recipe.output.unit,
            condition: 'GOOD',
            owner: {
                kind: 'COMMUNITY',
                id: null
            },
            location: job.structureId === HOUSE_PRACTICE_STATION ? {
                kind: 'CARRIED',
                id: a.actorId
            } : {
                kind: 'STORAGE',
                id: station.storageId
            },
            access: 'COMMUNITY'
        };
        const receipt = {
            id: job.id,
            structureId: job.structureId,
            actorId: a.actorId,
            recipeId: job.recipeId,
            minute: s.simMinute,
            startedAt: job.startedAt,
            workedMinutes: job.workedMinutes,
            consumed,
            outputId,
            ...job.purpose === 'PRACTICE' ? {
                purpose: job.purpose,
                studyEventId: job.studyEventId
            } : {},
            ...job.practiceVersion === 2 ? {
                practiceVersion: 2,
                requiredMinutes: job.requiredMinutes
            } : {}
        };
        return {
            type: 'WorkshopCompletedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: job.purpose === 'PRACTICE' ? 'PRIVATE' : 'PUBLIC',
            payload: {
                jobId: job.id,
                receipt,
                output
            }
        };
    }
    return fail('WORKSHOP_INVALID_ACTION');
}
export function applyWorkshopEvent(s, type, p) {
    const property = s.property;
    const ledger = property.workshop ?? (property.workshop = initial());
    if (type === 'WorkshopStartedV1') ledger.jobs[p.job.id] = clone(p.job);
    else if (type === 'WorkshopMinuteConfirmedV1') {
        const job = ledger.jobs[p.jobId];
        if (job.structureId === HOUSE_PRACTICE_STATION) equipmentWear(s, 'workbench');
        job.workedMinutes++;
        job.lastWorkedAt = p.minute;
    } else if (type === 'WorkshopCompletedV1') {
        for (const line of p.receipt.consumed){
            const item = property.items[line.itemId];
            item.quantity -= line.quantity;
            if (p.receipt.structureId === HOUSE_PRACTICE_STATION && item.quantity === 0) item.location = {
                kind: 'STORAGE',
                id: 'house-cabinet'
            };
        }
        property.items[p.output.id] = clone(p.output);
        ledger.receipts.push(clone(p.receipt));
        delete ledger.jobs[p.jobId];
    } else if (type === 'WorkshopCancelledV1') delete ledger.jobs[p.jobId];
}
export function validateWorkshop(s) {
    const property = s.property, ledger = property?.workshop;
    if (!ledger) return;
    if (ledger.schemaVersion !== 1 || !ledger.jobs || !Array.isArray(ledger.receipts)) fail('WORKSHOP_STATE_INVALID');
    const priorReceipts = [];
    const validDuration = (v, prior)=>{
        if (v.practiceVersion === undefined) return v.requiredMinutes === undefined && (v.purpose !== 'PRACTICE' || !prior.some((r)=>r.actorId === v.actorId && r.recipeId === v.recipeId && r.purpose === 'PRACTICE' && r.minute <= v.startedAt));
        const progress = practiceProgress(prior, v.actorId, v.recipeId, v.startedAt);
        return v.practiceVersion === 2 && v.purpose === 'PRACTICE' && progress.eligible && v.requiredMinutes === progress.requiredMinutes;
    };
    const validPurpose = (v)=>v.purpose === undefined ? v.studyEventId === undefined : v.purpose === 'PRACTICE' && typeof v.studyEventId === 'string' && v.studyEventId.length > 0 && s.memory?.config.ruleVersion === 4;
    const seen = new Set(), busy = new Set(), assignedActors = new Set();
    let lastReceiptMinute = 0;
    for (const [key, job] of Object.entries(ledger.jobs)){
        const station = stationFor(s, job.structureId), recipe = assemblyRecipeById(job.recipeId);
        if (job.structureId === HOUSE_PRACTICE_STATION && (job.purpose !== 'PRACTICE' || job.practiceVersion !== 2)) fail('WORKSHOP_JOB_INVALID');
        if (!validPurpose(job) || !validDuration(job, ledger.receipts) || !id(job.id) || key !== job.id || !s.people[job.actorId] || !station || !recipe || !station.recipeIds.includes(job.recipeId) || busy.has(job.structureId) || assignedActors.has(job.actorId) || !Number.isSafeInteger(job.startedAt) || job.startedAt > s.simMinute || !Number.isSafeInteger(job.workedMinutes) || job.workedMinutes < 0 || job.workedMinutes > (job.requiredMinutes ?? recipe.workMinutes) || job.lastWorkedAt !== null && (!Number.isSafeInteger(job.lastWorkedAt) || job.lastWorkedAt > s.simMinute || job.lastWorkedAt <= job.startedAt)) fail('WORKSHOP_JOB_INVALID');
        busy.add(job.structureId);
        assignedActors.add(job.actorId);
        seen.add(job.id);
    }
    for (const receipt of ledger.receipts){
        const station = stationFor(s, receipt.structureId), recipe = assemblyRecipeById(receipt.recipeId);
        if (receipt.structureId === HOUSE_PRACTICE_STATION && (receipt.purpose !== 'PRACTICE' || receipt.practiceVersion !== 2)) fail('WORKSHOP_RECEIPT_INVALID');
        if (!validPurpose(receipt) || !validDuration(receipt, priorReceipts) || !id(receipt.id) || seen.has(receipt.id) || !station || !recipe || !station.recipeIds.includes(receipt.recipeId) || !isKnownResident(s, receipt.actorId) || receipt.workedMinutes !== (receipt.requiredMinutes ?? recipe.workMinutes) || !Number.isSafeInteger(receipt.minute) || receipt.minute > s.simMinute || receipt.minute < lastReceiptMinute || receipt.minute < receipt.startedAt + receipt.workedMinutes || receipt.outputId !== `made-${receipt.id}` || !property.items[receipt.outputId] || !Array.isArray(receipt.consumed) || !receipt.consumed.length) fail('WORKSHOP_RECEIPT_INVALID');
        priorReceipts.push(receipt);
        seen.add(receipt.id);
        lastReceiptMinute = receipt.minute;
        const totals = {};
        for (const c of receipt.consumed){
            const item = property.items[c.itemId];
            if (!item || !Number.isSafeInteger(c.quantity) || c.quantity <= 0 || item.owner.kind !== 'COMMUNITY' || item.access !== 'COMMUNITY') fail('WORKSHOP_MATERIAL_RECEIPT_INVALID');
            totals[item.kind] = (totals[item.kind] ?? 0) + c.quantity;
        }
        if (JSON.stringify(Object.entries(totals).sort()) !== JSON.stringify(Object.entries(recipe.inputs).sort())) fail('WORKSHOP_MATERIAL_RECEIPT_INVALID');
    }
}
