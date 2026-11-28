export const WATER_CATCHMENT_SUMMARY = 'Regenwasserzulauf am Gemeinschaftsbrunnen';
export function waterFlow(w, installed = w.catchment?.installedAt != null) {
    return {
        rechargePerDay: Math.min(w.config.capacity, w.config.rechargePerDay + (installed ? 40 : 0)),
        maxExtractionPerDay: Math.min(w.config.capacity, w.config.maxExtractionPerDay + (installed ? 20 : 0))
    };
}
