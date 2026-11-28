import { WorldError } from './types.js';
const fail = (c) => { throw new WorldError(c, c); };
export const TOOL_CATALOG = { trowel: { title: 'Pflanzschaufel', price: 650, max: 24, phase: 'PLANT' }, pruners: { title: 'Gartenschere', price: 850, max: 30, phase: 'TEND' }, basket: { title: 'Erntekorb', price: 500, max: 36, phase: 'HARVEST' }, hammer: { title: 'Hammer', price: 900, max: 40, phase: null }, screwdriver: { title: 'Schraubendreher', price: 600, max: 40, phase: null }, handle: { title: 'Werkzeuggriff', price: 220, max: 0, phase: null }, blade: { title: 'Schaufelkopf', price: 350, max: 0, phase: null }, repairkit: { title: 'Reparaturmaterial', price: 250, max: 0, phase: null }, oil: { title: 'Pflegeöl', price: 120, max: 0, phase: null }, abrasive: { title: 'Schärfmittel', price: 160, max: 0, phase: null }, prunerblade: { title: 'Scherenklinge', price: 420, max: 0, phase: null }, woodblank: { title: 'Holzrohling', price: 140, max: 0, phase: null }, steelblank: { title: 'Metallrohling', price: 240, max: 0, phase: null }, hammerhead: { title: 'Hammerkopf', price: 420, max: 0, phase: null }, drivershaft: { title: 'Schraubendreherschaft', price: 280, max: 0, phase: null }, fiber: { title: 'Korbgeflecht', price: 280, max: 0, phase: null } };
export function toolCapacity(m, id, kind) { return Math.max(1, TOOL_CATALOG[kind].max - (m.diagnostics?.fatigue[id] ?? 0)); }
export const EQUIPMENT_MAX = 120;
export const own = (o, k) => Object.hasOwn(o, k);
export const accessible = (i, id) => i.access !== 'OWNER_ONLY' || i.owner.id === id;
export const condition = (n, max) => n === 0 ? 'DAMAGED' : n <= Math.floor(max / 3) ? 'WORN' : 'GOOD';
export const hands = (s, id) => Object.values(s.property.items).filter(i => i.quantity > 0 && i.location.kind === 'CARRIED' && i.location.id === id);
export function toolSpent(s, fund, actorId, day) { return (s.property?.maintenance?.orders ?? []).filter(o => (!fund || o.fund === fund) && (!actorId || o.actorId === actorId) && (day === undefined || Math.floor(o.at / 1440) === day)).reduce((n, o) => n + o.price, 0); }
export function toolBusy(s, id) { return s.property?.maintenance?.job?.actorId === id || equipmentState(s)?.job?.actorId === id; }
export function maintenanceReserved(s, id) { const j = s.property?.maintenance?.job; return (!!j && (j.target === id || j.inputs.includes(id))) || !!s.furnishings?.orders.some(o => o.use?.repairHammerId === id) || equipmentState(s)?.job?.toolId === id || equipmentState(s)?.job?.materialId === id; }
/** The active canonical food task owns custody, not a second reservation ledger. */
export function toolReserved(s, id) { return maintenanceReserved(s, id) || (s.life?.schemaVersion === 2 && s.life.supply.task?.basketId === id); }
/** Explicitly selected basket must be in the carrier's hands and usable now. */
export function supplyBasketWear(s, actorId, id) {
    const m = s.property?.maintenance, i = s.property?.items[id];
    if (!m || !i || !own(m.roots, id) || i.kind !== 'basket' || i.quantity !== 1 || i.location.kind !== 'CARRIED' || i.location.id !== actorId || toolReserved(s, id) || activeToolService(s, id) || !(m.durability[id] > 0))
        return null;
    const contract = activeToolContract(s, id);
    if (contract ? contract.status !== 'BORROWED' || contract.recipientId !== actorId || s.simMinute >= contract.acceptedAt + contract.duration : !accessible(i, actorId))
        return null;
    return { id, remaining: m.durability[id] - 1 };
}
export function toolTradeNet(s, fund, id, day) { return (s.property?.maintenance?.trade?.contracts ?? []).filter(c => c.status === 'SOLD' && c.fund === fund && (day === undefined || Math.floor(c.acceptedAt / 1440) === day)).reduce((n, c) => n + (c.ownerId === id ? c.price : c.recipientId === id ? -c.price : 0), 0); }
export function activeToolContract(s, itemId) { return s.property?.maintenance?.trade?.contracts.find(c => c.itemId === itemId && (c.status === 'BORROWED' || c.status === 'OFFERED' && s.simMinute < c.expires)); }
export const serviceOpen = (c, now) => ['ACTIVE', 'READY', 'RETURN_DUE'].includes(c.status) || c.status === 'OFFERED' && now < c.expires;
export const serviceItems = (c) => c.status === 'READY' ? (c.output ? [c.output] : []) : [...c.inputs, ...(c.kind === 'REPAIR' ? [c.target] : [])];
export function activeToolService(s, itemId) { return s.property?.maintenance?.services?.contracts.find(c => serviceOpen(c, s.simMinute) && serviceItems(c).includes(itemId)); }
export function toolServiceNet(s, fund, id, day) { let net = 0; const match = (at) => day === undefined || Math.floor(at / 1440) === day; for (const c of s.property?.maintenance?.services?.contracts ?? []) {
    if (c.fund !== fund || c.acceptedAt === undefined)
        continue;
    if (c.clientId === id && match(c.acceptedAt))
        net -= c.price;
    if (c.closedAt !== undefined && match(c.closedAt)) {
        if (c.status === 'COMPLETED' && c.workerId === id || c.status === 'CANCELLED' && c.clientId === id)
            net += c.price;
    }
} return net; }
export function toolServiceEscrow(s) { return (s.property?.maintenance?.services?.contracts ?? []).filter(c => c.fund === 'PERSONAL' && ['ACTIVE', 'READY', 'RETURN_DUE'].includes(c.status)).reduce((n, c) => n + c.price, 0); }
export function toolTradeLocked(s, itemId) { return !!activeToolContract(s, itemId) || !!activeToolService(s, itemId); }
export function equipmentState(s) { return s.property?.maintenance?.infrastructure?.equipment; }
export const doorKey = (id) => `door:${id}`;
export function registerMaintenanceDoor(s, id) { const e = equipmentState(s); if (e?.doorRepairs && e.condition[doorKey(id)] === undefined)
    e.condition[doorKey(id)] = EQUIPMENT_MAX; }
