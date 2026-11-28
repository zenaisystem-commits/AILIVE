import { WorldError } from './types.js';
import { runningAction } from './domain-action-state.js';
const safe = (x, min, max) => Number.isSafeInteger(x) && Number(x) >= min && Number(x) <= max;
const fields = (x, names) => Object.keys(x).sort().join('|') === names.sort().join('|');
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
export function validateHomeRecoveryConfig(c, seed) {
    const invalid = () => { throw new WorldError('INVALID_RECOVERY_CONFIG', 'Invalid independent home recovery policy'); };
    if (!obj(c) || !fields(c, ['schemaVersion', 'energyPer30Minutes', 'dayRecoveryPer30Minutes',
        'stressReliefPer30Minutes', 'seekEnergyBelow', 'resumeEnergyAt', 'routines']) || c.schemaVersion !== 1 ||
        !safe(c.energyPer30Minutes, 1, 10) || !safe(c.dayRecoveryPer30Minutes, 1, 8) ||
        !safe(c.stressReliefPer30Minutes, 0, 5) || !safe(c.seekEnergyBelow, 5, 75) ||
        !safe(c.resumeEnergyAt, c.seekEnergyBelow + 5, 100) || !Array.isArray(c.routines) ||
        c.routines.length !== seed.people.length || !seed.localSpace?.autonomy ||
        seed.localSpace.schemaVersion < 4)
        invalid();
    const seen = new Set(), bedIds = new Set();
    for (const r of c.routines) {
        if (!obj(r) || !fields(r, ['personId', 'homeContextId', 'restLandmarkId', 'restStartMinute', 'restEndMinute']) ||
            typeof r.personId !== 'string' || seen.has(r.personId) || !seed.people.some(p => p.id === r.personId) ||
            typeof r.homeContextId !== 'string' || !seed.contexts.some(x => x.id === r.homeContextId && x.kind === 'SPATIAL') ||
            typeof r.restLandmarkId !== 'string' || bedIds.has(r.restLandmarkId) ||
            !seed.localSpace.autonomy.landmarks.some(m => m.id === r.restLandmarkId && m.contextId === r.homeContextId && m.purpose === 'REST') ||
            !safe(r.restStartMinute, 0, 1439) || !safe(r.restEndMinute, 0, 1439) || r.restStartMinute === r.restEndMinute)
            invalid();
        seen.add(r.personId);
        bedIds.add(r.restLandmarkId);
    }
}
export function ownRecovery(s, personId) {
    const c = s.homeRecovery;
    return c?.routines.find(r => r.personId === personId) ?? null;
}
export function inRestWindow(r, at) {
    const time = ((at % 1440) + 1440) % 1440;
    return r.restStartMinute < r.restEndMinute ?
        time >= r.restStartMinute && time < r.restEndMinute :
        time >= r.restStartMinute || time < r.restEndMinute;
}
export function atOwnRestPoint(s, personId) {
    const r = ownRecovery(s, personId), space = s.localSpace;
    if (!r || !space)
        return false;
    const pos = space.positions[personId];
    const bed = space.config.autonomy?.landmarks.find(m => m.id === r.restLandmarkId);
    return !!pos?.tile && !pos.goal && pos.contextId === r.homeContextId && !!bed &&
        Math.abs(pos.tile.x - bed.x) + Math.abs(pos.tile.y - bed.y) <= 1;
}
export function recoveryProtected(s, personId, at) {
    const a = s.scheduler.agents[personId], r = ownRecovery(s, personId);
    return !!a && !!r && a.activity === 'WAIT' && !a.transit && !runningAction(s, personId) &&
        !Object.values(s.socialContacts?.records ?? {}).some(x => x.status === 'ACCEPTED' &&
            (x.initiatorId === personId || x.recipientId === personId)) && atOwnRestPoint(s, personId) &&
        (inRestWindow(r, at) || a.needs.energy < s.homeRecovery.resumeEnergyAt);
}
