import { buildingMarketSite } from './construction-catalog.js';
import { emptyStall } from './local-market-state.js';
export function openBuildingMarket(s, building) {
    if (!buildingMarketSite(building))
        return;
    const market = s.localMarket ??= { schemaVersion: 1, stalls: {}, wallets: {}, recentSales: [] };
    market.stalls[building.id] = emptyStall();
}
