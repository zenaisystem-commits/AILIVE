export const clamp = (n) => Math.max(0, Math.min(100, n));
export const HUNGER_POINT_MINUTES = 30;
export function hungerAt(r, minute) { return clamp(r.hungerBase + Math.floor((minute - r.atMinute) / HUNGER_POINT_MINUTES)); }
export function lifeHunger(s, id) {
    const r = s.life?.residents[id];
    return r ? hungerAt(r, s.simMinute) : null;
}
