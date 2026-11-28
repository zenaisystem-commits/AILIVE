/** Canonical domain garden state; extracted without changing rules. */
import type {GardenState,GardenJob} from './domain-garden.js';
// Pilot external buyer price, in cents per stored produce unit. V1 receipts pin this price.
export const GARDEN_EXPORT_UNIT_CENTS_V1=150;

export function gardenExportedUnits(g?:GardenState|null):number{return (g?.archived?.exported??0)+(g?.records??[]).reduce((n,r)=>n+(r.type==='EXPORTED'?r.quantity:0),0);}

export function gardenExportIncome(g?:GardenState|null):number{return gardenExportedUnits(g)*GARDEN_EXPORT_UNIT_CENTS_V1;}

/** Legacy journals retain their single job; advanced worlds use per-plot leases. */
export const gardenJobs=(g:GardenState|null|undefined):GardenJob[]=>g?.advanced?.jobs??(g?.job?[g.job]:[]);

export const gardenActorJob=(g:GardenState|null|undefined,id:string)=>gardenJobs(g).find(j=>j.actorId===id);

export const gardenPlotJob=(g:GardenState|null|undefined,id:string)=>gardenJobs(g).find(j=>j.plotId===id);
