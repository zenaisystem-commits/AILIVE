/**
 * DEV80: read-only household registry derived from canonical state.
 * A household is a unit of residents sharing a purse and stock. The canonical
 * world still owns exactly one shared household purse and at most one cottage
 * today; this projection makes that structure explicit (and extensible to
 * multi-household worlds) without introducing a second source of truth.
 */
export function projectHouseholds({ household = null, cottage = null, residents = [] } = {}) {
 const ids = (Array.isArray(residents) ? residents : []).map(r => r?.id).filter(id => typeof id === 'string').sort();
 const cottageId = typeof cottage?.residentId === 'string' ? cottage.residentId : null;
 const list = [];
 if (household) {
  list.push({
   id: 'household:main',
   kind: 'SHARED_HOUSE',
   residentIds: ids.filter(id => id !== cottageId),
   balanceCents: Number.isSafeInteger(household.balanceCents) ? household.balanceCents : 0,
   reservedCents: Number.isSafeInteger(household.projectReservedCents) ? household.projectReservedCents : 0
  });
 }
 if (cottage) {
  list.push({
   id: `household:${cottage.buildingId}`,
   kind: 'COTTAGE',
   residentIds: cottageId ? [cottageId] : [],
   balanceCents: Number.isSafeInteger(cottage.balanceCents) ? cottage.balanceCents : 0,
   stock: { bread: cottage.stock?.bread ?? 0, apple: cottage.stock?.apple ?? 0 },
   water: Number.isSafeInteger(cottage.water) ? cottage.water : 0
  });
 }
 return list;
}
