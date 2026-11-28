/** Canonical domain market opening; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import {buildingMarketSite} from './construction-catalog.js';
import {emptyStall} from './local-market-state.js';
export function openBuildingMarket(s:DomainStateV2,building:{id:string;blueprintId:string;footprint:{x:number;y:number}}){
 if(!buildingMarketSite(building))return;
 const market=s.localMarket??={schemaVersion:1,stalls:{},wallets:{},recentSales:[]};
 market.stalls[building.id]=emptyStall();
}
