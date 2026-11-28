
export {cityBuildProposal,parseCityBuildProposal} from './city-build-identity.js';
/**
 * One source of truth for construction sites on SURVEYED city lots.
 * City studio drawings do not provide buildable geometry or land rights.
 * A city build needs a unanimous, project-specific COMMUNITY proposal, an
 * independently verified supplier quote and the ordinary construction ledger.
 */
import type {CitySurveyLedger} from './domain-city-survey.js';
import {constructionSite} from './construction-catalog.js';
import type {BuildSite,ConstructionBlueprint} from './construction-catalog.js';

export interface CityBuildLot {districtId:string;parcelId:string;label:string;site:BuildSite;}

export function cityBuildLots(surveys:CitySurveyLedger|undefined|null,recipe:Readonly<ConstructionBlueprint>):CityBuildLot[]{
 if(!surveys||surveys.schemaVersion!==1)return [];
 const result:CityBuildLot[]=[];
 for(const district of Object.values(surveys.districts).sort((a,b)=>a.districtId.localeCompare(b.districtId))){
  if(district.status!=='SURVEY_ONLY'||district.landRights!=='UNASSIGNED'||district.buildings!=='NOT_BUILT')continue;
  for(const parcel of district.parcels){
   const requiredUse=recipe.kind==='PUBLIC_SPACE'?'park':'building';
   if(parcel.type!==requiredUse||parcel.w<recipe.w+2||parcel.h<recipe.h+2)continue;
   const anchor={x:parcel.x+Math.floor((parcel.w-recipe.w)/2),y:parcel.y+Math.floor((parcel.h-recipe.h)/2)};
   const site=constructionSite(recipe,anchor);
   if(site.x<parcel.x||site.y<parcel.y||site.x+site.w>parcel.x+parcel.w||
      site.y+site.h>parcel.y+parcel.h||site.workTile.y>=parcel.y+parcel.h)continue;
   result.push({districtId:district.districtId,parcelId:parcel.id,label:`${district.districtId} · ${parcel.id}`,site});
  }
 }
 return result;
}
export function findCityBuildLot(surveys:CitySurveyLedger|undefined|null,recipe:Readonly<ConstructionBlueprint>,districtId:string,parcelId:string){
 return cityBuildLots(surveys,recipe).find(lot=>lot.districtId===districtId&&lot.parcelId===parcelId)??null;
}
