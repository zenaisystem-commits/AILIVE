export const FOOD_POLICY_THRESHOLD_V1 = 78;
export function decideFoodIntent(o) {
    if (!o.tile || o.goal || o.inTransit || o.hunger < FOOD_POLICY_THRESHOLD_V1)
        return null;
    const held = o.inventory.bread > 0 ? 'bread' : o.inventory.apple > 0 ? 'apple' : null;
    if (held)
        return { type: 'LIFE_EAT', food: held, reason: 'OWNED_FOOD' };
    const stocked = o.fridge.stock.bread > 0 ? 'bread' : o.fridge.stock.apple > 0 ? 'apple' : null;
    if (!stocked)
        return null;
    if (o.contextId === o.fridge.contextId && Math.max(Math.abs(o.tile.x - o.fridge.x), Math.abs(o.tile.y - o.fridge.y)) <= 1)
        return { type: 'LIFE_TAKE', food: stocked, reason: 'SHARED_PANTRY' };
    return { type: 'MOVE_LOCAL', x: o.fridge.x, y: o.fridge.y, reason: 'KNOWN_SHARED_PANTRY' };
}
