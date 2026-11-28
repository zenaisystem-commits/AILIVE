export const COTTAGE_START_CENTS = 2400;
export const FOOD_BATCH = 4;
export const cottageMember = (s, id) => s.cottage?.residentId === id ? s.cottage : undefined;
export function cottageHouse(s) {
    return s.cottage ? s.construction?.structures[s.cottage.buildingId] : undefined;
}
export const cottageEscrow = (s, food) => s.cottage?.pending?.food === food ? FOOD_BATCH : 0;