export function doorCanClose(s, id) { const e = equipmentState(s), key = doorKey(id); return !e || e.condition[key] === undefined || e.condition[key] > 0 && e.job?.equipment !== key; }
export function doorWear(s, id) { const e = equipmentState(s), key = doorKey(id); if (e && e.condition[key] !== undefined)
    e.condition[key] = Math.max(0, e.condition[key] - 1); }
export function equipmentAvailable(s, id, minutes) { const e = equipmentState(s); return !e || e.condition[id] === undefined || minutes === 0 || e.job?.equipment !== id && e.condition[id] >= minutes; }
export function equipmentWear(s, id) { const e = equipmentState(s); if (e && e.condition[id] !== undefined) {
    if (e.condition[id] <= 0)
        fail('TOOL_EQUIPMENT_EMPTY');
    e.condition[id] = e.condition[id] - 1;
} }
export function applyToolWear(s, w) { const m = s.property.maintenance, i = s.property.items[w.id]; m.durability[w.id] = w.remaining; i.condition = condition(w.remaining, toolCapacity(m, i.id, i.kind)); if (m.diagnostics)
    delete m.diagnostics.reports[i.id]; }
export function furnishingHammer(s, id, hammerId, min = 1) {
    const m = s.property?.maintenance;
    if (!m?.infrastructure)
        return null;
    return hands(s, id).filter(i => i.kind === 'hammer' && i.quantity === 1 && own(m.roots, i.id) && accessible(i, id) && !toolTradeLocked(s, i.id) && (m.durability[i.id] ?? 0) >= min && (hammerId ? i.id === hammerId : !toolReserved(s, i.id))).sort((a, b) => a.id.localeCompare(b.id))[0]?.id ?? null;
}
