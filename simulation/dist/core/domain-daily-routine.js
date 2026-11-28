export const clockMinute = (at) => at % 1440;
const inWindow = (m, start, end) => start < end ? m >= start && m < end : m >= start || m < end;
export function dailyPhase(r, at) {
    const minute = clockMinute(at);
    if (inWindow(minute, r.restStartMinute, r.restEndMinute))
        return 'REST';
    if (r.workContextId !== undefined && r.workDays.includes(Math.floor(at / 1440) % 7) &&
        minute >= r.workStartMinute && minute < r.workEndMinute)
        return 'WORK';
    return 'FREE';
}
export function routineFor(s, actorId) {
    const c = s.socialVisits?.config;
    return c && c.ruleVersion !== 1 ? c.routines.find(x => x.personId === actorId) ?? null : null;
}
export function untilProtected(r, at) {
    const m = clockMinute(at);
    let closest = (r.restStartMinute - m + 1440) % 1440 || 1440;
    if (r.workContextId !== undefined)
        for (let day = 0; day < 8; day++) {
            if (!r.workDays.includes((Math.floor(at / 1440) + day) % 7))
                continue;
            const delta = day * 1440 + r.workStartMinute - m;
            if (delta > 0)
                closest = Math.min(closest, delta);
        }
    return closest;
}
