import { WorldError } from './types.js';
import { clone } from './canonical.js';
export const ECONOMY_PROFILE_V1 = 'architecture-studio-founding-v1';
export const ECONOMY_OPENING_CENTS = 100_000;
const fail = (code) => { throw new WorldError(code, code); };
const integer = (n, min, max) => Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const exactKeys = (o, ks) => !!o && typeof o === 'object' && !Array.isArray(o) &&
    Object.keys(o).length === ks.length && Object.keys(o).every(k => ks.includes(k));
const validInvestmentId = (id) => typeof id === 'string' && /^capital-[a-zA-Z0-9_-]{6,64}$/.test(id);
const allowedWorld = (s) => s.localSpace?.config.schemaVersion === 9 &&
    s.contexts.work !== undefined && s.scheduler.enabled;
export function prepareEconomyAction(s, a) {
    if (!allowedWorld(s) || a.actorId !== 'world')
        fail('ECONOMY_NOT_AVAILABLE');
    if (a.type === 'ECONOMY_OPEN') {
        if (!exactKeys(a, ['type', 'actorId']))
            fail('INVALID_ECONOMY_ACTION');
        if (s.economy)
            fail('ECONOMY_ALREADY_OPEN');
        return { type: 'EconomyOpenedV1', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: {
                schemaVersion: 1, profileId: ECONOMY_PROFILE_V1, currency: 'EUR',
                initialSupplyCents: ECONOMY_OPENING_CENTS,
                balances: { founder: ECONOMY_OPENING_CENTS, studio: 0 }, transfers: []
            } };
    }
    if (a.type !== 'ECONOMY_INVEST_CAPITAL' || !exactKeys(a, ['type', 'actorId', 'investmentId', 'amountCents']) ||
        !validInvestmentId(a.investmentId) || !integer(a.amountCents, 1, ECONOMY_OPENING_CENTS))
        fail('INVALID_ECONOMY_ACTION');
    const ledger = s.economy;
    if (!ledger)
        return fail('ECONOMY_NOT_OPEN');
    if (ledger.transfers.length >= 512)
        fail('ECONOMY_LEDGER_CAPACITY');
    if (ledger.transfers.some(entry => entry.id === a.investmentId))
        fail('ECONOMY_REFERENCE_EXISTS');
    if (ledger.balances.founder < a.amountCents)
        fail('ECONOMY_INSUFFICIENT_FUNDS');
    return { type: 'EconomyCapitalInvestedV1', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: {
            transfer: { id: a.investmentId, from: 'founder', to: 'studio', amountCents: a.amountCents,
                purpose: 'FOUNDING_CAPITAL', simMinute: s.simMinute }
        } };
}
export function applyEconomyEvent(s, type, p) {
    if (type === 'EconomyOpenedV1')
        s.economy = clone(p);
    else {
        const entry = clone(p.transfer);
        s.economy.balances.founder -= entry.amountCents;
        s.economy.balances.studio += entry.amountCents;
        s.economy.transfers.push(entry);
    }
}
export function validateEconomy(s) {
    const ledger = s.economy;
    if (ledger === undefined)
        return;
    if (!exactKeys(ledger, ['schemaVersion', 'profileId', 'currency', 'initialSupplyCents', 'balances', 'transfers']) ||
        ledger.schemaVersion !== 1 || ledger.profileId !== ECONOMY_PROFILE_V1 || ledger.currency !== 'EUR' ||
        ledger.initialSupplyCents !== ECONOMY_OPENING_CENTS || !allowedWorld(s) ||
        !exactKeys(ledger.balances, ['founder', 'studio']) || !Array.isArray(ledger.transfers) || ledger.transfers.length > 512)
        fail('INVALID_ECONOMY_STATE');
    let invested = 0;
    const seen = new Set();
    for (const t of ledger.transfers) {
        if (!exactKeys(t, ['id', 'from', 'to', 'amountCents', 'purpose', 'simMinute']) ||
            !validInvestmentId(t.id) || seen.has(t.id) || t.from !== 'founder' || t.to !== 'studio' ||
            t.purpose !== 'FOUNDING_CAPITAL' || !integer(t.amountCents, 1, ECONOMY_OPENING_CENTS) ||
            !integer(t.simMinute, 0, s.simMinute))
            fail('INVALID_ECONOMY_TRANSFER');
        seen.add(t.id);
        invested += t.amountCents;
    }
    if (!integer(invested, 0, ECONOMY_OPENING_CENTS) ||
        ledger.balances.founder !== ECONOMY_OPENING_CENTS - invested || ledger.balances.studio !== invested ||
        ledger.balances.founder + ledger.balances.studio !== ledger.initialSupplyCents)
        fail('ECONOMY_CONSERVATION_BROKEN');
}
