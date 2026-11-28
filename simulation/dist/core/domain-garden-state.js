// Pilot external buyer price, in cents per stored produce unit. V1 receipts pin this price.
export const GARDEN_EXPORT_UNIT_CENTS_V1 = 150;
export function gardenExportedUnits(g) { return (g?.archived?.exported ?? 0) + (g?.records ?? []).reduce((n, r) => n + (r.type === 'EXPORTED' ? r.quantity : 0), 0); }
export function gardenExportIncome(g) { return gardenExportedUnits(g) * GARDEN_EXPORT_UNIT_CENTS_V1; }
/** Legacy journals retain their single job; advanced worlds use per-plot leases. */
export const gardenJobs = (g) => g?.advanced?.jobs ?? (g?.job ? [g.job] : []);
export const gardenActorJob = (g, id) => gardenJobs(g).find(j => j.actorId === id);
export const gardenPlotJob = (g, id) => gardenJobs(g).find(j => j.plotId === id);
