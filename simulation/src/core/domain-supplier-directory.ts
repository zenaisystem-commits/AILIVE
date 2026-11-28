/** P15: Authored external counterparties in the existing simulation scenario.
 * The directory is NOT a physical merchant NPC, a stock ledger, an arrival,
 * or an inventory transfer. Offers are bounded, non-binding supplier claims.
 * This deterministic policy is pure and shared by command and replay validation.
 */
export type SupplierCategory='general'|'building'|'tools'|'furnishings'|'food';
export type SupplierOutcome='DECLINED'|'UNAVAILABLE'|'QUOTED';
export interface SupplierQuoteV1 {
  item:string;
  maximumUnits:number;
  unitPriceCents:number;
  expiresAt:number;
}
export interface SupplierResponseV1 {
  proposalId:string;
  supplierId:string;
  respondedAt:number;
  outcome:SupplierOutcome;
  quote:SupplierQuoteV1|null;
}
interface SupplierProfile {id:string;category:SupplierCategory;item:string;maximumUnits:number;priceCents:number;acceptance:number;}
export const SUPPLIER_DIRECTORY_V1:Readonly<Record<SupplierCategory,Readonly<SupplierProfile>>>=Object.freeze({
  general:Object.freeze({id:'outside-general-01',category:'general',item:'basic-supplies',maximumUnits:12,priceCents:640,acceptance:75}),
  building:Object.freeze({id:'outside-building-01',category:'building',item:'planks',maximumUnits:18,priceCents:1200,acceptance:65}),
  tools:Object.freeze({id:'outside-tools-01',category:'tools',item:'hand-tools',maximumUnits:4,priceCents:2900,acceptance:78}),
  furnishings:Object.freeze({id:'outside-furnishings-01',category:'furnishings',item:'basic-furniture',maximumUnits:3,priceCents:4800,acceptance:58}),
  food:Object.freeze({id:'outside-food-01',category:'food',item:'seeds',maximumUnits:20,priceCents:240,acceptance:88})
});
export const SUPPLIER_RESPONSE_DELAY_MINUTES=45;
// FNV-1a 32-bit: stable across Node runs and browser environments.
function stablePercent(key:string):number {
 let h=0x811c9dc5;
 for(let i=0;i<key.length;i++){
   h^=key.charCodeAt(i);
   h=Math.imul(h,0x01000193)>>>0;
 }
 return h%100;
}
export function supplierResponseFor(input:{worldId:string;proposalId:string;category:SupplierCategory;searchedAt:number;respondedAt:number}):SupplierResponseV1 {
 const profile=SUPPLIER_DIRECTORY_V1[input.category];
 const probability=stablePercent(`${input.worldId}|${input.proposalId}|${profile.id}|${input.searchedAt}`);
 const outcome:SupplierOutcome=probability>=profile.acceptance?'DECLINED':probability<12?'UNAVAILABLE':'QUOTED';
 return {
  proposalId:input.proposalId,supplierId:profile.id,respondedAt:input.respondedAt,outcome,
  quote:outcome==='QUOTED'?{item:profile.item,maximumUnits:profile.maximumUnits,
   unitPriceCents:profile.priceCents,expiresAt:input.respondedAt+720}:null
 };
}
