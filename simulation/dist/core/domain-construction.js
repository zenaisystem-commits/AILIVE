import { constructionBlock } from './domain-construction-worker-policy.js';
export { constructionOnDuty, constructionBlock } from './domain-construction-worker-policy.js';
import { registerMaintenanceDoor } from './domain-tool-state.js';
import { WorldError } from './types.js';
import { canonical, clone } from './canonical.js';
import { findTilePath } from './local-navigation.js';
import { contactBusy } from './domain-contact-activity.js';
import { runningAction } from './domain-action-state.js';
import { careActivity } from './domain-house-care.js';
import { blueprintById, parcelById, constructionSite, siteContains, sitesOverlap, buildingMarketSite, cottageFixtures, COTTAGE_BLUEPRINT_ID, GROCERY_BLUEPRINT_ID, FIRST_PARCEL_ID, YARD_SHED_BLUEPRINT_V1, constructionProposal, parseConstructionProposal } from './construction-catalog.js';
import { openBuildingMarket } from './domain-market-opening.js';
import { marketOnDuty } from './local-market-state.js';
import { needsCottage, canFundHousingBuild } from './domain-residential-housing.js';
import { publishCottage } from './domain-cottage.js';
import { COTTAGE_START_CENTS } from './domain-cottage-state.js';
import { delegatedApproval } from './domain-community-consent.js';
import { findCityBuildLot } from './city-construction.js';
import { cityBuildProposal } from './city-build-identity.js';
export { YARD_SHED_BLUEPRINT_V1, FIRST_PARCEL_ID, constructionProposal, parseConstructionProposal, parseYardShedProposal, yardShedProposalId, yardShedProposalSummary } from './construction-catalog.js';
export const CONSTRUCTION_PROFILE_V1 = 'p06-courtyard-tool-shed-v1';
export const BUILD_PROPOSAL_ID = /^build-[a-f0-9]{24}(?:-[a-z][a-z0-9-]{1,26})?$/;
export const BUILD_PROJECT_ID = /^project-[a-f0-9]{24}(?:-[a-z][a-z0-9-]{1,26})?$/;
const fail = (code) => { throw new WorldError(code, code); };
const integer = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const exact = (v, keys) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && Object.keys(v).every(k => keys.includes(k));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const key = (p) => `${p.x},${p.y}`;
const projectIdFor = (proposalId) => `project-${proposalId.slice('build-'.length)}`;
export const projectIsOpen = (p) => !!p && p.status !== 'COMPLETED' && p.status !== 'CANCELLED';
export function constructionProjects(state) {
    return [...Object.values(state?.previousProjects ?? {}), ...(state?.project ? [state.project] : [])];
}
export function quoteUnitsUsed(state, supplierProposalId) {
    return constructionProjects(state).reduce((total, project) => total +
        (project.supplierProposalId === supplierProposalId && project.orderedAt !== null &&
            (project.status !== 'CANCELLED' || project.deliveredAt !== null) ? project.materials.planks : 0), 0);
}
function supplierQuote(s, supplierProposalId, recipe) {
    const proposal = s.communityConsent?.proposals?.[supplierProposalId];
    const response = s.communityConsent?.supplierResponses?.[supplierProposalId];
    const search = s.communityConsent?.supplierSearches?.[supplierProposalId];
    const m = proposal?.summary?.match(/^Haendlerkontakt\|v1\|building\|([1-9]|1[0-6])$/);
    if (!proposal || proposal.status !== 'APPROVED' || !search || !response || !m || response.outcome !== 'QUOTED' ||
        response.quote?.item !== 'planks' || response.quote.unitPriceCents !== recipe.unitPriceCents ||
        response.quote.maximumUnits - quoteUnitsUsed(s.construction, supplierProposalId) < recipe.materials.planks || response.quote.expiresAt <= s.simMinute)
        fail('CONSTRUCTION_SUPPLIER_QUOTE_UNAVAILABLE');
    return response.quote;
}
function verifySite(s, site, { strict, publish, blueprintId }) {
    if (!s.localSpace)
        fail('CONSTRUCTION_LOCAL_SPACE_UNAVAILABLE');
    const l = s.localSpace;
    if (l.config.schemaVersion !== 9 || !l.config.autonomy)
        fail('CONSTRUCTION_LOCAL_SPACE_UNAVAILABLE');
    const auto = l.config.autonomy;
    const park = l.config.zones.filter(z => z.contextId === 'park');
    const insidePark = (p) => park.some(z => p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h);
    const wallKeys = new Set(site.wallTiles.map(key));
    // The active utility/depot coordinates are canonical, not necessarily layout landmarks.
    // Do not let a building wall or private footprint consume a shared supply point.
    // The new blueprint is a version boundary: old build events retain exactly
    // their historical preparation rules during strict journal replay.
    const supplyPoints = blueprintId === GROCERY_BLUEPRINT_ID ? [s.water?.config.well, s.water?.config.tank,
        s.life?.schemaVersion === 2 ? s.life.supply?.depot : undefined].filter((p) => !!p) : [];
    if (supplyPoints.some(p => wallKeys.has(key(p)) || strict && (siteContains(site, p) || key(p) === key(site.workTile))))
        fail('CONSTRUCTION_SUPPLY_STATION_COLLISION');
    if (strict) {
        const grounds = [...l.config.blocked, ...l.config.doors, ...l.config.spawns, ...auto.landmarks];
        const overlaps = Object.values(s.construction?.structures ?? {}).some(b => sitesOverlap(b.footprint, site) || siteContains(b.footprint, site.workTile) || siteContains(site, b.workTile));
        if (overlaps || grounds.some(p => siteContains(site, p) || key(p) === key(site.workTile)))
            fail('CONSTRUCTION_SITE_COLLISION');
        for (let y = site.y; y < site.y + site.h; y++)
            for (let x = site.x; x < site.x + site.w; x++)
                if (!insidePark({ x, y }))
                    fail('CONSTRUCTION_SITE_INVALID');
    }
    if (site.wallTiles.some(p => !insidePark(p) || l.config.blocked.some(q => key(q) === key(p)) ||
        l.config.doors.some(d => key(d) === key(p)) || l.config.spawns.some(sp => key(sp) === key(p))))
        fail('CONSTRUCTION_SITE_COLLISION');
    if (!insidePark(site.doorTile) || !insidePark(site.storageTile) || !insidePark(site.workTile) ||
        wallKeys.has(key(site.doorTile)) || wallKeys.has(key(site.storageTile)) || wallKeys.has(key(site.workTile)))
        fail('CONSTRUCTION_SITE_INVALID');
    if (publish && Object.values(l.positions).some(pos => pos.tile && wallKeys.has(key(pos.tile)) || pos.goal && wallKeys.has(key(pos.goal))))
        fail('CONSTRUCTION_SITE_OCCUPIED');
    for (const landmark of auto.landmarks)
        if (wallKeys.has(key(landmark)))
            fail('CONSTRUCTION_LANDMARK_COLLISION');
    const blocked = new Set([...l.config.blocked.map(key), ...wallKeys]);
    const grid = { width: l.config.width, height: l.config.height, blocked };
    const market = buildingMarketSite({ blueprintId, footprint: site });
    const cottage = blueprintId === COTTAGE_BLUEPRINT_ID ? cottageFixtures({ id: 'site', footprint: site }) : null;
    const targets = [...auto.landmarks, ...supplyPoints, site.storageTile, site.workTile, ...(market ? [market.delivery, market.counter, market.seller] : []),
        ...(cottage ? [cottage.bed, cottage.pantry, ...Object.values(cottage.care.fixtures)] : [])];
    for (const spawn of l.config.spawns)
        for (const target of targets)
            if (!findTilePath(grid, { x: spawn.x, y: spawn.y }, target))
                fail('CONSTRUCTION_ROUTE_DISCONNECTED');
    return site;
}
function projectSite(s, recipe, parcelId, districtId) {
    if (recipe.kind === 'PUBLIC_SPACE' && !districtId)
        fail('CONSTRUCTION_CITY_LOT_INVALID');
    if (districtId) {
        const lot = findCityBuildLot(s.citySurveys, recipe, districtId, parcelId ?? '');
        if (!lot)
            fail('CONSTRUCTION_CITY_LOT_INVALID');
        return lot.site;
    }
    const parcel = parcelById(parcelId ?? FIRST_PARCEL_ID) ?? fail('CONSTRUCTION_SITE_INVALID');
    return constructionSite(recipe, parcel);
}
function structureIdFor(project, recipe) {
    // New civic structures use a project-scoped ID so equal lot names in two
    // districts cannot collide. Historical building IDs remain unchanged.
    if (recipe.kind === 'PUBLIC_SPACE')
        return `${recipe.code}-${project.id.slice('project-'.length)}`;
    return project.parcelId ? `${recipe.code}-${project.parcelId}` : 'yard-shed-1';
}
function project(s, id) {
    const p = s.construction?.project;
    if (!p || p.id !== id)
        fail('CONSTRUCTION_PROJECT_NOT_FOUND');
    return p;
}
function workerAtSite(s, p) {
    const id = p.workerId;
    if (!id || !s.localSpace)
        return false;
    const pos = s.localSpace.positions[id], agent = s.scheduler.agents[id];
    return !!pos?.tile && pos.tile.x === p.site.workTile.x && pos.tile.y === p.site.workTile.y &&
        !pos.goal && !agent?.transit && agent?.activity === 'WAIT' &&
        !Object.values(s.officeWork?.leases ?? {}).some(x => x.personId === id) &&
        !contactBusy(s, id) && !runningAction(s, id) && !careActivity(s, id) &&
        s.livelihood?.active?.actorId !== id && s.water?.task?.actorId !== id;
}
// V1 receipts used the original willingness and work checks. Preserve those
// checks when replaying a journal written before the new worker policy.
export function prepareConstructionAction(s, a, legacy = false) {
    if (a.type === 'CONSTRUCTION_REGISTER') {
        if (!exact(a, ['type', 'actorId', 'proposalId']) || a.actorId !== 'world' || projectIsOpen(s.construction?.project) ||
            constructionProjects(s.construction).some(p => p.proposalId === a.proposalId))
            fail('CONSTRUCTION_REGISTER_INVALID');
        if (!s.property)
            fail('CONSTRUCTION_PROPERTY_UNAVAILABLE');
        const consent = s.communityConsent?.proposals?.[a.proposalId];
        if (!consent)
            fail('CONSTRUCTION_CONSENT_REQUIRED');
        const parsed = parseConstructionProposal(consent);
        if (!parsed || consent.status !== 'APPROVED' || (consent.electorate.length !== Object.keys(s.people).length &&
            !(s.governance && delegatedApproval(consent))) ||
            consent.electorate.some(id => consent.votes[id] !== 'YES'))
            fail('CONSTRUCTION_CONSENT_REQUIRED');
        if (legacy && (!parsed.legacy || s.construction?.project))
            fail('CONSTRUCTION_REGISTER_INVALID');
        const recipe = blueprintById(parsed.blueprintId);
        if (recipe.kind === 'MARKET' && (!s.household || s.life?.schemaVersion !== 2))
            fail('CONSTRUCTION_MARKET_UNAVAILABLE');
        if (recipe.kind === 'RESIDENCE' && (!needsCottage(s) || (s.household?.balanceCents ?? 0) < recipe.costCents + COTTAGE_START_CENTS))
            fail('CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED');
        if (consent.housingProspectId && (!needsCottage(s, consent.housingProspectId) || !canFundHousingBuild(s)))
            fail('CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED');
        const original = parsed.legacy && !s.construction?.project;
        const site = verifySite(s, projectSite(s, recipe, parsed.parcelId, ('districtId' in parsed ? parsed.districtId : undefined)), { strict: !original, publish: original, blueprintId: recipe.id });
        const id = projectIdFor(a.proposalId);
        const quote = supplierQuote(s, parsed.supplierProposalId, recipe);
        const p = { id, proposalId: a.proposalId, supplierProposalId: parsed.supplierProposalId, status: 'APPROVED',
            blueprintId: recipe.id, site, materials: { planks: recipe.materials.planks },
            ...(!parsed.legacy ? { parcelId: parsed.parcelId } : {}),
            ...(('districtId' in parsed ? parsed.districtId : undefined) ? { districtId: ('districtId' in parsed ? parsed.districtId : undefined) } : {}),
            supplierQuote: { item: 'planks', unitPriceCents: quote.unitPriceCents, maximumUnits: quote.maximumUnits, expiresAt: quote.expiresAt },
            costCents: recipe.costCents, orderedAt: null, deliverAt: null, deliveredAt: null,
            workerId: null, workMinutes: 0, lastWorkAt: null, startedAt: null, completedAt: null, cancelledAt: null };
        const type = original ? 'ConstructionProjectRegisteredV1' : 'ConstructionProjectRegisteredV2';
        return { type, actorId: null, affectedIds: consent.electorate, visibility: 'PUBLIC', payload: { project: p } };
    }
    if (a.type === 'CONSTRUCTION_VOLUNTEER') {
        if (!exact(a, ['type', 'actorId', 'projectId']) || !s.people[a.actorId] || s.people[a.actorId].kind !== 'NPC')
            fail('CONSTRUCTION_VOLUNTEER_INVALID');
        const p = project(s, a.projectId);
        if (legacy && p.parcelId)
            fail('CONSTRUCTION_ACTION_INVALID');
        if (!['MATERIALS_READY', 'PAUSED'].includes(p.status) || p.workerId && p.workerId !== a.actorId)
            fail('CONSTRUCTION_VOLUNTEER_UNAVAILABLE');
        const pos = s.localSpace?.positions[a.actorId], agent = s.scheduler.agents[a.actorId];
        const busy = legacy ? (!pos?.tile || agent?.transit || agent?.activity !== 'WAIT' || contactBusy(s, a.actorId) || runningAction(s, a.actorId) ||
            careActivity(s, a.actorId) || s.livelihood?.active?.actorId === a.actorId || s.water?.task?.actorId === a.actorId ||
            Object.values(s.officeWork?.leases ?? {}).some(x => x.personId === a.actorId)) :
            !!pos?.goal || !!constructionBlock(s, a.actorId) || marketOnDuty(s.localMarket, a.actorId, s.simMinute);
        if (busy)
            fail('CONSTRUCTION_WORKER_BUSY');
        return { type: legacy ? 'ConstructionWorkerVolunteeredV1' : 'ConstructionWorkerVolunteeredV2', actorId: a.actorId, affectedIds: [a.actorId], visibility: 'PUBLIC', payload: { projectId: p.id, workerId: a.actorId } };
    }
    if (!exact(a, ['type', 'actorId', 'projectId']) || a.actorId !== 'world')
        fail('CONSTRUCTION_ACTION_INVALID');
    const p = project(s, a.projectId);
    if (legacy && p.parcelId)
        fail('CONSTRUCTION_ACTION_INVALID');
    const recipe = blueprintById(p.blueprintId);
    if (!s.household)
        fail('CONSTRUCTION_HOUSEHOLD_UNAVAILABLE');
    const house = s.household;
    if (a.type === 'CONSTRUCTION_ORDER') {
        if (p.status !== 'APPROVED')
            fail('CONSTRUCTION_ORDER_UNAVAILABLE');
        const housingProspectId = s.communityConsent?.proposals[p.proposalId]?.housingProspectId;
        if (housingProspectId && (!needsCottage(s, housingProspectId) || !canFundHousingBuild(s)))
            fail('CONSTRUCTION_HOUSING_NOT_NEEDED_OR_FUNDED');
        const quote = p.supplierQuote;
        if (quote.expiresAt <= s.simMinute || quote.maximumUnits - quoteUnitsUsed(s.construction, p.supplierProposalId) < p.materials.planks ||
            quote.unitPriceCents !== recipe.unitPriceCents)
            fail('CONSTRUCTION_SUPPLIER_QUOTE_EXPIRED');
        const amountCents = p.materials.planks * quote.unitPriceCents;
        if (amountCents !== p.costCents || house.balanceCents < amountCents)
            fail('CONSTRUCTION_INSUFFICIENT_FUNDS');
        return { type: 'ConstructionMaterialsOrderedV1', actorId: null, affectedIds: [], visibility: 'PUBLIC', payload: { projectId: p.id, orderedAt: s.simMinute,
                deliverAt: s.simMinute + recipe.deliveryMinutes, amountCents, quantity: p.materials.planks } };
    }
    if (a.type === 'CONSTRUCTION_DELIVER') {
        if (p.status !== 'ORDERED' || p.deliverAt === null || s.simMinute < p.deliverAt)
            fail('CONSTRUCTION_DELIVERY_NOT_DUE');
        return { type: 'ConstructionMaterialsDeliveredV1', actorId: null, affectedIds: [], visibility: 'PUBLIC', payload: { projectId: p.id, deliveredAt: s.simMinute, quantity: p.materials.planks, amountCents: p.costCents } };
    }
    if (a.type === 'CONSTRUCTION_START') {
        if (!['ASSIGNED', 'PAUSED'].includes(p.status) || !workerAtSite(s, p))
            fail('CONSTRUCTION_WORKER_NOT_AT_SITE');
        if (!legacy && constructionBlock(s, p.workerId))
            fail('CONSTRUCTION_WORKER_BUSY');
        return { type: legacy ? 'ConstructionWorkStartedV1' : 'ConstructionWorkStartedV2', actorId: null, affectedIds: [p.workerId], visibility: 'PUBLIC', payload: { projectId: p.id, workerId: p.workerId, startedAt: s.simMinute } };
    }
    if (a.type === 'CONSTRUCTION_WORK_MINUTE') {
        if (p.status !== 'WORKING' || !workerAtSite(s, p) || p.lastWorkAt === null || s.simMinute !== p.lastWorkAt + 1)
            fail('CONSTRUCTION_WORK_MINUTE_UNVERIFIED');
        if (!legacy && (p.workMinutes >= recipe.workMinutes || constructionBlock(s, p.workerId)))
            fail('CONSTRUCTION_WORK_MINUTE_UNVERIFIED');
        return { type: legacy ? 'ConstructionWorkMinuteConfirmedV1' : 'ConstructionWorkMinuteConfirmedV2', actorId: null, affectedIds: [p.workerId], visibility: 'PUBLIC', payload: { projectId: p.id, workerId: p.workerId, minute: s.simMinute, workMinutes: p.workMinutes + 1 } };
    }
    if (a.type === 'CONSTRUCTION_PAUSE') {
        const atSite = workerAtSite(s, p);
        const reason = p.workerId ? constructionBlock(s, p.workerId) : null;
        const payload = { projectId: p.id, pausedAt: s.simMinute };
        if (legacy) {
            if (p.status !== 'WORKING' || (atSite && p.lastWorkAt !== null && s.simMinute === p.lastWorkAt + 1))
                fail('CONSTRUCTION_PAUSE_UNAVAILABLE');
            return { type: 'ConstructionWorkPausedV1', actorId: null, affectedIds: p.workerId ? [p.workerId] : [], visibility: 'PUBLIC', payload };
        }
        const interrupted = !atSite || p.lastWorkAt === null || s.simMinute > p.lastWorkAt + 1;
        if (!p.workerId || !(reason && ['ASSIGNED', 'PAUSED', 'WORKING'].includes(p.status) || p.status === 'WORKING' && interrupted))
            fail('CONSTRUCTION_PAUSE_UNAVAILABLE');
        return { type: 'ConstructionWorkPausedV2', actorId: null, affectedIds: [p.workerId], visibility: 'PUBLIC', payload: { ...payload, reason: reason ?? 'WORK_GAP' } };
    }
    if (a.type === 'CONSTRUCTION_COMPLETE') {
        if (p.status !== 'WORKING' || p.workMinutes < recipe.workMinutes || !workerAtSite(s, p))
            fail('CONSTRUCTION_NOT_READY');
        const site = verifySite(s, p.site, { strict: !!p.parcelId || Object.keys(s.construction?.structures ?? {}).length > 0, publish: true, blueprintId: p.blueprintId });
        const structureId = structureIdFor(p, recipe);
        const storageId = p.parcelId ? `${structureId}-lager` : 'yard-shed-storage';
        if ((s.construction?.materialStock.planks ?? 0) < p.materials.planks)
            fail('CONSTRUCTION_MATERIALS_MISSING');
        if (s.construction?.structures[structureId] || s.localSpace?.config.autonomy?.landmarks.some(x => x.id === storageId) ||
            s.property?.storages[storageId])
            fail('CONSTRUCTION_STORAGE_EXISTS');
        const structure = { id: structureId, blueprintId: p.blueprintId, label: recipe.buildingLabel, builtAt: s.simMinute,
            footprint: { x: site.x, y: site.y, w: site.w, h: site.h }, wallTiles: site.wallTiles.map(x => ({ ...x })), doorTile: { ...site.doorTile },
            storageTile: { ...site.storageTile }, workTile: { ...site.workTile }, storage: { id: storageId, title: recipe.kind === 'PUBLIC_SPACE' ? `Materialtruhe · ${recipe.buildingLabel}` : p.parcelId ? `Lager · ${recipe.buildingLabel}` : 'Hoflager · Werkzeugschuppen', contextId: 'park',
                x: site.storageTile.x, y: site.storageTile.y, kind: 'SHED', ownerKind: 'COMMUNITY', ownerId: null } };
        if (p.parcelId)
            structure.parcelId = p.parcelId;
        if (!legacy && recipe.kind !== 'PUBLIC_SPACE')
            structure.doorId = p.parcelId ? `${structureId}-door` : 'yard-shed-door';
        return { type: legacy ? 'ConstructionCompletedV1' : 'ConstructionCompletedV2', actorId: null, affectedIds: [p.workerId], visibility: 'PUBLIC', payload: {
                projectId: p.id, structure, blockedTiles: site.wallTiles, landmark: { id: storageId, contextId: 'park', ...site.storageTile, purpose: 'EXPLORE' },
                ...(structure.doorId ? { door: { id: structure.doorId, ...site.doorTile, initiallyOpen: true } } : {})
            } };
    }
    if (a.type === 'CONSTRUCTION_CANCEL') {
        if (p.status === 'COMPLETED' || p.status === 'CANCELLED')
            fail('CONSTRUCTION_CANCEL_UNAVAILABLE');
        const refund = p.status === 'ORDERED' ? p.costCents : 0;
        return { type: 'ConstructionCancelledV1', actorId: null, affectedIds: p.workerId ? [p.workerId] : [], visibility: 'PUBLIC', payload: { projectId: p.id, cancelledAt: s.simMinute, refundCents: refund } };
    }
    return fail('CONSTRUCTION_ACTION_UNKNOWN');
}
export function applyConstructionEvent(s, type, p) {
    if (type === 'ConstructionProjectRegisteredV1' || type === 'ConstructionProjectRegisteredV2') {
        const state = s.construction ??= { schemaVersion: 1, profileId: CONSTRUCTION_PROFILE_V1, materialStock: { planks: 0 }, project: null, structures: {} };
        if (state.project)
            (state.previousProjects ??= {})[state.project.id] = state.project;
        state.project = clone(p.project);
        return;
    }
    const c = s.construction, project = c.project;
    if (type === 'ConstructionMaterialsOrderedV1') {
        project.status = 'ORDERED';
        project.orderedAt = p.orderedAt;
        project.deliverAt = p.deliverAt;
        s.household.balanceCents -= p.amountCents;
        s.household.projectReservedCents = (s.household.projectReservedCents ?? 0) + p.amountCents;
    }
    else if (type === 'ConstructionMaterialsDeliveredV1') {
        project.status = 'MATERIALS_READY';
        project.deliveredAt = p.deliveredAt;
        c.materialStock.planks += p.quantity;
        s.household.projectReservedCents = (s.household.projectReservedCents ?? 0) - p.amountCents;
        s.household.projectSpentCents = (s.household.projectSpentCents ?? 0) + p.amountCents;
    }
    else if (type === 'ConstructionWorkerVolunteeredV1' || type === 'ConstructionWorkerVolunteeredV2') {
        project.status = 'ASSIGNED';
        project.workerId = p.workerId;
        if (type === 'ConstructionWorkerVolunteeredV2') {
            project.crew ??= {};
            project.crew[p.workerId] ??= 0;
            project.pauseReason = null;
        }
    }
    else if (type === 'ConstructionWorkStartedV1' || type === 'ConstructionWorkStartedV2') {
        project.status = 'WORKING';
        project.startedAt ??= p.startedAt;
        project.lastWorkAt = p.startedAt;
    }
    else if (type === 'ConstructionWorkMinuteConfirmedV1' || type === 'ConstructionWorkMinuteConfirmedV2') {
        project.workMinutes = p.workMinutes;
        project.lastWorkAt = p.minute;
        if (type === 'ConstructionWorkMinuteConfirmedV2') {
            const crew = project.crew ??= {};
            const minutes = crew[p.workerId] = (crew[p.workerId] ?? 0) + 1;
            const needs = s.scheduler.agents[p.workerId].needs;
            if (minutes % 15 === 0)
                needs.energy = Math.max(0, needs.energy - 1);
        }
    }
    else if (type === 'ConstructionWorkPausedV1' || type === 'ConstructionWorkPausedV2') {
        project.status = 'PAUSED';
        project.lastWorkAt = null;
        if (type === 'ConstructionWorkPausedV2') {
            project.workerId = null;
            project.pauseReason = p.reason;
        }
    }
    else if (type === 'ConstructionCompletedV1' || type === 'ConstructionCompletedV2') {
        const structure = clone(p.structure);
        c.materialStock.planks -= project.materials.planks;
        c.structures[structure.id] = structure;
        project.status = 'COMPLETED';
        project.completedAt = s.simMinute;
        project.lastWorkAt = null;
        const l = s.localSpace;
        const blocked = new Set(l.config.blocked.map(key));
        for (const tile of p.blockedTiles)
            if (!blocked.has(key(tile))) {
                l.config.blocked.push({ x: tile.x, y: tile.y });
                blocked.add(key(tile));
            }
        l.config.blocked.sort((a, b) => a.y - b.y || a.x - b.x);
        if (p.door) {
            l.config.doors.push(clone(p.door));
            l.doors[p.door.id] = p.door.initiallyOpen;
            registerMaintenanceDoor(s, p.door.id);
        }
        l.config.autonomy.landmarks.push(clone(p.landmark));
        if (s.property)
            s.property.storages[structure.storage.id] = clone(structure.storage);
        openBuildingMarket(s, structure);
        publishCottage(s, structure);
    }
    else if (type === 'ConstructionCancelledV1') {
        project.status = 'CANCELLED';
        project.cancelledAt = p.cancelledAt;
        project.workerId = null;
        project.lastWorkAt = null;
        if (p.refundCents > 0) {
            s.household.projectReservedCents = (s.household.projectReservedCents ?? 0) - p.refundCents;
            s.household.balanceCents += p.refundCents;
        }
    }
}
function validateProject(s, p) {
    const recipe = blueprintById(p.blueprintId) ?? fail('CONSTRUCTION_PROJECT_INVALID');
    const fields = ['id', 'proposalId', 'supplierProposalId', 'status', 'blueprintId', 'site', 'materials', 'supplierQuote', 'costCents', 'orderedAt', 'deliverAt', 'deliveredAt', 'workerId', 'workMinutes', 'lastWorkAt', 'startedAt', 'completedAt', 'cancelledAt',
        ...(p.parcelId !== undefined ? ['parcelId'] : []), ...(p.districtId !== undefined ? ['districtId'] : []), ...(p.crew !== undefined ? ['crew'] : []), ...(p.pauseReason !== undefined ? ['pauseReason'] : [])];
    const consent = s.communityConsent?.proposals?.[p.proposalId];
    const parsed = parseConstructionProposal(consent);
    const { proposalId } = p.districtId ? cityBuildProposal(recipe, p.districtId, p.parcelId, p.supplierProposalId) :
        constructionProposal(recipe, p.parcelId ?? FIRST_PARCEL_ID, p.supplierProposalId);
    if (!exact(p, fields) || !/^trade-[a-f0-9]{24}$/.test(p.supplierProposalId) || p.proposalId !== proposalId ||
        !BUILD_PROPOSAL_ID.test(proposalId) || p.id !== projectIdFor(proposalId) ||
        !parsed || parsed.parcelId !== p.parcelId && p.parcelId !== undefined || ('districtId' in parsed ? parsed.districtId : undefined) !== p.districtId ||
        (p.parcelId === undefined && recipe.id !== YARD_SHED_BLUEPRINT_V1.id) ||
        !exact(p.supplierQuote, ['item', 'unitPriceCents', 'maximumUnits', 'expiresAt']) || p.supplierQuote.item !== 'planks' ||
        p.supplierQuote.unitPriceCents !== recipe.unitPriceCents || !integer(p.supplierQuote.maximumUnits, recipe.materials.planks, 100) ||
        !integer(p.supplierQuote.expiresAt) ||
        !['APPROVED', 'ORDERED', 'MATERIALS_READY', 'ASSIGNED', 'WORKING', 'PAUSED', 'COMPLETED', 'CANCELLED'].includes(p.status) ||
        !exact(p.materials, ['planks']) || p.materials.planks !== recipe.materials.planks || p.costCents !== recipe.costCents ||
        canonical(p.site) !== canonical(projectSite(s, recipe, p.parcelId, p.districtId)) ||
        !integer(p.workMinutes, 0, recipe.workMinutes) ||
        !(p.workerId === null || typeof p.workerId === 'string' && own(s.people, p.workerId)) ||
        ![p.orderedAt, p.deliveredAt, p.lastWorkAt, p.startedAt, p.completedAt, p.cancelledAt].every(x => x === null || integer(x, 0, s.simMinute)) ||
        !(p.deliverAt === null || integer(p.deliverAt)) ||
        (p.crew !== undefined && (typeof p.crew !== 'object' || !p.crew || Array.isArray(p.crew) ||
            Object.entries(p.crew).some(([id, minutes]) => !own(s.people, id) || !integer(minutes, 0, p.workMinutes)) ||
            Object.values(p.crew).reduce((total, minutes) => total + minutes, 0) > p.workMinutes)) ||
        (p.pauseReason != null && !['FOOD', 'CARE', 'REST', 'BUSY', 'WORK_GAP'].includes(p.pauseReason)))
        fail('CONSTRUCTION_PROJECT_INVALID');
    const delivered = p.deliveredAt !== null;
    if ((p.status === 'APPROVED' && (p.orderedAt !== null || p.deliverAt !== null || delivered || p.workerId !== null || p.workMinutes !== 0)) ||
        (p.status === 'ORDERED' && (p.orderedAt === null || delivered || p.workerId !== null)) ||
        (p.orderedAt !== null && (p.deliverAt !== p.orderedAt + recipe.deliveryMinutes || p.orderedAt >= p.supplierQuote.expiresAt)) ||
        (p.deliveredAt !== null && (p.deliverAt === null || p.deliveredAt < p.deliverAt)) ||
        (['MATERIALS_READY', 'ASSIGNED', 'WORKING', 'PAUSED', 'COMPLETED'].includes(p.status) && !delivered) ||
        (['ASSIGNED', 'WORKING', 'COMPLETED'].includes(p.status) && !p.workerId) ||
        (p.status === 'WORKING' && p.lastWorkAt === null) ||
        (p.status !== 'WORKING' && p.status !== 'PAUSED' && p.lastWorkAt !== null) ||
        (p.status === 'COMPLETED' && (p.completedAt === null || p.workMinutes !== recipe.workMinutes)) ||
        (p.status !== 'COMPLETED' && p.completedAt !== null) ||
        (p.status === 'CANCELLED' && p.cancelledAt === null))
        fail('CONSTRUCTION_PHASE_INVALID');
    return recipe;
}
export function validateConstruction(s) {
    const c = s.construction;
    if (c === undefined)
        return;
    const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    if (!exact(c, ['schemaVersion', 'profileId', 'materialStock', 'project', 'structures', ...(c.previousProjects !== undefined ? ['previousProjects'] : [])]) ||
        c.schemaVersion !== 1 || c.profileId !== CONSTRUCTION_PROFILE_V1 ||
        !exact(c.materialStock, ['planks']) || !integer(c.materialStock.planks) || !record(c.structures) ||
        (c.previousProjects !== undefined && !record(c.previousProjects)))
        fail('CONSTRUCTION_STATE_INVALID');
    for (const [id, p] of Object.entries(c.previousProjects ?? {}))
        if (!p || p.id !== id || projectIsOpen(p) || id === c.project?.id)
            fail('CONSTRUCTION_PROJECT_HISTORY_INVALID');
    const projects = constructionProjects(c);
    const completed = new Set();
    let reserved = 0, spent = 0, materials = 0;
    for (const p of projects) {
        const recipe = validateProject(s, p);
        if (quoteUnitsUsed(c, p.supplierProposalId) > p.supplierQuote.maximumUnits)
            fail('CONSTRUCTION_QUOTE_OVERBOOKED');
        if (p.status === 'ORDERED')
            reserved += p.costCents;
        if (p.deliveredAt !== null) {
            spent += p.costCents;
            if (p.status !== 'COMPLETED')
                materials += p.materials.planks;
        }
        if (p.status !== 'COMPLETED')
            continue;
        const id = structureIdFor(p, recipe), structure = c.structures[id], site = p.site;
        if (completed.has(id) || !structure || structure.id !== id || structure.parcelId !== p.parcelId ||
            structure.builtAt !== p.completedAt || structure.blueprintId !== p.blueprintId ||
            canonical(structure.footprint) !== canonical({ x: site.x, y: site.y, w: site.w, h: site.h }) ||
            !site.wallTiles.every(t => s.localSpace?.config.blocked.some(b => key(b) === key(t))) ||
            (structure.doorId !== undefined && !s.localSpace?.config.doors.some(d => d.id === structure.doorId && key(d) === key(site.doorTile))) ||
            !s.localSpace?.config.autonomy?.landmarks.some(l => l.id === structure.storage.id && key(l) === key(site.storageTile)) ||
            !s.property?.storages[structure.storage.id])
            fail('CONSTRUCTION_STRUCTURE_INVALID');
        completed.add(id);
    }
    if (Object.keys(c.structures).length !== completed.size)
        fail('CONSTRUCTION_PREMATURE_GEOMETRY');
    if ((s.household?.projectReservedCents ?? 0) !== reserved || (s.household?.projectSpentCents ?? 0) !== spent)
        fail('CONSTRUCTION_ESCROW_MISMATCH');
    if (c.materialStock.planks !== materials)
        fail('CONSTRUCTION_MATERIAL_BALANCE');
}
