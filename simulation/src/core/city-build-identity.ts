/** Canonical city build identity; extracted without changing rules. */
import type {ConstructionBlueprint} from './construction-catalog.js';
export const valid=(s:string)=>/^[a-z][a-z0-9-]{0,63}$/.test(s);

// Identity fingerprint only; NOT an authorization token. The canonical command
// and source survey/quote are verified again by WorldStore at every transition.
export function fingerprint(value:string):string {
 const seeds=[2166136261,2246822519,3266489917];
 return seeds.map((seed,index)=>{
  let h=seed>>>0;
  for(const char of `${index}|${value}`)h=Math.imul(h^char.charCodeAt(0),16777619)>>>0;
  return h.toString(16).padStart(8,'0');
 }).join('');
}

export function cityBuildProposal(recipe:Readonly<ConstructionBlueprint>,districtId:string,parcelId:string,supplierProposalId:string){
 if(!valid(districtId)||!valid(parcelId)||!/^trade-[a-f0-9]{24}$/.test(supplierProposalId))throw new Error('INVALID_CITY_BUILD_PROPOSAL');
 const summary=`Stadtbau|v1|${recipe.id}|${districtId}|${parcelId}|${supplierProposalId}`;
 if(summary.length>160)throw new Error('INVALID_CITY_BUILD_PROPOSAL');
 return {proposalId:`build-${fingerprint(summary)}`,summary};
}

export function parseCityBuildProposal(p:{id:string;areaId:string;summary:string}|undefined|null){
 if(!p||p.areaId!=='courtyard-commons')return null;
 const m=/^Stadtbau\|v1\|([a-z0-9-]+-v1)\|([a-z][a-z0-9-]{0,63})\|([a-z][a-z0-9-]{0,63})\|(trade-[a-f0-9]{24})$/.exec(p.summary);
 if(!m)return null;
 const [,blueprintId,districtId,parcelId,supplierProposalId]=m;
 // Imported below only at run time to avoid hardcoding a parallel blueprint catalog.
 const expectedId=`build-${fingerprint(p.summary)}`;
 return expectedId===p.id?{proposalId:p.id,blueprintId,districtId,parcelId,supplierProposalId,legacy:false,city:true}:null;
}
